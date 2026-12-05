// Avisos al móvil: activar las notificaciones de la mañana de Noa (Web Push).
// En iPhone solo funcionan con la app añadida a la pantalla de inicio (Compartir › Añadir a pantalla de inicio).
{
  const SB = window.SUPABASE;
  const soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const instalada = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const b64 = (s) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
  let reg = null;
  const conTiempo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tiempo")), ms))]);
  const registro = () => ("serviceWorker" in navigator ? navigator.serviceWorker.register("sw.js", { scope: "./" }).then((r) => (reg = r)) : Promise.reject(new Error("sin service worker")));
  registro().catch((e) => console.log("sw", e));
  // Nunca se queda esperando: si el iPhone tarda, se registra otra vez y como mucho espera unos segundos.
  const listo = async () => reg || (await conTiempo(registro().catch(() => navigator.serviceWorker.ready), 8000));

  async function estado() {
    if (!soporta) return esIOS && !instalada ? "instalar" : "no";
    if (esIOS && !instalada) return "instalar";
    if (Notification.permission === "denied") return "bloqueado";
    try { const r = await conTiempo(listo(), 4000); const s = await conTiempo(r.pushManager.getSubscription(), 3000); return s ? "activo" : "apagado"; } catch (_) { return "apagado"; }
  }
  async function activar() {
    const p = await Notification.requestPermission();
    if (p !== "granted") throw new Error("Sin permiso para avisos");
    const { data, error } = await SB.functions.invoke("avisos", { method: "GET" });
    if (error || !data?.clave_publica) throw new Error("El servidor de avisos aún no está listo");
    const r = await listo().catch(() => { throw new Error("El iPhone no ha dejado preparar los avisos. Cierra Fondo del todo y ábrelo otra vez desde el icono."); });
    const s = (await r.pushManager.getSubscription()) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(data.clave_publica) }));
    const j = s.toJSON();
    const { data: ses } = await SB.auth.getSession();
    const { error: e2 } = await SB.from("push_suscripciones").upsert({ endpoint: j.endpoint, usuario: ses?.session?.user?.id, p256dh: j.keys.p256dh, auth: j.keys.auth, dispositivo: navigator.userAgent.slice(0, 120) });
    if (e2) throw e2;
    await SB.functions.invoke("avisos", { body: { prueba: true } });
  }
  async function desactivar() {
    const r = await listo();
    const s = await r.pushManager.getSubscription();
    if (s) { await SB.from("push_suscripciones").delete().eq("endpoint", s.endpoint); await s.unsubscribe(); }
  }

  // Bloque dentro de "Ajustes de Noa".
  async function pintaBloque(caja) {
    if (!caja.innerHTML) caja.innerHTML = `<p class="sm mut">Comprobando los avisos de este móvil…</p>`;
    const e = await estado();
    const T = {
      instalar: `<p class="sm">Para recibir avisos en el iPhone, primero añade Fondo a tu pantalla de inicio: en Safari pulsa <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>. El icono tiene su propia sesión: antes de abrirlo, pulsa este botón y luego en el icono usa <b>Pegar acceso y entrar</b>.</p><button type="button" class="acc" id="avCopiar" style="width:100%;margin-top:8px">Copiar acceso para el icono</button>`,
      no: `<p class="sm">Este navegador no admite avisos. En iPhone hace falta iOS 16.4 o más nuevo y abrir Fondo desde el icono de la pantalla de inicio.</p>`,
      bloqueado: `<p class="sm">Los avisos están bloqueados. Actívalos en Ajustes del iPhone › Notificaciones › Fondo.</p>`,
      apagado: `<p class="sm mut">Cada mañana, en cuanto llegue tu noche del reloj, Noa te avisa con tu entreno de hoy adaptado.</p><button type="button" class="acc" id="avOn" style="width:100%;margin-top:8px">Activar avisos de la mañana</button>`,
      activo: `<p class="sm"><b>✓ Avisos activados en este móvil.</b> Te llegarán por la mañana en cuanto entre tu noche.</p><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="ghost" id="avPrueba" style="flex:1">Enviar aviso de prueba</button><button type="button" class="ghost" id="avOff" style="flex:1">Desactivar</button></div>`,
    };
    caja.innerHTML = T[e] + `<p class="sm" id="avMsg" style="margin-top:6px"></p>`;
    const msg = (t) => { const m = caja.querySelector("#avMsg"); if (m) m.textContent = t; };
    caja.querySelector("#avCopiar")?.addEventListener("click", async () => { try { const { data } = await SB.auth.getSession(); const rt = data?.session?.refresh_token; if (!rt) { msg("No hay sesión abierta aquí."); return; } await navigator.clipboard.writeText("fondo:" + rt); msg("Copiado. Abre Fondo desde el icono y pulsa Pegar acceso y entrar. Después Safari puede pedirte entrar otra vez: es normal."); } catch (x) { msg("No se pudo copiar: " + (x.message || x)); } });
    caja.querySelector("#avOn")?.addEventListener("click", async (ev) => { ev.target.disabled = true; msg("Activando…"); try { await activar(); pintaBloque(caja); } catch (x) { msg(String(x.message || x)); ev.target.disabled = false; } });
    caja.querySelector("#avPrueba")?.addEventListener("click", async () => { msg("Enviando…"); const { data } = await SB.functions.invoke("avisos", { body: { prueba: true } }); msg(data?.enviados ? "Enviado: te debería llegar en unos segundos." : "No se pudo enviar."); });
    caja.querySelector("#avOff")?.addEventListener("click", async () => { await desactivar(); pintaBloque(caja); });
  }
  window.bloqueAvisos = pintaBloque;
  // Tarjeta en Hoy para activarlos sin buscar en ajustes (desaparece al activarlos o al cerrarla).
  const tarjeta = document.createElement("div");
  tarjeta.id = "avisosHoy";
  async function pintaHoy() {
    const hoyEl = document.getElementById("parteManana") || document.getElementById("hoyHero");
    if (!hoyEl) return;
    if (!tarjeta.isConnected) hoyEl.after(tarjeta);
    const e = await estado();
    if (e === "activo" || store.get("avisosCerrado", false)) { tarjeta.innerHTML = ""; return; }
    tarjeta.innerHTML = `<div class="card avisos-card"><div class="av-cab">${ICOB("sol")}<b>Avisos de la mañana</b><button type="button" class="av-x" aria-label="Cerrar">✕</button></div><div id="avisosCajaHoy"></div></div>`;
    tarjeta.querySelector(".av-x").onclick = () => { store.set("avisosCerrado", true); tarjeta.innerHTML = ""; };
    pintaBloque(tarjeta.querySelector("#avisosCajaHoy"));
  }
  const rhAv = renderHoy;
  renderHoy = function () { rhAv(); pintaHoy().catch(() => {}); };
  pintaHoy().catch(() => {});
}
