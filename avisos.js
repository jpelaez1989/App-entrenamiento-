// Avisos al móvil: activar las notificaciones de la mañana de Noa (Web Push).
// En iPhone solo funcionan con la app añadida a la pantalla de inicio (Compartir › Añadir a pantalla de inicio).
{
  const SB = window.SUPABASE;
  const soporta = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const instalada = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const esIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const b64 = (s) => { const p = "=".repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
  let reg = null;
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then((r) => { reg = r; }).catch(() => {});

  async function estado() {
    if (!soporta) return esIOS && !instalada ? "instalar" : "no";
    if (esIOS && !instalada) return "instalar";
    if (Notification.permission === "denied") return "bloqueado";
    try { const r = reg || (await navigator.serviceWorker.ready); const s = await r.pushManager.getSubscription(); return s ? "activo" : "apagado"; } catch (_) { return "apagado"; }
  }
  async function activar() {
    const p = await Notification.requestPermission();
    if (p !== "granted") throw new Error("Sin permiso para avisos");
    const { data, error } = await SB.functions.invoke("avisos", { method: "GET" });
    if (error || !data?.clave_publica) throw new Error("El servidor de avisos aún no está listo");
    const r = reg || (await navigator.serviceWorker.ready);
    const s = (await r.pushManager.getSubscription()) || (await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(data.clave_publica) }));
    const j = s.toJSON();
    const { data: ses } = await SB.auth.getSession();
    const { error: e2 } = await SB.from("push_suscripciones").upsert({ endpoint: j.endpoint, usuario: ses?.session?.user?.id, p256dh: j.keys.p256dh, auth: j.keys.auth, dispositivo: navigator.userAgent.slice(0, 120) });
    if (e2) throw e2;
    await SB.functions.invoke("avisos", { body: { prueba: true } });
  }
  async function desactivar() {
    const r = reg || (await navigator.serviceWorker.ready);
    const s = await r.pushManager.getSubscription();
    if (s) { await SB.from("push_suscripciones").delete().eq("endpoint", s.endpoint); await s.unsubscribe(); }
  }

  // Bloque dentro de "Ajustes de Noa".
  async function pintaBloque(caja) {
    const e = await estado();
    const T = {
      instalar: `<p class="sm">Para recibir avisos en el iPhone, primero añade Fondo a tu pantalla de inicio: en Safari pulsa <b>Compartir</b> (el cuadrado con la flecha) y luego <b>Añadir a pantalla de inicio</b>. Abre Fondo desde ese icono y vuelve aquí.</p>`,
      no: `<p class="sm mut">Este navegador no admite avisos.</p>`,
      bloqueado: `<p class="sm">Los avisos están bloqueados. Actívalos en Ajustes del iPhone › Notificaciones › Fondo.</p>`,
      apagado: `<p class="sm mut">Cada mañana, en cuanto llegue tu noche del reloj, Noa te avisa con tu entreno de hoy adaptado.</p><button type="button" class="acc" id="avOn" style="width:100%;margin-top:8px">Activar avisos de la mañana</button>`,
      activo: `<p class="sm"><b>✓ Avisos activados en este móvil.</b> Te llegarán por la mañana en cuanto entre tu noche.</p><div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="ghost" id="avPrueba" style="flex:1">Enviar aviso de prueba</button><button type="button" class="ghost" id="avOff" style="flex:1">Desactivar</button></div>`,
    };
    caja.innerHTML = T[e] + `<p class="sm" id="avMsg" style="margin-top:6px"></p>`;
    const msg = (t) => { const m = caja.querySelector("#avMsg"); if (m) m.textContent = t; };
    caja.querySelector("#avOn")?.addEventListener("click", async (ev) => { ev.target.disabled = true; msg("Activando…"); try { await activar(); pintaBloque(caja); } catch (x) { msg(String(x.message || x)); ev.target.disabled = false; } });
    caja.querySelector("#avPrueba")?.addEventListener("click", async () => { msg("Enviando…"); const { data } = await SB.functions.invoke("avisos", { body: { prueba: true } }); msg(data?.enviados ? "Enviado: te debería llegar en unos segundos." : "No se pudo enviar."); });
    caja.querySelector("#avOff")?.addEventListener("click", async () => { await desactivar(); pintaBloque(caja); });
  }
  window.bloqueAvisos = pintaBloque;
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#noaAjustes")) return;
    setTimeout(() => {
      const cuerpo = document.querySelector("#noaHoja .nh-cuerpo");
      if (!cuerpo || cuerpo.querySelector("#avisosCaja")) return;
      cuerpo.insertAdjacentHTML("afterbegin", `<h3>Avisos al móvil</h3><div id="avisosCaja"></div>`);
      pintaBloque(cuerpo.querySelector("#avisosCaja"));
    }, 0);
  });
}
