// Función de Supabase: conexión directa con Polar (AccessLink v3), sin pasar por intervals.icu.
//
//   POST {accion:"conectar", volver_a?}   (con sesión)  -> {url} para abrir la autorización de Polar
//   GET  ?code=…&state=…                  (Polar vuelve aquí tras autorizar) -> redirige a la app
//   POST {accion:"sincronizar"}           (con sesión)  -> trae noches, recarga nocturna y entrenos
//   POST {accion:"desconectar"}           (con sesión)  -> borra la conexión en Polar y aquí
//   POST con cabecera Polar-Webhook-Event (Polar avisa) -> sincroniza a ese usuario
//
// Secretos (en Supabase, nunca en el código):
//   POLAR_CLIENT_ID, POLAR_CLIENT_SECRET   de admin.polaraccesslink.com
//   POLAR_WEBHOOK_SECRET                   la signature_secret_key que da Polar al crear el webhook
//   URL_APP                                a dónde volver tras conectar (p. ej. la web de Fondo)
//   CORREO_PERMITIDO                       mientras la app sea privada, los mismos correos que en intervals

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { filaActividad, filaRecarga, filaSueno, firmaValida, unirPorFecha } from "../_compartido/polar.ts";

const API = "https://www.polaraccesslink.com/v3";
const AUTORIZAR = "https://flow.polar.com/oauth2/authorization";
const TOKEN = "https://polarremote.com/v2/oauth2/token";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...cors, "Content-Type": "application/json" } });

const env = (k: string) => Deno.env.get(k) ?? "";
const miUrl = () => `${env("SUPABASE_URL")}/functions/v1/polar`;

async function polar(ruta: string, token: string, init: RequestInit = {}) {
  const r = await fetch(`${API}${ruta}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (r.status === 204) return null;
  if (!r.ok) throw new Error(`Polar respondió ${r.status} en ${ruta}`);
  return await r.json();
}

async function sincronizar(sb: SupabaseClient, usuario: string) {
  const { data: t } = await sb.from("conexiones_tokens").select("access_token").eq("usuario", usuario).eq("proveedor", "polar").maybeSingle();
  if (!t) return { sin_conexion: true };
  const token = t.access_token as string;
  try {
    const [suenos, recargas, entrenos] = await Promise.all([
      polar("/users/sleep", token).catch(() => null),
      polar("/users/nightly-recharge", token).catch(() => null),
      polar("/exercises", token).catch(() => null),
    ]);
    const noches: Record<string, unknown>[] = suenos?.nights ?? [];
    const cargas: Record<string, unknown>[] = recargas?.recharges ?? [];
    const lista: Record<string, unknown>[] = Array.isArray(entrenos) ? entrenos : [];

    const filasBien = unirPorFecha<any>(noches.map((n) => filaSueno(usuario, n)), cargas.map((r) => filaRecarga(usuario, r)));
    if (filasBien.length) {
      const { error } = await sb.from("bienestar").upsert(filasBien, { onConflict: "usuario,fecha" });
      if (error) throw error;
    }
    const filasAct = lista.filter((e) => e.id && (e.start_time || e["start-time"])).map((e) => filaActividad(usuario, e));
    if (filasAct.length) {
      const { error } = await sb.from("actividades").upsert(filasAct, { onConflict: "usuario,origen,id_origen" });
      if (error) throw error;
    }
    await sb.from("conexiones").update({ ultima_sincronizacion: new Date().toISOString(), estado: "activa", ultimo_error: null }).eq("usuario", usuario).eq("proveedor", "polar");
    return { noches: noches.length, recargas: cargas.length, entrenos: filasAct.length };
  } catch (e) {
    const msg = String((e as Error)?.message ?? e);
    const revocada = /respondió 40[13] /.test(msg);
    await sb.from("conexiones").update({ estado: revocada ? "revocada" : "error", ultimo_error: msg }).eq("usuario", usuario).eq("proveedor", "polar");
    throw e;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const url = new URL(req.url);

  try {
    // 1. Vuelta desde Polar tras autorizar
    if (req.method === "GET" && url.searchParams.has("state")) {
      const estado = url.searchParams.get("state")!;
      const code = url.searchParams.get("code");
      const { data: e } = await sb.from("oauth_estados").delete().eq("estado", estado).eq("proveedor", "polar").select().maybeSingle();
      const volver = new URL(e?.volver_a || env("URL_APP") || "https://example.invalid");
      const fin = (r: string) => { volver.searchParams.set("polar", r); return Response.redirect(volver.toString(), 302); };
      if (!e || Date.now() - new Date(e.creado).getTime() > 15 * 60000) return fin("caducado");
      if (!code) return fin("cancelado");

      const r = await fetch(TOKEN, {
        method: "POST",
        headers: {
          Authorization: "Basic " + btoa(`${env("POLAR_CLIENT_ID")}:${env("POLAR_CLIENT_SECRET")}`),
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: miUrl() }),
      });
      if (!r.ok) { console.error("polar token:", r.status, await r.text()); return fin("error"); }
      const tok = await r.json();
      const token = String(tok.access_token);
      const idPolar = String(tok.x_user_id);

      // Polar exige registrar al usuario en nuestro cliente (409 = ya estaba registrado).
      const reg = await fetch(`${API}/users`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ "member-id": e.usuario }),
      });
      if (!reg.ok && reg.status !== 409) { console.error("polar registro:", reg.status, await reg.text()); return fin(reg.status === 403 ? "faltan_permisos" : "error"); }

      await sb.from("conexiones_tokens").upsert({ usuario: e.usuario, proveedor: "polar", access_token: token, actualizado: new Date().toISOString() });
      await sb.from("conexiones").upsert({ usuario: e.usuario, proveedor: "polar", id_externo: idPolar, estado: "activa", ultimo_error: null });
      await sincronizar(sb, e.usuario).catch((x) => console.error("polar primera sincronización:", String(x)));
      return fin("ok");
    }

    // 2. Aviso de Polar (webhook)
    const evento = req.headers.get("Polar-Webhook-Event");
    if (req.method === "POST" && evento) {
      const cuerpo = await req.text();
      if (evento === "PING") return new Response("ok");
      if (!(await firmaValida(cuerpo, req.headers.get("Polar-Webhook-Signature") ?? "", env("POLAR_WEBHOOK_SECRET")))) return new Response("firma", { status: 401 });
      const aviso = JSON.parse(cuerpo || "{}");
      const { data: c } = await sb.from("conexiones").select("usuario").eq("proveedor", "polar").eq("id_externo", String(aviso.user_id)).maybeSingle();
      if (c) await sincronizar(sb, c.usuario).catch((x) => console.error("polar webhook:", String(x)));
      return new Response("ok"); // siempre 200: si no, Polar desactiva el webhook a los 7 días
    }

    // 3. Peticiones desde la app (con sesión)
    const { data: u, error: eu } = await sb.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
    if (eu || !u.user) return json({ error: "Inicia sesión primero." }, 401);
    const permitidos = env("CORREO_PERMITIDO").split(/[,;\s]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
    if (permitidos.length && !permitidos.includes((u.user.email ?? "").toLowerCase())) return json({ error: "Esta app es privada." }, 403);
    const usuario = u.user.id;
    const cuerpo = await req.json().catch(() => ({}));

    if (cuerpo.accion === "conectar") {
      if (!env("POLAR_CLIENT_ID")) return json({ error: "Polar aún no está configurado." }, 503);
      const estado = crypto.randomUUID();
      const volver = typeof cuerpo.volver_a === "string" && /^https:\/\//.test(cuerpo.volver_a) ? cuerpo.volver_a : env("URL_APP");
      const permitida = !env("URL_APP") || (volver && new URL(volver).origin === new URL(env("URL_APP")).origin);
      await sb.from("oauth_estados").insert({ estado, usuario, proveedor: "polar", volver_a: permitida ? volver : env("URL_APP") });
      const a = new URL(AUTORIZAR);
      a.search = new URLSearchParams({ response_type: "code", client_id: env("POLAR_CLIENT_ID"), redirect_uri: miUrl(), scope: "accesslink.read_all", state: estado }).toString();
      return json({ url: a.toString() });
    }

    if (cuerpo.accion === "sincronizar") return json(await sincronizar(sb, usuario));

    if (cuerpo.accion === "desconectar") {
      const { data: t } = await sb.from("conexiones_tokens").select("access_token").eq("usuario", usuario).eq("proveedor", "polar").maybeSingle();
      const { data: c } = await sb.from("conexiones").select("id_externo").eq("usuario", usuario).eq("proveedor", "polar").maybeSingle();
      if (t && c?.id_externo) await polar(`/users/${c.id_externo}`, t.access_token, { method: "DELETE" }).catch((x) => console.error("polar baja:", String(x)));
      await sb.from("conexiones_tokens").delete().eq("usuario", usuario).eq("proveedor", "polar");
      await sb.from("conexiones").delete().eq("usuario", usuario).eq("proveedor", "polar");
      return json({ desconectado: true });
    }

    return json({ error: "Acción desconocida." }, 400);
  } catch (e) {
    console.error("polar:", String((e as Error)?.message ?? e));
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
