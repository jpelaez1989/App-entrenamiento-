// Función de Supabase: avisos al móvil (Web Push).
//
// - GET                       → devuelve la clave pública VAPID (la crea la primera vez y la guarda en config_privada).
// - POST {prueba:true}        → con el token del usuario: le manda un aviso de prueba a sus dispositivos.
// - POST con x-aviso-token    → lo llama pg_cron cada 2 min (5:00–23:59 en Madrid):
//     · por la mañana mira si ya ha llegado la noche; si ha llegado, la guarda y avisa con el parte;
//     · durante el día avisa "¿Cómo ha ido?" en cuanto llega un entreno, y a las 21:00 cierra el día si no lo valoró.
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
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24, minuto: Number(p.minute) };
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

// Parte de la mañana, sin hora fija: cada usuario se levanta a una hora distinta. Señales de "levantado":
// · llega a intervals.icu la noche con fecha de hoy (el reloj solo la cierra al despertar);
// · abre Fondo por la mañana (la app lo marca como "levantado").
// Su hora habitual se aprende sola (mediana de los últimos 21 días). Casos:
// · noche que llega muy pronto (2 h antes de lo habitual) sin haber abierto la app = posible desvelo:
//   se espera a que abra la app o a su hora habitual, y el parte pregunta si se desveló;
// · sin noche a la hora habitual + 45 min: aviso para abrir Suunto; a la habitual + 4 h, el parte sin noche;
// · si la noche llega tarde (hasta las 15:00) después de ese parte sin noche, se manda el parte bueno.
const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
const minDe = (iso: string) => { const m = madrid(new Date(iso)); return m.hora * 60 + m.minuto; };
async function parteUsuario(usuario: string, forzar = false) {
  const { fecha: hoy, hora, minuto } = madrid();
  const ahora = hora * 60 + minuto;
  const { data: env } = await supabase.from("avisos_enviados").select("tipo,enviado").eq("usuario", usuario).eq("fecha", hoy);
  const ya = new Map((env ?? []).map((e) => [e.tipo, e.enviado as string]));
  if (ya.has("manana")) return "ya avisado";
  if (ya.has("manana-sin") && hora >= 15) return "ya avisado sin noche";
  if (!ya.has("manana-sin") && hora >= 13 && !forzar) return "fuera de hora";
  const clave = await claveIntervals(usuario);
  if (!clave) return "sin intervals";
  const r = await fetch(`${BASE}/wellness?oldest=${menosUnDia(hoy)}&newest=${hoy}`, { headers: { Authorization: "Basic " + btoa(`API_KEY:${clave}`), Accept: "application/json" } });
  if (!r.ok) return "intervals " + r.status;
  const filas: Record<string, unknown>[] = await r.json();
  await supabase.from("bienestar").upsert(filas.filter((w) => w.id).map((w) => ({
    usuario, fecha: String(w.id), sueno_s: entero(w.sleepSecs), sueno_puntuacion: entero(w.sleepScore), sueno_calidad: entero(w.sleepQuality),
    fc_reposo: entero(w.restingHR), vfc_rmssd: num(w.hrv), peso_kg: num(w.weight), forma_ctl: num(w.ctl), fatiga_atl: num(w.atl), datos: w, actualizado: new Date().toISOString(),
  })), { onConflict: "usuario,fecha" });
  // intervals.icu guarda cada noche con la fecha del día en que te despiertas.
  const noche = filas.find((w) => num(w.sleepSecs) && w.id === hoy);
  // Hora habitual de levantarse: la primera señal de cada mañana (app abierta o parte con noche).
  const hace21 = new Date(Date.now() - 21 * 864e5).toISOString().slice(0, 10);
  const { data: hist } = await supabase.from("avisos_enviados").select("fecha,tipo,enviado").eq("usuario", usuario).in("tipo", ["levantado", "manana"]).gte("fecha", hace21).lt("fecha", hoy);
  const porDia: Record<string, number> = {};
  for (const h of hist ?? []) { const m = minDe(h.enviado); if (m >= 240 && m < 780) porDia[h.fecha] = Math.min(porDia[h.fecha] ?? 9999, m); }
  const horas = Object.values(porDia).sort((x, y) => x - y);
  const habitual = horas.length >= 3 ? horas[Math.floor(horas.length / 2)] : 480;
  const levantado = ya.has("levantado");
  if (noche) {
    const llegada = noche.updated ? minDe(String(noche.updated)) : ahora;
    const pronto = llegada < habitual - 120;
    if (pronto && !levantado && ahora < habitual && !forzar) return `noche temprana a las ${hhmm(llegada)}, esperando (posible desvelo)`;
    const partes = [fh(noche.sleepSecs as number) + " de sueño"];
    if (num(noche.sleepScore)) partes.push(`puntuación ${noche.sleepScore}`);
    if (num(noche.hrv)) partes.push(`VFC ${Math.round(noche.hrv as number)}`);
    if (num(noche.restingHR)) partes.push(`pulso ${noche.restingHR}`);
    const corta = (noche.sleepSecs as number) < 5 * 3600 || pronto;
    const body = `${partes.join(" · ")}. ${corta ? "Noche corta: ¿te desvelaste o te levantaste pronto? Cuéntaselo a Noa y te adapto el día." : "Tu entreno de hoy ya está adaptado a cómo has dormido: toca para verlo."}`;
    const n = await enviar(usuario, { title: "Noa · tu parte de la mañana", body, url: "./#hoy", tag: "manana-" + hoy });
    if (n) await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo: "manana" });
    return n ? "avisado" : "sin dispositivos";
  }
  if (ya.has("manana-sin")) return "sin noche (parte ya enviado)";
  if (ahora >= Math.min(habitual + 240, 750)) {
    const n = await enviar(usuario, { title: "Noa · tu parte de la mañana", body: "Hoy no ha llegado tu noche del reloj. Cuéntame en la app cómo has dormido y te adapto el entreno.", url: "./#hoy", tag: "manana-" + hoy });
    if (n) await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo: "manana-sin" });
    return n ? "parte sin noche" : "sin dispositivos";
  }
  if (ahora >= habitual + 45 && !ya.has("manana-sync") && !levantado) {
    const n = await enviar(usuario, { title: "Noa · falta tu noche", body: "Tu noche aún no ha llegado del reloj. Abre un momento la app de Suunto para que se sincronice y te mando el parte con tu entreno de hoy.", url: "./#hoy", tag: "manana-" + hoy });
    if (n) await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo: "manana-sync" });
    return n ? "pedido sincronizar" : "sin dispositivos";
  }
  return `sin noche todavía (habitual ${hhmm(habitual)})`;
}
async function revisarManana() {
  const { hora } = madrid();
  if (hora < 4 || hora >= 15) return { fuera_de_hora: true };
  const { data: subs } = await supabase.from("push_suscripciones").select("usuario");
  const res: Record<string, string> = {};
  for (const usuario of [...new Set((subs ?? []).map((s) => s.usuario))]) {
    try { res[usuario] = await parteUsuario(usuario); } catch (e) { res[usuario] = "error " + String(e).slice(0, 80); }
  }
  return res;
}

// Después de entrenar: en cuanto la actividad llega a intervals.icu, "¿Cómo ha ido?" para valorarla.
// Por la noche (21:00), si hubo entreno y aún no lo ha valorado, un último aviso para cerrar el día.
const TIPOS: Record<string, string> = {
  Run: "carrera", VirtualRun: "carrera en cinta", TrailRun: "salida de trail", Hike: "ruta de senderismo", Walk: "caminata",
  Ride: "salida en bici", GravelRide: "salida de gravel", MountainBikeRide: "salida en BTT", VirtualRide: "sesión de rodillo", EBikeRide: "salida en bici",
  Swim: "sesión de natación", OpenWaterSwim: "nado en aguas abiertas", WeightTraining: "sesión de fuerza", Workout: "entreno", Yoga: "sesión de movilidad",
};
const tipoTxt = (t: unknown) => TIPOS[String(t)] ?? "entreno";
const datos = (a: Record<string, unknown>) => {
  const p: string[] = [];
  const km = num(a.distance) ? (a.distance as number) / 1000 : 0;
  if (km > 0.1) p.push(km.toFixed(1).replace(".", ",") + " km");
  const s = num(a.moving_time) ?? num(a.elapsed_time);
  if (s) { const m = Math.round(s / 60); p.push(m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`); }
  if (num(a.total_elevation_gain) && (a.total_elevation_gain as number) > 20) p.push(`+${Math.round(a.total_elevation_gain as number)} m`);
  return p.join(" · ");
};

async function revisarEntrenos() {
  const { fecha: hoy, hora, minuto } = madrid();
  if (hora < 6) return { fuera_de_hora: true };
  const noche = hora === 21 || (hora === 20 && minuto >= 58);
  const { data: subs } = await supabase.from("push_suscripciones").select("usuario");
  const usuarios = [...new Set((subs ?? []).map((s) => s.usuario))];
  const res: Record<string, string> = {};
  for (const usuario of usuarios) {
    const clave = await claveIntervals(usuario);
    if (!clave) { res[usuario] = "sin intervals"; continue; }
    const r = await fetch(`${BASE}/activities?oldest=${hoy}&newest=${hoy}`, { headers: { Authorization: "Basic " + btoa(`API_KEY:${clave}`), Accept: "application/json" } });
    if (!r.ok) { res[usuario] = "intervals " + r.status; continue; }
    const acts: Record<string, unknown>[] = (await r.json()).filter((a: Record<string, unknown>) => a.id && (num(a.moving_time) ?? 0) > 300);
    if (!acts.length) { res[usuario] = "sin entrenos hoy"; continue; }
    const { data: env } = await supabase.from("avisos_enviados").select("tipo").eq("usuario", usuario).eq("fecha", hoy);
    const ya = new Set((env ?? []).map((e) => e.tipo));
    const { count: valorados } = await supabase.from("valoraciones").select("id", { count: "exact", head: true }).eq("usuario", usuario).eq("fecha", hoy);
    const hechos: string[] = [];
    // 1. Justo después: solo actividades que terminaron hace menos de 3 h (no avisa de golpe de todo lo antiguo).
    for (const a of acts) {
      const tipo = "act-" + a.id;
      if (ya.has(tipo)) continue;
      const fin = Date.parse(String(a.start_date)) + ((num(a.elapsed_time) ?? num(a.moving_time) ?? 0) as number) * 1000;
      if (!(Date.now() - fin < 3 * 3600e3)) continue;
      if (hora >= 23) continue;
      const n = await enviar(usuario, { title: `¿Cómo ha ido tu ${tipoTxt(a.type)}?`, body: `${datos(a)}. Dime en 10 segundos tu esfuerzo y tus sensaciones y Noa ajusta tu plan.`, url: `./#valorar=${a.id}`, tag: tipo });
      await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo });
      ya.add(tipo);
      hechos.push(n ? "avisado " + a.id : "sin dispositivos");
    }
    // 2. Cierre del día a las 21:00 si no ha valorado nada.
    if (noche && !ya.has("noche") && !valorados) {
      const resumen = acts.map((a) => `${tipoTxt(a.type)} (${datos(a)})`).join(" y ");
      const ult = acts[acts.length - 1];
      const n = await enviar(usuario, { title: "¿Cómo fue tu entrenamiento de hoy?", body: `Hoy: ${resumen}. Cuéntale a Noa cómo te has sentido para afinar el plan de mañana.`, url: `./#valorar=${ult.id}`, tag: "noche-" + hoy });
      await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo: "noche" });
      hechos.push(n ? "cierre del día" : "sin dispositivos");
    }
    res[usuario] = hechos.join(", ") || (valorados ? "ya valorado" : "nada nuevo");
  }
  return res;
}

// Domingo por la tarde: aviso del repaso semanal (la app lo prepara con Noa al abrirla).
async function revisarRepaso() {
  const { fecha: hoy, hora } = madrid();
  const domingo = new Date(hoy + "T12:00:00Z").getUTCDay() === 0;
  if (!domingo || hora < 19 || hora >= 22) return { fuera_de_hora: true };
  const { data: subs } = await supabase.from("push_suscripciones").select("usuario");
  const res: Record<string, string> = {};
  for (const usuario of [...new Set((subs ?? []).map((s) => s.usuario))]) {
    const { data: ya } = await supabase.from("avisos_enviados").select("tipo").eq("usuario", usuario).eq("fecha", hoy).eq("tipo", "repaso").maybeSingle();
    if (ya) { res[usuario] = "ya avisado"; continue; }
    const n = await enviar(usuario, { title: "Noa · tu repaso de la semana", body: "Tus números de la semana, cómo vas hacia tu carrera, qué toca la próxima semana y lo que cambiaría. Toca para verlo.", url: "./#plan", tag: "repaso-" + hoy });
    await supabase.from("avisos_enviados").insert({ usuario, fecha: hoy, tipo: "repaso" });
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
      return json({ manana: await revisarManana(), entrenos: await revisarEntrenos(), repaso: await revisarRepaso() });
    }
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: u, error } = await supabase.auth.getUser(jwt);
    if (error || !u.user) return json({ error: "Inicia sesión primero." }, 401);
    const cuerpo = await req.json().catch(() => ({}));
    if (cuerpo.prueba) {
      const n = await enviar(u.user.id, { title: "Noa", body: "¡Avisos activados! Cada mañana, en cuanto llegue tu noche del reloj, te aviso con tu entreno adaptado.", url: "./#hoy", tag: "prueba" });
      return json({ enviados: n });
    }
    // La app se ha abierto por la mañana: señal de que se ha levantado. Se mira la noche al momento.
    if (cuerpo.levantado) {
      const { fecha: hoy, hora } = madrid();
      if (hora < 4 || hora >= 13) return json({ ok: true, fuera: true });
      await supabase.from("avisos_enviados").upsert({ usuario: u.user.id, fecha: hoy, tipo: "levantado" }, { onConflict: "usuario,fecha,tipo", ignoreDuplicates: true });
      const estado = await parteUsuario(u.user.id);
      const { data: b } = await supabase.from("bienestar").select("sueno_s").eq("usuario", u.user.id).eq("fecha", hoy).maybeSingle();
      return json({ ok: true, estado, noche: !!b?.sueno_s });
    }
    // Acceso para el icono de la pantalla de inicio: un código de un solo uso que crea una sesión propia
    // (copiar la sesión de Safari hacía que una cerrara a la otra).
    if (cuerpo.acceso) {
      const { data: l, error: e2 } = await supabase.auth.admin.generateLink({ type: "magiclink", email: u.user.email! });
      if (e2 || !l?.properties?.hashed_token) return json({ error: "No se pudo crear el acceso." }, 500);
      return json({ codigo: l.properties.hashed_token });
    }
    // Valoración hecha en la app: se copia a intervals.icu (esfuerzo 1-10 y sensación 1-5).
    if (cuerpo.valorar?.id) {
      const v = cuerpo.valorar, clave = await claveIntervals(u.user.id);
      if (!clave || !/^[\w-]+$/.test(String(v.id))) return json({ ok: false });
      const datosV: Record<string, number> = {};
      if (Number.isInteger(v.rpe) && v.rpe >= 1 && v.rpe <= 10) datosV.icu_rpe = v.rpe;
      if (Number.isInteger(v.feel) && v.feel >= 1 && v.feel <= 5) datosV.feel = v.feel;
      const r = await fetch(`https://intervals.icu/api/v1/activity/${v.id}`, { method: "PUT", headers: { Authorization: "Basic " + btoa(`API_KEY:${clave}`), "Content-Type": "application/json" }, body: JSON.stringify(datosV) });
      if (!r.ok) console.log("valorar intervals", r.status, (await r.text()).slice(0, 200));
      return json({ ok: r.ok });
    }
    return json({ ok: true });
  } catch (e) {
    console.log("error avisos", String(e));
    return json({ error: String((e as Error).message || e) }, 500);
  }
});
