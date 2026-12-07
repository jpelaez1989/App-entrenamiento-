// Carga tus datos reales (Supabase ← intervals.icu ← Suunto y Karoo) antes de arrancar la app.
// Si no hay configuración, arranca en modo demostración con los datos simulados del prototipo.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const C = window.CONFIG || {};

// Capa de diseño encima del estilo del prototipo.
{
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = "diseno.css?v=" + (window.VERSION_APP || Date.now());
  document.head.appendChild(l);
}
const DEP = { running: "run", trail: "run", senderismo: "run", ciclismo: "bike", natacion: "swim", fuerza: "str" };
const HORAS_ENTRE_SINCRONIZACIONES = 2;

const isoLocal = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

async function arrancar() {
  // diseno.js, rutas-reales.js y entrevista.js van dentro del bloque principal para poder usar sus funciones.
  let extra = "";
  {
    const ficheros = ["iconos.js", "diseno.js", "entreno.js", "rediseno.js", ...(window.SUPABASE ? ["rutas-reales.js", "deportes.js", "registro.js", "entrevista.js", "material.js", "conocimiento.js", "seguridad.js", "visual.js", "sueno.js", "avisos.js", "valorar.js", "repaso.js", "chat-nube.js", "refresco.js", "carrera-pro.js","mezcla.js","saber.js"] : [])];
    const v = window.VERSION_APP || Date.now();
    const s0 = document.getElementById("app-principal").textContent;
    let linea = s0.split("\n").length;
    const mapa = [["index.html", 1]];
    const textos = await Promise.all(ficheros.map((f) => fetch(f + "?v=" + v, { cache: window.VERSION_APP ? "default" : "no-cache" }).then((r) => (r.ok ? r.text() : "")).catch(() => "")));
    ficheros.forEach((f, i) => {
      const t = textos[i];
      // Un fichero con un error de escritura no debe tumbar toda la app: se salta y se avisa.
      try { new Function(t); } catch (e) { window.errorApp?.("Un trozo de la app no ha cargado", f + ": " + e.message); return; }
      mapa.push([f, linea + 1]);
      extra += "\n" + t;
      linea += 1 + t.split("\n").length - 1;
    });
    window.lugarError = (n) => { let r = ""; for (const [f, l] of mapa) if (n >= l) r = f + ", línea " + (n - l + 1); return r; };
  }
  const s = document.getElementById("app-principal");
  const n = document.createElement("script");
  n.textContent = s.textContent.replace(/\}\s*$/, "\n" + extra + "\nwindow.APP_OK = true;\n}\n");
  document.body.appendChild(n);
}

// ¿Ha llegado ya la noche de hoy? intervals.icu guarda cada noche con la fecha del día en que te despiertas.
// (Comprobado el 5/12 comparando con la app de Suunto: la fila de ayer es la noche anterior, no la de hoy.)
window.nocheDeHoy = (filas) => filas.find((f) => f.sueno_s > 0 && f.fecha === isoLocal(new Date())) || null;

// Botón "Actualizar ahora": fuerza la sincronización con intervals.icu y recarga.
window.sincronizarAhora = () => { sessionStorage.setItem("fondo.forzarSync", "1"); location.reload(); };

function aviso(html) {
  const d = document.createElement("div");
  d.id = "avisoDatos";
  d.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:60;max-width:92vw;background:var(--ink,#111);color:#fff;padding:10px 14px;border-radius:12px;font:14px/1.4 system-ui;box-shadow:0 6px 24px rgba(0,0,0,.25)";
  d.innerHTML = html + ' <button style="margin-left:8px;background:none;border:0;color:#fff;font-weight:700;cursor:pointer" aria-label="Cerrar">✕</button>';
  d.querySelector("button").onclick = () => d.remove();
  document.body.appendChild(d);
}

function pantallaAcceso(supabase, mensaje = "") {
  window.APP_OK = true; // la pantalla de acceso ya es la app: sin aviso de "tardando en cargar"
  document.getElementById("errorApp")?.remove();
  const d = document.createElement("div");
  d.style.cssText = "position:fixed;inset:0;z-index:100;display:grid;place-items:center;background:var(--bg,#f6f5f2);padding:24px";
  d.innerHTML = `
    <form style="max-width:360px;width:100%;font:16px/1.5 system-ui">
      <h1 style="margin:0 0 6px">Fondo</h1>
      <p style="margin:0 0 18px;color:#666">Entra con tu correo. Te mandamos un enlace para acceder sin contraseña.</p>
      <input type="email" required placeholder="tu@correo.com" autocomplete="email"
        style="width:100%;box-sizing:border-box;padding:12px 14px;border:1px solid #ccc;border-radius:10px;font:inherit">
      <button style="margin-top:12px;width:100%;padding:12px;border:0;border-radius:10px;background:#111;color:#fff;font:inherit;font-weight:600;cursor:pointer">Enviar enlace</button>
      <p class="estado" style="margin-top:12px;color:#666">${mensaje}</p>
    </form>
    <div style="max-width:360px;width:100%;font:15px/1.5 system-ui;margin-top:18px;border-top:1px solid #ddd;padding-top:16px">
      <b>¿Ya tienes la sesión abierta en Safari?</b>
      <p style="margin:4px 0 10px;color:#666">En Safari, ve a Chat › ruedecita › <b>Copiar acceso para el icono</b>. Vuelve aquí y pulsa:</p>
      <button type="button" class="pegar" style="width:100%;padding:12px;border:1px solid #111;border-radius:10px;background:#fff;color:#111;font:inherit;font-weight:600;cursor:pointer">Pegar acceso y entrar</button>
      <p style="margin:14px 0 6px;color:#666">O escribe el código de 6 cifras del correo, si te ha llegado uno:</p>
      <div style="display:flex;gap:8px"><input class="codigo" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" style="flex:1;min-width:0;box-sizing:border-box;padding:12px 14px;border:1px solid #ccc;border-radius:10px;font:inherit;letter-spacing:.2em">
      <button type="button" class="verif" style="padding:12px 16px;border:0;border-radius:10px;background:#111;color:#fff;font:inherit;font-weight:600">Entrar</button></div>
      <p class="estado2" style="margin-top:10px;color:#666"></p>
    </div>`;
  const correo = () => d.querySelector("input[type=email]").value.trim();
  d.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const email = correo();
    const est = d.querySelector(".estado");
    est.textContent = "Enviando…";
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    est.textContent = error ? (/rate limit/i.test(error.message) ? "Se han mandado demasiados correos seguidos. Espera una hora o usa \"Pegar acceso\" desde Safari." : "No se pudo enviar: " + error.message) : "Listo. Si te llega un código, escríbelo abajo. Si solo trae enlace, ábrelo en Safari y luego usa \"Pegar acceso\".";
  };
  const est2 = d.querySelector(".estado2");
  d.querySelector(".pegar").onclick = async () => {
    try {
      const t = (await navigator.clipboard.readText()).trim();
      if (/^fondo:/.test(t)) { est2.textContent = "Ese acceso es del sistema antiguo. Cópialo otra vez desde Safari."; return; }
      if (!/^fondo2:/.test(t)) { est2.textContent = "No encuentro el acceso copiado. Cópialo primero desde Safari."; return; }
      est2.textContent = "Entrando…";
      // Sesión propia para el icono (no comparte la de Safari, así ninguna cierra a la otra).
      let { error } = await supabase.auth.verifyOtp({ token_hash: t.slice(7), type: "magiclink" });
      if (error) ({ error } = await supabase.auth.verifyOtp({ token_hash: t.slice(7), type: "email" }));
      if (error) { est2.textContent = "Ese acceso ya no vale. Cópialo otra vez desde Safari."; return; }
      navigator.clipboard.writeText("").catch(() => {});
      location.reload();
    } catch (_) { est2.textContent = "El iPhone no ha dejado pegar. Prueba otra vez y pulsa Permitir."; }
  };
  d.querySelector(".verif").onclick = async () => {
    const crudo = d.querySelector(".codigo").value.trim();
    if (/^fondo2:/.test(crudo)) { // han pegado aquí el acceso copiado de Safari
      est2.textContent = "Entrando…";
      let { error } = await supabase.auth.verifyOtp({ token_hash: crudo.slice(7), type: "magiclink" });
      if (error) ({ error } = await supabase.auth.verifyOtp({ token_hash: crudo.slice(7), type: "email" }));
      if (error) { est2.textContent = "Ese acceso ya no vale. Cópialo otra vez desde Safari."; return; }
      return location.reload();
    }
    const token = crudo.replace(/\D/g, ""), email = correo();
    if (!email || token.length < 6) { est2.textContent = "Escribe tu correo arriba y el código del email."; return; }
    est2.textContent = "Comprobando…";
    const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
    if (error) { est2.textContent = "Código no válido o caducado."; return; }
    location.reload();
  };
  document.body.appendChild(d);
}

// Datos finos de cada entreno para que Noa lo analice como un entrenador (todo viene del reloj vía intervals.icu).
function detalle(a) {
  const d = a.datos || {}, n = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  return {
    tipo: d.type || null, inicio: d.start_date_local || null, total_s: n(d.elapsed_time), mov_s: n(d.moving_time),
    fcMax: n(d.max_heartrate), fcZonas: Array.isArray(d.icu_hr_zones) ? d.icu_hr_zones : null, fcZonasS: Array.isArray(d.icu_hr_zone_times) ? d.icu_hr_zone_times : null,
    lthr: n(d.lthr), vel: n(d.average_speed), velMax: n(d.max_speed), cad: n(d.average_cadence), zancada: n(d.average_stride),
    bajada: n(d.total_elevation_loss), altMax: n(d.max_altitude), altMin: n(d.min_altitude), vVert: n(d.average_vertical_speed),
    temp: n(d.average_temp), kcal: n(d.calories), trimp: n(d.trimp), intensidad: n(d.icu_intensity), carga: n(d.icu_training_load),
    desacople: n(d.decoupling), ef: n(d.icu_efficiency_factor), w: n(d.icu_average_watts), np: n(d.icu_weighted_avg_watts), ftp: n(d.icu_ftp),
    vi: n(d.icu_variability_index), polarizacion: n(d.polarization_index), sensacion: n(d.feel), rpe: n(d.icu_rpe), vueltas: n(d.icu_lap_count), dispositivo: d.device_name || null,
  };
}

function zonas(a) {
  const t = a?.datos?.icu_hr_zone_times;
  if (Array.isArray(t) && t.length) {
    const z = [0, 0, 0, 0, 0];
    t.forEach((s, i) => (z[Math.min(4, i)] += Number(s) || 0));
    const tot = z.reduce((x, y) => x + y, 0);
    if (tot > 0) return z.map((x) => x / tot);
  }
  return [0.65, 0.25, 0.07, 0.03, 0];
}

/** Serie de 60 días (de más antiguo a hoy), rellenando huecos con el último valor conocido. */
function serie60(filas, campo, transformar = (x) => x) {
  const porFecha = new Map(filas.filter((f) => f[campo] != null).map((f) => [f.fecha, transformar(Number(f[campo]))]).filter(([, v]) => v != null && !Number.isNaN(v)));
  if (porFecha.size < 7) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const out = [];
  let ultimo = null;
  for (let i = 59; i >= 0; i--) {
    const d = new Date(hoy);
    d.setDate(d.getDate() - i);
    const v = porFecha.get(isoLocal(d));
    if (v != null) ultimo = v;
    out.push(v ?? ultimo);
  }
  // Antes de la primera noche real no hay datos: se rellena con TU media real (nunca con un valor suelto).
  const reales = [...porFecha.values()];
  const mediaReal = reales.reduce((a, b) => a + b, 0) / reales.length;
  return out.map((v) => v ?? mediaReal);
}

/** Entrenador con IA a través de la función "entrenador". Misma forma que usa el prototipo:
 *  SAMPLE(mensajes, {onText, tools:[{name, description, inputSchema, execute}]}) → {text} */
/** Perfil vacío de un atleta nuevo: lo rellena el entrenador en la entrevista. */
function fichaNueva(reiniciado) {
  const d = new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10);
  return {
    nombre: "", sexo: "h", nac: "1990-01-01", altura: 175, peso: 70, anos: "2", sudor: "1",
    tipo: "forma", dep: "asfalto", dist: "10K", fecha: d, meta: "", marcaD: "10K", marcaObj: "", fechaM: d,
    diasSel: [1, 3, 5, 6], largo: 6, horas: 5, acceso: [], lesiones: [], notas: "", geles: "bien", alergias: "",
    carreras: [], material: [], despensa: [], aprendizajes: [], fisio: {}, entrevista: "pendiente",
    ...(reiniciado ? { reiniciado } : {}), actualizado: Date.now(),
  };
}

// "pro": la entrevista, comprobar carreras y cambios importantes del plan (lesión, carrera, semana nueva).
function elegirModo(messages, opciones) {
  if (opciones.pro) return "pro";
  let perfil = null;
  try { perfil = JSON.parse(localStorage.getItem("fondo3.perfil") || "null"); } catch (_) {}
  if (!perfil || perfil.entrevista !== "hecha") return "pro";
  const ultimo = [...messages].reverse().find((m) => m.role === "user" && typeof m.content === "string");
  const txt = (ultimo?.content || "").slice(-1500);
  if (/COMPRUEBA ESTA CARRERA|REVISIÓN MENSUAL DE LA GUÍA|EMPIEZA AHORA LA ENTREVISTA/.test(txt)) return "pro";
  if (/\b(plan|planific|semana que viene|pr[oó]xima semana|cambi[ao]r? (el|la|mi)|lesi[oó]n|lesionad|me duele|dolor|rotura|carrera nueva|nueva carrera|inscrit|apuntado|objetivo|taper|puesta a punto)/i.test(txt)) return "pro";
  return "diario";
}

// Conectar intervals.icu con la clave propia de cada atleta (se guarda solo en su fila de perfiles).
window.formIntervals = () => `<div class="card" id="ivCaja" style="margin-top:12px">
  <b>Conecta tu intervals.icu</b>
  <p class="sm mut" style="margin:6px 0 10px">1. Crea una cuenta gratis en intervals.icu y conecta tu reloj (Garmin, Suunto, Coros, Polar…) y Strava si lo usas.<br>2. En intervals.icu entra en Settings › Developer Settings y pulsa "Generate API Key".<br>3. Copia la clave y pégala aquí.</p>
  <input id="ivClave" placeholder="Tu API Key de intervals.icu" autocomplete="off" autocapitalize="off" spellcheck="false">
  <button type="button" class="acc" id="ivGuardar" style="width:100%;margin-top:10px">Conectar</button>
  <p class="sm" id="ivMsg" style="margin-top:8px"></p></div>`;
document.addEventListener("click", async (e) => {
  if (e.target.id !== "ivGuardar") return;
  const clave = (document.getElementById("ivClave")?.value || "").trim();
  const msg = document.getElementById("ivMsg");
  if (clave.length < 10) { msg.textContent = "Pega la clave completa."; return; }
  e.target.disabled = true; msg.textContent = "Conectando y trayendo tus datos de un año… puede tardar un minuto.";
  const sb = window.SUPABASE;
  const { error } = await sb.from("perfiles").upsert({ id: window.USUARIO, intervals_clave: clave });
  if (error) { msg.textContent = "No se pudo guardar: " + error.message; e.target.disabled = false; return; }
  const { data: r, error: e2 } = await sb.functions.invoke("sincronizar-intervals", { body: { dias: 365 } });
  if (e2 || r?.error) {
    await sb.from("perfiles").upsert({ id: window.USUARIO, intervals_clave: null });
    msg.textContent = "intervals.icu no acepta esa clave. Revisa que la has copiado entera.";
    e.target.disabled = false;
    return;
  }
  if (e.target.closest("#alta")) {
    // En pleno registro no se recarga (se perderían los datos): se recarga al terminarlo.
    window.RECARGAR_TRAS_REGISTRO = true;
    msg.textContent = `Conectado: ${r.entrenos} entrenos y ${r.dias_con_sueno} noches importadas. Ya puedes seguir.`;
    return;
  }
  msg.textContent = `Conectado: ${r.entrenos} entrenos y ${r.dias_con_sueno} noches importadas. Recargando…`;
  setTimeout(() => location.reload(), 1500);
}, true);

function crearEntrenador(supabase) {
  return async (mensajes, opciones = {}) => {
    const herramientas = opciones.tools || [];
    const tools = herramientas.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
    const messages = mensajes.map((m) => ({ role: m.role, content: m.content }));
    // Modelo según la importancia: Sonnet para lo que decide el plan, Haiku para el chat diario (mucho más barato).
    const modo = elegirModo(messages, opciones);
    for (let vuelta = 0; vuelta < 5; vuelta++) {
      const { data, error } = await supabase.functions.invoke("entrenador", { body: { messages, tools, modo } });
      if (error || data?.error) throw new Error(data?.error || error.message);
      const texto = data.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
      if (data.stop_reason !== "tool_use") {
        opciones.onText?.({ text: texto });
        return { text: texto };
      }
      messages.push({ role: "assistant", content: data.content });
      const resultados = [];
      for (const b of data.content.filter((x) => x.type === "tool_use")) {
        const h = herramientas.find((t) => t.name === b.name);
        try {
          resultados.push({ type: "tool_result", tool_use_id: b.id, content: String(h ? await h.execute(b.input) : "Herramienta desconocida") });
        } catch (e) {
          resultados.push({ type: "tool_result", tool_use_id: b.id, content: "Error: " + (e.message || e), is_error: true });
        }
      }
      messages.push({ role: "user", content: resultados });
    }
    throw new Error("El entrenador no terminó de responder.");
  };
}

/** Guarda en la base de datos lo que el atleta responde al entrenador. */
function crearRegistro(supabase, usuario) {
  return async (r) => {
    const fecha = isoLocal(new Date());
    if (r.momento === "manana") {
      const fila = { usuario, fecha };
      for (const k of ["energia", "agujetas", "estres", "motivacion", "sintomas_ciclo"]) if (r[k] != null) fila[k] = r[k];
      if (r.molestia) fila.molestia = r.molestia;
      if (r.nota) fila.nota = r.nota;
      const { error } = await supabase.from("sensaciones").upsert(fila, { onConflict: "usuario,fecha" });
      if (error) throw error;
    } else {
      const { error } = await supabase.from("valoraciones").insert({ usuario, fecha, rpe: r.rpe ?? null, sensaciones: r.sensaciones ?? null, molestia: r.molestia ?? null, nota: r.nota ?? null });
      if (error) throw error;
    }
    return "Guardado.";
  };
}

async function cargar() {
  if (!C.SUPABASE_URL || !C.SUPABASE_PUBLISHABLE_KEY) {
    arrancar();
    aviso("Modo demostración: los datos son simulados hasta conectar tu cuenta.");
    return;
  }

  const supabase = createClient(C.SUPABASE_URL, C.SUPABASE_PUBLISHABLE_KEY);
  window.SUPABASE = supabase;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return pantallaAcceso(supabase);
  const entrenador = crearEntrenador(supabase);
  window.registrarRespuestas = crearRegistro(supabase, session.user.id);
  window.USUARIO = session.user.id;

  // Ficha del atleta: la de la nube manda si es más reciente que la de este móvil.
  try {
    const { data: f } = await supabase.from("perfiles").select("ficha, reloj, chat, chat_previo, chat_actualizado").maybeSingle();
    window.RELOJ = f?.reloj || null;
    let local = JSON.parse(localStorage.getItem("fondo3.perfil") || "null");
    // Perfil reiniciado desde la nube: se borra todo lo guardado en este móvil y se empieza de cero.
    if (f?.ficha?.solo_reinicio && local?.reiniciado !== f.ficha.reiniciado) {
      Object.keys(localStorage).filter((k) => k.startsWith("fondo3.")).forEach((k) => localStorage.removeItem(k));
      local = null;
      localStorage.setItem("fondo3.perfil", JSON.stringify(fichaNueva(f.ficha.reiniciado)));
    } else if (f?.ficha && !f.ficha.solo_reinicio && (!local || (f.ficha.actualizado || 0) > (local.actualizado || 0))) {
      localStorage.setItem("fondo3.perfil", JSON.stringify(f.ficha));
    } else if (!f?.ficha && !local) {
      // Usuario nuevo: perfil vacío, nada de datos de ejemplo.
      localStorage.setItem("fondo3.perfil", JSON.stringify(fichaNueva(null)));
    }
    // Chat con Noa: el de la nube manda si es más reciente (así no se pierde y es el mismo en Safari y en el icono).
    try {
      const tl = +(localStorage.getItem("fondo3.chatT") || 0), lc = JSON.parse(localStorage.getItem("fondo3.chat") || "[]");
      if (Array.isArray(f?.chat) && ((f.chat_actualizado || 0) > tl || (!lc.length && f.chat.length))) {
        localStorage.setItem("fondo3.chat", JSON.stringify(f.chat));
        localStorage.setItem("fondo3.chatT", String(f.chat_actualizado || Date.now()));
      }
      if (Array.isArray(f?.chat_previo) && f.chat_previo.length && !localStorage.getItem("fondo3.chatPrevio")) localStorage.setItem("fondo3.chatPrevio", JSON.stringify(f.chat_previo));
    } catch (_) {}
    window.FICHA_OK = true; // solo se sube la ficha si antes se pudo leer la de la nube
  } catch (_) {}
  const ficha = JSON.parse(localStorage.getItem("fondo3.perfil") || "null");
  window.ENTREVISTA_PENDIENTE = ficha?.entrevista !== "hecha";
  // Con la entrevista pendiente, el saludo automático de la mañana no sale: primero la entrevista.
  // (La app solo saluda si SAMPLE === window.SAMPLE_REAL; aquí cada lectura da una copia distinta.)
  Object.defineProperty(window, "SAMPLE_REAL", {
    configurable: true,
    get: () => (window.ENTREVISTA_PENDIENTE ? (...a) => entrenador(...a) : entrenador),
  });

  const avisos = [];
  try {
    // 1. Sincronizar con intervals.icu si hace rato que no se hace
    const ayer = new Date(Date.now() - 864e5);
    const [{ data: perfil }, rUlt, rAta] = await Promise.all([
      supabase.from("perfiles").select("intervals_ultima_sincronizacion").maybeSingle(),
      supabase.from("bienestar").select("fecha,sueno_s,act:datos->>updated").gte("fecha", isoLocal(ayer)).order("fecha"),
      supabase.from("sueno_atajo").select("fecha,sueno_s").gte("fecha", isoLocal(ayer)),
    ]);
    const ultima = perfil?.intervals_ultima_sincronizacion ? new Date(perfil.intervals_ultima_sincronizacion) : null;
    // Por la mañana, mientras no llegue la noche de hoy, se vuelve a mirar cada 15 minutos.
    let faltaNoche = false;
    try { faltaNoche = !window.nocheDeHoy([...(rUlt.data || []), ...(rAta.data || [])]); } catch (_) {}
    const forzar = sessionStorage.getItem("fondo.forzarSync") === "1";
    sessionStorage.removeItem("fondo.forzarSync");
    const toca = forzar || !ultima || Date.now() - ultima.getTime() > HORAS_ENTRE_SINCRONIZACIONES * 3600e3 || (faltaNoche && Date.now() - ultima.getTime() > 15 * 60e3);
    // Sincronizar con intervals.icu. La primera vez se espera; después la app abre al momento con lo guardado
    // y la sincronización sigue por detrás (al terminar se refresca sola).
    const sincronizar = async (enFondo) => {
      const { data: r, error } = await supabase.functions.invoke("sincronizar-intervals", { body: { dias: ultima ? 10 : 365 } });
      if (error) (enFondo ? (t) => aviso(t) : (t) => avisos.push(t))("No se pudo actualizar desde intervals.icu ahora mismo. Te enseño lo último guardado.");
      if (!error && Array.isArray(r?.material) && r.material.length) window.RELOJ = { ...(window.RELOJ || {}), material: r.material };
      else if (r?.sin_conexion) window.SIN_INTERVALS = true;
      else if (!ultima) (enFondo ? (t) => aviso(t) : (t) => avisos.push(t))(`Primera sincronización: ${r.entrenos} entrenos y ${r.dias_con_sueno} noches de sueño importadas.`);
    };
    if (toca && !ultima) await sincronizar(false);

    const leer = async () => {
    // 2. Leer los datos guardados
    const desde = new Date();
    desde.setDate(desde.getDate() - 120);
    const [{ data: acts, error: e1 }, { data: bien, error: e2 }] = await Promise.all([
      supabase.from("actividades").select("id,id_origen,fecha,deporte,nombre,tiempo_mov_s,distancia_m,desnivel_m,carga,datos").gte("fecha", isoLocal(desde)).order("fecha"),
      supabase.from("bienestar").select("fecha,sueno_s,vfc_rmssd,fc_reposo,sueno_puntuacion,sueno_calidad,fc_dormido:datos->avgSleepingHR,spo2:datos->spO2,pasos:datos->steps,act:datos->>updated").gte("fecha", isoLocal(new Date(Date.now() - 60 * 864e5))).order("fecha"),
    ]);
    if (e1 || e2) throw e1 || e2;
    // Sueño que llega al instante desde el iPhone (Atajo): rellena la noche si intervals.icu aún no la tiene y añade las fases.
    try {
      const { data: ata } = await supabase.from("sueno_atajo").select("fecha,sueno_s,en_cama_s,profundo_s,rem_s,ligero_s,despierto_s,inicio,fin,recibido").gte("fecha", isoLocal(new Date(Date.now() - 60 * 864e5)));
      for (const a of ata || []) {
        let f = bien.find((x) => x.fecha === a.fecha);
        if (!f) { f = { fecha: a.fecha }; bien.push(f); }
        if (!(f.sueno_s > 0) && a.sueno_s > 0) { f.sueno_s = a.sueno_s; f.fuenteSueno = "iPhone"; }
        f.fases = a;
      }
      bien.sort((x, y) => (x.fecha < y.fecha ? -1 : 1));
    } catch (_) {}

    const ACTS = acts
      .filter((a) => DEP[a.deporte] && a.tiempo_mov_s > 0)
      .map((a) => {
        const min = a.tiempo_mov_s / 60;
        return {
          f: a.fecha,
          uid: a.id,
          ido: a.id_origen,
          sp: DEP[a.deporte],
          dep: a.deporte,
          min,
          tss: a.carga ?? (min / 60) * 0.72 * 0.72 * 100,
          km: (a.distancia_m || 0) / 1000,
          up: Math.round(a.desnivel_m || 0),
          src: a.datos?.device_name || "intervals.icu",
          z: zonas(a),
          nombre: a.nombre,
          fc: a.datos?.average_heartrate ? Math.round(a.datos.average_heartrate) : null,
          det: detalle(a),
        };
      });

    // Pulso más alto visto en tus entrenos (si intervals.icu no tiene el máximo configurado).
    const maxVistos = acts.map((a) => a.datos?.max_heartrate).filter((x) => x > 120 && x < 230);
    window.FCMAX_OBS = maxVistos.length ? Math.max(...maxVistos) : null;

    const w = {
      s: serie60(bien, "sueno_s", (x) => (x > 0 && x <= 14 * 3600 ? x / 3600 : null)), // más de 14 h es un error del reloj
      h: serie60(bien, "vfc_rmssd"),
      r: serie60(bien, "fc_reposo"),
    };
    const faltan = [!w.s && "sueño", !w.h && "VFC", !w.r && "pulso en reposo"].filter(Boolean);
    // Sin al menos 7 noches reales, la app no enseña datos de salud (nada simulado).
    window.SIN_SALUD = faltan;
    const conSueno = bien.filter((f) => f.sueno_s > 0 && f.sueno_s <= 14 * 3600);
    const nh = window.nocheDeHoy(bien);
    window.NOCHES = conSueno.map((f) => ({ fecha: f.fecha, fases: f.fases || null, fuente: f.fuenteSueno || "Suunto", sueno: f.sueno_s / 3600, puntos: f.sueno_puntuacion, calidad: f.sueno_calidad, vfc: f.vfc_rmssd != null ? +f.vfc_rmssd : null, fcr: f.fc_reposo, fcDormido: f.fc_dormido != null ? +f.fc_dormido : null, spo2: f.spo2 != null ? +f.spo2 : null, pasos: f.pasos != null ? +f.pasos : null, act: f.act }));
    window.SALUD_INFO = { ultima: (nh || conSueno.at(-1))?.fecha || null, hoy: !!nh, sincronizado: new Date() };

    const NOMBRES = { run: "Carrera", bike: "Bici", swim: "Natación", str: "Fuerza" };
    const recientes = ACTS.slice(-5).map((a) => ({ t: new Date(a.f + "T12:00").getTime(), txt: `${NOMBRES[a.sp]} ${Math.round(a.min)} min · ${a.km.toFixed(1).replace(".", ",")} km` }));
    const ultimaNoche = bien.at(-1);
    if (ultimaNoche) recientes.push({ t: new Date(ultimaNoche.fecha + "T08:00").getTime(), txt: "Sueño, variabilidad y pulso en reposo" });

    window.DATOS_REALES = { acts: ACTS, w, sincronizado: Date.now(), log: recientes.sort((a, b) => a.t - b.t) };
    };
    await leer();
    if (toca && ultima) {
      window.SYNC_FONDO = sincronizar(true)
        .then(leer)
        .then(() => window.refrescarApp?.())
        .catch((e) => console.log("sync fondo", e));
    }
  } catch (e) {
    avisos.push("Error al cargar tus datos: " + (e.message || e) + ". Se muestran datos simulados.");
  }
  arrancar();
  if (avisos.length) aviso(avisos.join("<br>"));
}

cargar();
