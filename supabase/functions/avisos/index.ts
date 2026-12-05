// Función de Supabase: avisos al móvil (Web Push).
//
// - GET                       → devuelve la clave pública VAPID (la crea la primera vez y la guarda en config_privada).
// - POST {prueba:true}        → con el token del usuario: le manda un aviso de prueba a sus dispositivos.
// - POST con x-aviso-token    → lo llama pg_cron cada 10 min por la mañana: mira en intervals.icu si ya ha llegado
//                               la noche de cada atleta con avisos activados; si ha llegado, la guarda y le avisa.
//
// No necesita secretos nuevos: las claves VAPID y el token del cron viven en la tabla config_privada (sin acceso desde la app).
// Usa los mismos secretos que sincronizar-intervals: INTERVALS_API_KEY (dueño) y CORREO_PERMITIDO.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const BASE = "https://intervals.icu/api/v1/athlete/0";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-aviso-token",
};
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...cors, "Content-Type": "application/json" } });
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
const entero = (x: unknown) => (num(x) == null ? null : Math.round(x as number));

// Fecha y hora en Madrid.
const madrid = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24 };
};
const menosUnDia = (f: string) => new Date(new Date(f + "T12:00:00Z").getTime() - 864e5).toISOString().slice(0, 10);

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function config(clave: string) {
  const { data } = await supabase.from("config_privada").select("valor").eq("clave", clave).maybeSingle();
  return data?.valor ?? null;
}
async function vapid() {
  let pub = await config("vapid_publica"), priv = await config("vapid_privada");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await supabase.from("config_privada").upsert([{ clave: "vapid_publica", valor: k.publicKey }, { clave: "vapid_privada", valor: k.privateKey }]);
    pub = await config("vapid_publica");
    priv = await config("vapid_privada");
  }
  webpush.setVapidDetails("https://jpelaez1989.github.io/App-entrenamiento-/", pub!, priv!);
  return pub!;
}

async function enviar(usuario: string, aviso: { title: string; body: string; url?: string; tag?: string }) {
  const { data: subs } = await supabase.from("push_suscripciones").select("endpoint,p256dh,auth").eq("usuario", usuario);
  let ok = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(aviso), { TTL: 6 * 3600, urgency: "high" });
      ok++;
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) await supabase.from("push_suscripciones").delete().eq("endpoint", s.endpoint);
      console.log("push fallo", st);
    }
  }
  return ok;
}

async function claveIntervals(usuario: string) {
  const { data: pf } = await supabase.from("perfiles").select("intervals_clave").eq("id", usuario).maybeSingle();
  const propia = String(pf?.intervals_clave ?? "").trim();
  if (propia) return propia;
  const permitidos = (Deno.env.get("CORREO_PERMITIDO") ?? "").split(/[,;\s]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
  const { data: u } = await supabase.auth.admin.getUserById(usuario);
  return (u?.user?.email ?? "").toLowerCase() === permitidos[0] ? Deno.env.get("INTERVALS_API_KEY") ?? "" : "";
}

const fh = (s: number) => { const m = Math.round(s / 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };

async function revisarManana() {
  const { fecha: hoy, hora } = madrid();
  if (hora < 4 || hora >= 13) return { fuera_de_hora: true };
  const ayer = menosUnDia(hoy);
  const { data: subs } = await supabase.from("push_suscripciones").select("usuario");
  const usuarios = [...new Set((subs ?? []).map((s) => s.usuario))];
  const res: Record<string, string> = {};
  for (const usuario of usuarios) {
    const { data: ya } = await supabase.from("avisos_enviados").select("fecha").eq("usuario", usuario).eq("fecha", hoy).eq("tipo", "manana").maybeSingle();
    if (ya) { res[usuario] = "ya avisado"; continue; }
    const clave = await claveIntervals(usuario);
    if (!clave) { res[usuario] = "sin intervals"; continue; }
    const r = await fetch(`${BASE}/wellness?oldest=${ayer}&newest=${hoy}`, { headers: { Authorization: "Basic " + btoa(`API_KEY:${clave}`), Accept: "application/json" } });
    if (!r.ok) { res[usuario] = "intervals " + r.status; continue; }
    const filas: Record<string, unknown>[] = await r.json();
    // Suunto guarda la noche con la fecha del día en que te acuestas: vale la fila de hoy o la de ayer actualizada hoy.
    const noche = filas.find((w) => num(w.sleepSecs) && (w.id === hoy || (w.id === ayer && typeof w.updated === "string" && madrid(new Date(w.updated as string)).fecha === hoy)));
    if (!noche) { res[usuario] = "sin noche todavía"; continue; }
    // Se guarda ya para que la app la tenga al abrir.
    await supabase.from("bienestar").upsert(filas.filter((w) => w.id).map((w) => ({
      usuario, fecha: String(w.id), sueno_s: entero(w.sleepSecs), sueno_puntuacion: entero(w.sleepScore), sueno_calidad: entero(w.sleepQuality),
      fc_reposo: entero(w.restingHR), vfc_rmssd: num(w.hrv), peso_kg: num(w.weight), forma_ctl: num(w.ctl), fatiga_atl: num(w.atl), datos: w, actualizado: new Date().toISOString(),
    })), { onConflict: "usuario,fecha" });
    const partes = [fh(noche.sleepSecs as number) + " de sueño"];
    if (num(noche.sleepScore)) partes.push(`puntuación ${noche.sleepScore}`);
    if (num(noche.hrv)) partes.push(`VFC ${Math.round(noche.hrv as number)}`);
    if (num(noche.restingHR)) partes.push(`pulso ${noche.restingHR}`);
    const n = await enviar(usuario, { title: "Noa · tu parte de la mañana", body: `${partes.join(" · ")}. Tu entreno de hoy ya está adaptado a cómo has dormido: toca para verlo.`, url: "./#hoy", tag: "manana-" + hoy });
    if (n) await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo: "manana" });
    res[usuario] = n ? "avisado" : "sin dispositivos";
  }
  return res;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (req.method === "GET") return json({ clave_publica: await vapid() });
    await vapid();
    const token = req.headers.get("x-aviso-token");
    if (token) {
      if (token !== (await config("token_cron"))) return json({ error: "token" }, 401);
      return json(await revisarManana());
    }
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: u, error } = await supabase.auth.getUser(jwt);
    if (error || !u.user) return json({ error: "Inicia sesión primero." }, 401);
    const cuerpo = await req.json().catch(() => ({}));
    if (cuerpo.prueba) {
      const n = await enviar(u.user.id, { title: "Noa", body: "¡Avisos activados! Cada mañana, en cuanto llegue tu noche del reloj, te aviso con tu entreno adaptado.", url: "./#hoy", tag: "prueba" });
      return json({ enviados: n });
    }
    return json({ ok: true });
  } catch (e) {
    console.log("error avisos", String(e));
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
