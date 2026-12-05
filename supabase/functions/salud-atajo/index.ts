// Función de Supabase: recibe el sueño desde el iPhone con un Atajo de Apple (gratis) en cuanto te despiertas.
//
// POST JSON { token, sueno } donde "sueno" es texto con una muestra por línea: "Fase|inicio ISO|fin ISO".
// Las fases pueden venir en español o inglés (En cama, Despierto, Profundo, REM, Principal/Núcleo, Dormido…).
// Se juntan las muestras de la noche (sin contar dos veces lo que mandan dos fuentes), se guarda en sueno_atajo
// con la fecha del día en que te despiertas y se manda el aviso de la mañana si aún no se ha mandado.

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type" };
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...cors, "Content-Type": "application/json" } });
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

type Fase = "cama" | "despierto" | "profundo" | "rem" | "ligero" | "dormido";
const fase = (t: string): Fase | null => {
  const s = t.toLowerCase();
  if (/cama|in ?bed|inbed/.test(s)) return "cama";
  if (/despiert|awake/.test(s)) return "despierto";
  if (/profund|deep/.test(s)) return "profundo";
  if (/rem/.test(s)) return "rem";
  if (/principal|n[uú]cleo|b[aá]sico|core|ligero|light/.test(s)) return "ligero";
  if (/dormid|asleep|sleep|sueño|especific/.test(s)) return "dormido";
  return null;
};
// Fechas del Atajo: ISO 8601 o "5 dic 2026, 7:04" (se intenta con Date).
// También fechas en español tal como las escribe el iPhone: "5 dic 2026, 7:04", "5 de diciembre de 2026, 7:04:10", "5/12/26 7:04".
const MES: Record<string, number> = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };
const offsetMadrid = (y: number, m: number, d: number, h: number, mi: number) => {
  // Hora local de Madrid → Date (prueba con +1 y +2 y se queda con la que cuadra).
  for (const off of [1, 2]) {
    const dt = new Date(Date.UTC(y, m - 1, d, h - off, mi));
    const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", hour12: false }).format(dt);
    if (Number(p) % 24 === h) return dt;
  }
  return new Date(Date.UTC(y, m - 1, d, h - 1, mi));
};
const fechaDe = (t0: string) => {
  const t = t0.trim().replace(/\u202f|\u00a0/g, " ");
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) { const d = new Date(t.replace(" ", "T")); return isNaN(+d) ? null : d; }
  let m = t.toLowerCase().match(/(\d{1,2})(?: de)? ([a-zé]{3})[a-zé.]*(?: de)? (\d{2,4}),? (?:a las )?(\d{1,2}):(\d{2})/);
  if (m && MES[m[2]]) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return offsetMadrid(y, MES[m[2]], +m[1], +m[4], +m[5]); }
  m = t.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4}),? (\d{1,2}):(\d{2})/);
  if (m) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return offsetMadrid(y, +m[2], +m[1], +m[4], +m[5]); }
  const d = new Date(t); return isNaN(+d) ? null : d;
};

// Suma de intervalos sin contar dos veces lo que se solapa.
function union(iv: [number, number][]) {
  const o = iv.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let tot = 0, ca = -Infinity, cb = -Infinity;
  for (const [a, b] of o) {
    if (a > cb) { if (cb > ca) tot += cb - ca; ca = a; cb = b; } else cb = Math.max(cb, b);
  }
  if (cb > ca && isFinite(ca)) tot += cb - ca;
  return Math.round(tot / 1000);
}

const madrid = (d: Date) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24 };
};
const fh = (s: number) => { const m = Math.round(s / 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };

async function config(clave: string) {
  const { data } = await supabase.from("config_privada").select("valor").eq("clave", clave).maybeSingle();
  return data?.valor ?? null;
}
async function avisar(usuario: string, aviso: { title: string; body: string; url?: string; tag?: string }) {
  const pub = await config("vapid_publica"), priv = await config("vapid_privada");
  if (!pub || !priv) return 0;
  webpush.setVapidDetails("https://jpelaez1989.github.io/App-entrenamiento-/", pub, priv);
  const { data: subs } = await supabase.from("push_suscripciones").select("endpoint,p256dh,auth").eq("usuario", usuario);
  let ok = 0;
  for (const s of subs ?? []) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(aviso), { TTL: 6 * 3600, urgency: "high" }); ok++; }
    catch (e) { const st = (e as { statusCode?: number }).statusCode; if (st === 404 || st === 410) await supabase.from("push_suscripciones").delete().eq("endpoint", s.endpoint); }
  }
  return ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const crudo = await req.text();
    let cuerpo: Record<string, unknown> = {};
    try { cuerpo = JSON.parse(crudo); } catch (_) { cuerpo = { sueno: crudo }; }
    console.log("atajo crudo", crudo.slice(0, 1500));
    const token = String((cuerpo as { token?: string }).token ?? new URL(req.url).searchParams.get("token") ?? "").trim();
    if (token.length < 20) return json({ error: "Falta el token del atajo" }, 401);
    const { data: tk } = await supabase.from("atajo_tokens").select("usuario").eq("token", token).maybeSingle();
    if (!tk) return json({ error: "Token no válido. Cópialo otra vez desde Fondo." }, 401);
    const usuario = tk.usuario as string;

    // Muestras: una por línea "Fase|inicio|fin" (también vale separado por ; o tabulador).
    // Forma sencilla del atajo: tres listas (fases, inicios, fines) en el mismo orden, como texto con saltos de línea o como lista.
    const lista = (x: unknown) => (Array.isArray(x) ? x.map(String) : String(x ?? "").split(/\r?\n/)).map((v) => v.trim()).filter(Boolean);
    let texto = Array.isArray(cuerpo.sueno) ? cuerpo.sueno.join("\n") : String(cuerpo.sueno ?? "");
    if (cuerpo.fases) { const F = lista(cuerpo.fases), A = lista(cuerpo.inicios), B = lista(cuerpo.fines); texto = F.map((f, i) => `${f}|${A[i] ?? ""}|${B[i] ?? ""}`).join("\n"); }
    const muestras = texto.split(/\r?\n/).map((l) => l.split(/[|\t]/).map((x) => x.trim())).filter((p) => p.length >= 3)
      .map(([f, a, b]) => ({ f: fase(f), a: fechaDe(a), b: fechaDe(b) }))
      .filter((m) => m.f && m.a && m.b && +m.b! > +m.a! && +m.b! - +m.a! < 16 * 3600e3) as { f: Fase; a: Date; b: Date }[];
    if (!muestras.length) return json({ error: "No han llegado muestras de sueño. Revisa el paso 'Buscar muestras de salud' del atajo.", recibido: texto.slice(0, 300), crudo: crudo.slice(0, 600) }, 400);

    // La noche = el último bloque de sueño (muestras separadas menos de 2 h), terminado en las últimas 20 h.
    muestras.sort((x, y) => +x.a - +y.a);
    const bloques: (typeof muestras)[] = [];
    for (const m of muestras) {
      const ult = bloques.at(-1);
      if (ult && +m.a - Math.max(...ult.map((x) => +x.b)) < 2 * 3600e3) ult.push(m); else bloques.push([m]);
    }
    const noche = bloques.filter((b) => b.some((m) => m.f !== "cama" && m.f !== "despierto")).at(-1);
    if (!noche) return json({ error: "Solo han llegado ratos en cama o despierto, sin sueño." }, 400);
    const iv = (fs: Fase[]) => noche.filter((m) => fs.includes(m.f)).map((m) => [+m.a, +m.b] as [number, number]);
    // Si hay fases (principal/profundo/REM), el "dormido" genérico de otra fuente se ignora para no tapar los despertares.
    const conFases = noche.some((m) => m.f === "ligero" || m.f === "profundo" || m.f === "rem");
    const dormido = (conFases ? ["ligero", "profundo", "rem"] : ["dormido"]) as Fase[];
    const sueno = union(iv(dormido));
    const inicio = new Date(Math.min(...noche.filter((m) => dormido.includes(m.f)).map((m) => +m.a)));
    const fin = new Date(Math.max(...noche.filter((m) => dormido.includes(m.f)).map((m) => +m.b)));
    const { fecha, hora } = madrid(fin);
    const fila = {
      usuario, fecha, sueno_s: sueno,
      en_cama_s: union(iv(["cama", ...dormido, "despierto"])) || null,
      profundo_s: union(iv(["profundo"])) || null, rem_s: union(iv(["rem"])) || null, ligero_s: union(iv(["ligero"])) || null,
      despierto_s: union(iv(["despierto"])) || null,
      inicio: inicio.toISOString(), fin: fin.toISOString(),
      datos: { muestras: noche.length, fuente: "atajo" }, recibido: new Date().toISOString(),
    };
    const { error } = await supabase.from("sueno_atajo").upsert(fila, { onConflict: "usuario,fecha" });
    if (error) throw error;

    // Aviso de la mañana, una vez al día.
    let aviso = "ya enviado hoy";
    const hoy = madrid(new Date()).fecha;
    if (fecha === hoy && hora < 14) {
      const { data: ya } = await supabase.from("avisos_enviados").select("fecha").eq("usuario", usuario).eq("fecha", hoy).eq("tipo", "manana").maybeSingle();
      if (!ya) {
        const partes = [fh(sueno) + " de sueño"];
        if (fila.profundo_s) partes.push(`profundo ${fh(fila.profundo_s)}`);
        if (fila.rem_s) partes.push(`REM ${fh(fila.rem_s)}`);
        const n = await avisar(usuario, { title: "Noa · tu parte de la mañana", body: `${partes.join(" · ")}. Toca para ver tu entreno de hoy adaptado.`, url: "./#hoy", tag: "manana-" + hoy });
        if (n) await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo: "manana" });
        aviso = n ? "enviado" : "sin dispositivos";
      }
    }
    return json({ ok: true, fecha, sueno: fh(sueno), profundo: fila.profundo_s ? fh(fila.profundo_s) : null, rem: fila.rem_s ? fh(fila.rem_s) : null, ligero: fila.ligero_s ? fh(fila.ligero_s) : null, despierto: fila.despierto_s ? fh(fila.despierto_s) : null, aviso });
  } catch (e) {
    console.log("error salud-atajo", String(e));
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
