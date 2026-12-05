// Mejoras visuales al estilo de las mejores apps de entrenamiento (Runna, TrainingPeaks…):
// semana en tarjetas por día con deporte, duración, distancia y estado; resumen semanal por deporte;
// chat con cabecera del entrenador y texto con formato (negritas y listas).
{
  const SPI = new Proxy({}, { get: (_, k) => (window.ICO_SP[k] ? ICO(window.ICO_SP[k], { t: 18 }) : undefined) });

  // ---------- Plan: resumen de la semana + tarjetas por día ----------
  const semEl = document.getElementById("semana");
  const resumen = document.createElement("div");
  resumen.id = "semResumen";
  semEl?.before(resumen);

  function pintaSemanaPlan() {
    if (!semEl || window.sinPlan?.()) { resumen.innerHTML = ""; return; }
    const { out } = planSemana(), di = dow(hoy);
    let totMin = 0, totKm = 0, nSes = 0, totTss = 0, hMin = 0, hKm = 0, hTss = 0, nNo = 0;
    const nb = (t) => String(t).replace(/ (?=h\b|km\b|m\b|TSS\b)/g, "\u00a0").replace(/(\d) h\u00a0/g, "$1\u00a0h\u00a0");
    const cifras = (min, km, tss) => [min ? fmtMin(min) : "", km > 0.1 ? dec(km) + " km" : "", tss ? Math.round(tss) + " TSS" : ""].filter(Boolean).map(nb).join(" · ");
    const porSp = {};
    semEl.innerHTML = out.map((s, i) => {
      const d = addD(lunes, i), pas = i < di, esHoy = i === di;
      const desc = s.sp === "rest";
      const reales = window.realesDia ? window.realesDia(d) : [];
      const rMin = reales.reduce((t, a) => t + a.min, 0), rKm = reales.reduce((t, a) => t + (a.km || 0), 0), rTss = reales.reduce((t, a) => t + (a.tss || 0), 0);
      hMin += rMin; hKm += rKm; hTss += rTss;
      const fallado = pas && !desc && !s.previo && !reales.length;
      if (fallado) nNo++;
      const conReal = !s.previo && !desc && (reales.length || fallado);
      let km = 0, tss = 0;
      if (!desc && s.min) {
        try { const r = window.resumenSesion ? window.resumenSesion(s) : null; km = r && r.km > 0.2 && s.sp !== "swim" ? r.km : 0; tss = r && r.tss ? r.tss : 0; } catch (_) {}
        totMin += s.min; totKm += km; totTss += tss; nSes++;
        porSp[s.sp] = (porSp[s.sp] || 0) + s.min;
      }
      const hecho = (typeof hechoDia === "function" ? hechoDia(i, s) : "") || "";
      const meta = conReal ? "" : desc ? (s.previo ? "" : "Día libre para asimilar") : [fmtMin(s.min), km ? dec(km) + " km" : "", tss ? Math.round(tss) + " TSS" : "", s.z && s.z !== "—" ? s.z : ""].filter(Boolean).map(nb).join(" · ");
      const pvh = conReal ? `<div class="pvh ${fallado ? "solo" : ""}"><span><small>Previsto</small>${cifras(s.min, km, tss)}</span>${fallado ? "" : `<span><small>Hecho</small>${cifras(rMin, rKm, rTss)}</span>`}</div>` : "";
      const estado = fallado ? '<span class="tag no">No hecho</span>' : hecho || (s.mod ? '<span class="tag chg">Cambiado</span>' : s.motivo && !pas ? '<span class="tag">Ajustado</span>' : "");
      const lineaReal = reales.map((a) => { const t = window.tipoAct(a); return `<span class="real">${ICO(t.ic, { t: 15 })}<b>${esc(t.n)}</b> ${conReal ? "" : esc(window.datosAct(a)).replace(/ h /g, "\u00a0h\u00a0").replace(/ (km|m)\b/g, "\u00a0$1")}</span>`; }).join("");
      return `<div class="row dia ${desc ? "libre" : ""} ${esHoy ? "hoy" : ""} ${pas ? "pasado" : ""} ${fallado ? "fallado" : ""}" style="--c:${SPC[s.sp] || "#b7bcc4"}">
        <div class="d">${DIAS[i]}<small>${d.getDate()}</small></div>
        <div class="cuerpo"><span class="tit"><span class="ico" aria-hidden="true">${SPI[s.sp] || "•"}</span>${esc(desc && !s.previo ? "Descanso" : s.n)}</span>${meta ? `<span class="meta">${esc(meta)}</span>` : ""}${s.dos ? `<span class="meta">+ ${esc(s.dos.n)} · ${fmtMin(s.dos.min)}</span>` : ""}${lineaReal}</div>
        <div class="n">${estado}</div>${pvh}</div>`;
    }).join("");
    const orden = ["run", "brick", "bike", "swim", "str"].filter((k) => porSp[k]);
    resumen.innerHTML = nSes ? `<div class="semRes">
      <div><small>Tiempo</small><b>${fmtMin(totMin)}</b></div>
      <div><small>Distancia</small><b>${totKm ? dec(totKm) + " km" : "—"}</b></div>
      <div><small>Sesiones</small><b>${nSes}</b></div></div>
      <div class="semPvh"><span></span><small>Tiempo</small><small>Km</small><small>TSS</small>
        <b>Previsto</b><span>${nb(fmtMin(totMin))}</span><span>${totKm ? dec(totKm) : "—"}</span><span>${Math.round(totTss) || "—"}</span>
        <b>Hecho</b><span>${hMin ? nb(fmtMin(hMin)) : "—"}</span><span>${hKm > 0.1 ? dec(hKm) : "—"}</span><span>${Math.round(hTss) || "—"}</span></div>
      ${nNo ? `<p class="semNo">${nNo} ${nNo === 1 ? "sesión sin hacer" : "sesiones sin hacer"} esta semana</p>` : ""}
      <div class="semBar">${orden.map((k) => `<i style="flex:${porSp[k]};background:${SPC[k]}" title="${esc(SPORTN[k])}"></i>`).join("")}</div>
      <div class="semLeg">${orden.map((k) => `<span><i style="background:${SPC[k]}"></i>${esc(SPORTN[k])} ${fmtMin(porSp[k])}</span>`).join("")}</div>` : "";
  }
  const rpV = renderPlan;
  renderPlan = function () { rpV(); try { pintaSemanaPlan(); } catch (e) { window.anotaFallo?.("visual-plan", e); } };

  // ---------- Chat: cabecera del entrenador y texto con formato ----------
  const head = document.querySelector("#v-chat .head");
  if (head && !document.getElementById("chatCab")) {
    head.insertAdjacentHTML("afterbegin", `<div id="chatCab"><span class="av">F</span><span><b>Tu entrenador</b><small>Conoce tus entrenos, tu sueño y tus carreras</small></span></div>`);
  }
  const formato = (html) => {
    const i = html.indexOf('<span class="chg">');
    const txt = i >= 0 ? html.slice(0, i) : html, resto = i >= 0 ? html.slice(i) : "";
    return txt
      .replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>")
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/^\s*[-*]\s+/gm, "• ")
      .replace(/^\s*---+\s*$/gm, "") + resto;
  };
  const rcV = renderChat;
  renderChat = function () {
    rcV();
    try { document.querySelectorAll("#chatLog .msg.a").forEach((m) => { m.innerHTML = formato(m.innerHTML); }); } catch (e) { window.anotaFallo?.("visual-chat", e); }
  };
}

// ---------- Datos: tarjetas, lista de entrenos y seguridad legible ----------
{
  const SPI = new Proxy({}, { get: (_, k) => (window.ICO_SP[k] ? ICO(window.ICO_SP[k], { t: 22 }) : undefined) });
  // Nombres genéricos que pone el reloj en inglés y mayúsculas.
  const NOMBRE_GEN = { HIKING: "Senderismo", RUNNING: "Carrera", "TRAIL RUNNING": "Trail", CYCLING: "Bici", "ROAD CYCLING": "Bici de carretera", "MOUNTAIN BIKING": "BTT", "POOL SWIMMING": "Natación en piscina", "OPEN WATER SWIMMING": "Aguas abiertas", WALKING: "Caminata", "INDOOR CYCLING": "Rodillo", GYM: "Fuerza" };
  const dEnt = document.getElementById("d-entrenos");
  const lista = document.createElement("div");
  lista.id = "actLista";
  dEnt?.prepend(lista);

  function pintaEntrenos() {
    const A = allActs().slice().reverse().slice(0, 60);
    if (!A.length) { lista.innerHTML = `<div class="card" style="text-align:center"><p class="mut">Aún no hay entrenos. Conecta tu reloj a intervals.icu y aparecerán aquí.</p></div>`; return; }
    let html = "", semAct = "";
    A.forEach((a) => {
      const ini = addD(a.f, -dow(a.f)), k = iso(ini);
      if (k !== semAct) {
        semAct = k;
        const S = allActs().filter((x) => x.f >= ini && x.f < addD(ini, 7));
        html += `<div class="actSem"><b>${+ini === +lunes ? "Esta semana" : "Semana del " + ini.getDate() + " " + MESES[ini.getMonth()]}</b><span>${fmtMin(S.reduce((s, x) => s + x.min, 0))} · ${S.length} ${S.length === 1 ? "entreno" : "entrenos"}</span></div>`;
      }
      const datos = [fmtMin(a.min), a.km > 0.1 ? dec(a.km) + " km" : "", a.up > 0 ? "+" + Math.round(a.up) + " m" : "", a.fc ? a.fc + " ppm" : ""].filter(Boolean);
      html += `<div class="act" style="--c:${SPC[a.sp] || "#b7bcc4"}"><span class="ai">${a.dep === "senderismo" ? ICO("senderismo", { t: 22 }) : SPI[a.sp] || "•"}</span><span class="ac"><b>${esc(NOMBRE_GEN[String(a.nombre || "").trim().toUpperCase()] || a.nombre || (a.dep === "senderismo" ? "Senderismo" : SPORTN[a.sp]) || "Entreno")}</b><small>${DIASL[dow(a.f)]} ${a.f.getDate()} ${MESES[a.f.getMonth()]}${a.src ? " · " + esc(a.src) : ""}</small><span class="ad">${datos.map((x) => `<span>${esc(x)}</span>`).join("")}</span></span></div>`;
    });
    lista.innerHTML = html;
  }

  function pintaSeguridad() {
    const el = document.getElementById("segLista");
    if (!el) return;
    const sinSueno = window.SUPABASE && (!window.SIN_SALUD || window.SIN_SALUD.includes("sueño"));
    const filas = seguridad().filter((f) => !(sinSueno && /Sueño/.test(f[0])));
    const E = window.estadoCarga ? estadoCarga() : null;
    if (E && E.tope) filas.unshift(["Tope semanal", `${fmtMin(E.hecho)} hechos esta semana · tope ${fmtMin(E.tope)}`, "ok", "Como mucho un 10 % más que tus semanas recientes"]);
    const R = window.riesgoLesion ? riesgoLesion() : [];
    if (R.length) filas.unshift(["Riesgo de lesión", R.join(", "), R.length >= 2 ? "mal" : "aviso", "Aviso cuando se juntan dos señales"]);
    el.innerHTML = filas.map(([n, v, e, l]) => `<div class="segF ${e}"><div class="sf1"><b>${esc(n)}</b><span class="tag ${e === "ok" ? "ok" : "chg"}">${e === "ok" ? "Bien" : e === "aviso" ? "Aviso" : "Corregido"}</span></div><div class="sf2">${esc(v)}</div><div class="sf3">${esc(l)}</div></div>`).join("");
  }

  const bDesc = document.querySelector('#datSeg [data-k="sueno"]');
  if (bDesc) bDesc.textContent = "Sueño";
  const rdV = renderDatos;
  renderDatos = function () {
    rdV();
    try {
      if (datTab === "entrenos") pintaEntrenos();
      if (datTab === "seg") pintaSeguridad();
      const sem = document.getElementById("semanas");
      if (datTab === "volumen" && sem && sem.lastElementChild) sem.lastElementChild.classList.add("actual");
    } catch (e) { window.anotaFallo?.("visual-datos", e); }
  };
}

// ---------- Noa: el entrenador tiene nombre, se presenta y puede leerte sus mensajes en voz alta ----------
{
  const ctxN = contexto;
  contexto = () => `TU NOMBRE ES NOA (vale para entrenador o entrenadora). En el primer mensaje de una conversación nueva preséntate en una frase ("Soy Noa, tu entrenador…"); después no lo repitas en cada mensaje.
CÓMO HABLA NOA: como un entrenador con fundamento, cercano y directo. Explica cada decisión con su motivo en una frase y con sus datos reales ("Hoy suave porque ayer sumaste 2 h y llevas 3 días durmiendo poco"). Di si algo está demostrado por estudios o es experiencia de entrenadores. Si ves riesgo de lesión o de pasarse, frena con claridad aunque el atleta quiera más. Si no sabes algo o falta un dato, dilo y pregúntalo; nunca lo inventes.

${ctxN()}`;

  const cab = document.getElementById("chatCab");
  if (cab) cab.innerHTML = `<span class="av">N</span><span><b>Noa · tu entrenador</b><small>Conoce tus entrenos, tu sueño y tus carreras</small></span>`;

  // Leer en voz alta (gratis: usa la voz del propio móvil).
  const puedeHablar = "speechSynthesis" in window;
  const vozES = () => (speechSynthesis.getVoices() || []).find((v) => /^es(-ES)?/i.test(v.lang) && /es-ES/i.test(v.lang)) || (speechSynthesis.getVoices() || []).find((v) => /^es/i.test(v.lang));
  function leer(txt, btn) {
    if (!puedeHablar) return;
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); document.querySelectorAll(".hablar.on").forEach((b) => b.classList.remove("on")); return; }
    const u = new SpeechSynthesisUtterance(txt.replace(/[•*#]/g, "").replace(/\s+/g, " ").trim());
    u.lang = "es-ES"; const v = (window.vozNoa && window.vozNoa()) || vozES(); if (v) u.voice = v; u.rate = 1.02;
    btn?.classList.add("on");
    u.onend = u.onerror = () => btn?.classList.remove("on");
    speechSynthesis.speak(u);
  }
  if (puedeHablar) {
    const rcN = renderChat;
    renderChat = function () {
      rcN();
      try {
        document.querySelectorAll("#chatLog .msg.a").forEach((m) => {
          if (m.querySelector(".hablar")) return;
          const b = document.createElement("button");
          b.type = "button"; b.className = "hablar"; b.setAttribute("aria-label", "Escuchar"); b.innerHTML = ICO("altavoz", { t: 17, color: "currentColor" });
          m.appendChild(b);
        });
      } catch (e) { window.anotaFallo?.("visual-voz", e); }
    };
    document.getElementById("chatLog")?.addEventListener("click", (e) => {
      const b = e.target.closest(".hablar");
      if (!b) return;
      const m = b.closest(".msg"), c = m.cloneNode(true);
      c.querySelectorAll(".hablar, .chg").forEach((x) => x.remove());
      leer(c.textContent, b);
    });
  }
}

// ---------- Ajustes de Noa: exigencia, longitud de las respuestas y voz ----------
{
  P.noa = P.noa && typeof P.noa === "object" ? P.noa : {};
  const N = () => ({ tono: "equilibrado", largo: "normal", voz: "", auto: false, ...P.noa });
  const TONO = {
    suave: ["Cercano", "Anima mucho y propone con calma"],
    equilibrado: ["Equilibrado", "Directo y cercano a la vez"],
    exigente: ["Exigente", "Va al grano y te aprieta cuando toca (la seguridad no cambia)"],
  };
  const LARGO = { breve: ["Breve", "2-3 frases"], normal: ["Normal", "un párrafo o dos"], detallado: ["Detallado", "con todos los porqués"] };

  const ctxA = contexto;
  contexto = () => {
    const n = N();
    const t = { suave: "Tono cercano y motivador: anima, celebra lo hecho y propone con calma.", equilibrado: "Tono directo y cercano a la vez.", exigente: "Tono exigente: ve al grano, sin rodeos, y empuja cuando toca. Las reglas de seguridad no cambian por ser exigente." }[n.tono];
    const l = { breve: "Respuestas breves: 2-3 frases salvo que te pida más.", normal: "Respuestas de longitud normal: un párrafo o dos.", detallado: "Respuestas detalladas: explica los porqués con datos y fuentes, ordenado con listas cortas." }[n.largo];
    return `${ctxA()}\n\nAJUSTES QUE HA ELEGIDO EL ATLETA PARA NOA: ${t} ${l}`;
  };

  const cab = document.getElementById("chatCab");
  if (cab && !document.getElementById("noaAjustes")) cab.insertAdjacentHTML("beforeend", `<button type="button" id="noaAjustes" aria-label="Ajustes de Noa">${ICO("ajustes", { color: "currentColor" })}</button>`);

  const voces = () => ("speechSynthesis" in window ? speechSynthesis.getVoices().filter((v) => /^es/i.test(v.lang)) : []);
  window.vozNoa = () => { const n = N(); const V = voces(); return V.find((v) => v.name === n.voz) || V.find((v) => /es-ES/i.test(v.lang)) || V[0] || null; };

  function hoja() {
    document.getElementById("noaHoja")?.remove();
    const n = N(), V = voces();
    const grupo = (k, O) => Object.entries(O).map(([v, [t, d]]) => `<button type="button" class="opt" data-k="${k}" data-v="${v}" aria-pressed="${n[k] === v}"><span class="r"></span><span><b>${t}</b><br><span class="sm mut">${d}</span></span></button>`).join("");
    const d = document.createElement("div");
    d.id = "noaHoja";
    d.innerHTML = `<div class="nh-fondo"></div><div class="nh-caja" role="dialog" aria-label="Ajustes de Noa">
      <div class="nh-cab"><b>Ajustes de Noa</b><button type="button" class="nh-x" aria-label="Cerrar">✕</button></div>
      <div class="nh-cuerpo">
      <h3>Cómo te habla</h3>${grupo("tono", TONO)}
      <h3>Longitud de las respuestas</h3>${grupo("largo", LARGO)}
      <h3>Voz</h3>
      ${V.length ? `<select id="noaVoz">${V.map((v) => `<option value="${esc(v.name)}" ${window.vozNoa()?.name === v.name ? "selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("")}</select>
      <div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="ghost" id="noaProbar" style="flex:1">${ICO("altavoz", { t: 18, color: "currentColor" })} Probar voz</button></div>
      <label class="nh-sw"><input type="checkbox" id="noaAuto" ${n.auto ? "checked" : ""}> Leer en voz alta cada respuesta nueva</label>` : `<p class="sm mut">Este navegador no tiene voces en español.</p>`}
      </div></div>`;
    document.body.appendChild(d);
    if (window.bloqueAvisos) { d.querySelector(".nh-cuerpo").insertAdjacentHTML("afterbegin", `<h3>Avisos al móvil</h3><div id="avisosCaja"></div>`); window.bloqueAvisos(d.querySelector("#avisosCaja")); }
    if (window.bloqueAtajo) { const av = d.querySelector("#avisosCaja"); (av || d.querySelector(".nh-cuerpo h3"))?.insertAdjacentHTML(av ? "afterend" : "beforebegin", `<h3>Sueño al instante (iPhone)</h3><div id="atajoCaja"></div>`); window.bloqueAtajo(d.querySelector("#atajoCaja")); }
    const cerrar = () => d.remove();
    d.querySelector(".nh-fondo").onclick = cerrar;
    d.querySelector(".nh-x").onclick = cerrar;
    const guarda = () => { saveP(); window.subirFicha?.(); };
    d.querySelectorAll(".opt").forEach((b) => b.onclick = () => { P.noa = { ...N(), [b.dataset.k]: b.dataset.v }; guarda(); d.querySelectorAll(`.opt[data-k="${b.dataset.k}"]`).forEach((x) => x.setAttribute("aria-pressed", x === b)); });
    const sel = d.querySelector("#noaVoz");
    if (sel) sel.onchange = () => { P.noa = { ...N(), voz: sel.value }; guarda(); };
    const au = d.querySelector("#noaAuto");
    if (au) au.onchange = () => { P.noa = { ...N(), auto: au.checked }; guarda(); };
    const pr = d.querySelector("#noaProbar");
    if (pr) pr.onclick = () => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(`Hola${P.nombre ? ", " + P.nombre : ""}. Soy Noa, tu entrenador.`); u.lang = "es-ES"; const v = window.vozNoa(); if (v) u.voice = v; speechSynthesis.speak(u); };
  }
  document.getElementById("noaAjustes")?.addEventListener("click", hoja);
  if ("speechSynthesis" in window) speechSynthesis.onvoiceschanged = () => {};

  // Leer automáticamente la respuesta nueva de Noa si lo ha activado.
  let ultimo = null;
  const rcA = renderChat;
  renderChat = function () {
    rcA();
    try {
      const ms = document.querySelectorAll("#chatLog .msg.a"), m = ms[ms.length - 1];
      const txt = m ? m.textContent : null;
      if (ultimo !== null && txt && txt !== ultimo && N().auto && "speechSynthesis" in window && !busy) {
        const c = m.cloneNode(true); c.querySelectorAll(".hablar, .chg").forEach((x) => x.remove());
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(c.textContent.replace(/[•*#]/g, "").replace(/\s+/g, " ").trim()); u.lang = "es-ES"; const v = window.vozNoa(); if (v) u.voice = v;
        speechSynthesis.speak(u);
      }
      if (txt) ultimo = txt;
    } catch (_) {}
  };
}

// ---------- Parte de la mañana: tarjeta en Hoy y espera activa a que llegue la noche ----------
{
  const tarjeta = document.createElement("div");
  tarjeta.id = "parteManana";
  document.getElementById("proxCarrera")?.after(tarjeta) ?? document.getElementById("hoyHero")?.before(tarjeta);
  function pintaParte() {
    if (!tarjeta.isConnected) return;
    const E = store.get("chequeos", {}), k = iso(hoy);
    const SI = window.SALUD_INFO;
    if (window.sinPlan?.()) { tarjeta.innerHTML = ""; return; }
    if (E.manana === k) {
      const g = store.get("parteTxt", null);
      const m = g && g.k === k ? { content: g.t } : [...CHAT].reverse().find((x) => x.role === "assistant");
      const txt = m ? String(m.content).replace(/[*#]/g, "").replace(/\s+/g, " ").slice(0, 170) : "";
      tarjeta.innerHTML = txt ? `<a class="parte" href="#chat"><span class="pi">${ICOB("sol", { t: 24 })}</span><span><b>${g && g.k === k ? "Parte de la mañana de Noa" : "Último mensaje de Noa"}</b><small>${esc(txt)}…</small><em>Responder a Noa ›</em></span></a>` : "";
    } else if (SI && !SI.hoy && new Date().getHours() < 12) {
      tarjeta.innerHTML = `<div class="parte espera"><span class="pi">${ICOB("reloj", { t: 24 })}</span><span><b>Esperando los datos de esta noche</b><small>En cuanto lleguen de tu reloj, Noa te deja aquí el entreno de hoy adaptado a cómo has dormido.</small></span></div>`;
    } else tarjeta.innerHTML = "";
  }
  const rhP = renderHoy;
  renderHoy = function () { rhP(); try { pintaParte(); } catch (_) {} };

  // Con la app abierta por la mañana, se mira cada 15 minutos si ya ha llegado la noche.
  const SB = window.SUPABASE;
  if (SB && window.SALUD_INFO && !window.SALUD_INFO.hoy) {
    const mirar = async () => {
      if (document.hidden || new Date().getHours() >= 13) return;
      try {
        await SB.functions.invoke("sincronizar-intervals", { body: { dias: 3 } });
                const ay = new Date(Date.now() - 864e5), fa = ay.getFullYear() + "-" + String(ay.getMonth() + 1).padStart(2, "0") + "-" + String(ay.getDate()).padStart(2, "0");
        const { data: filas } = await SB.from("bienestar").select("fecha,sueno_s").gte("fecha", fa).order("fecha");
        const data = window.nocheDeHoy?.(filas || []);
        const escribiendo = document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
        if (data && !escribiendo) location.reload();
      } catch (_) {}
    };
    setInterval(mirar, 15 * 60e3);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - (window._ultMirada || 0) > 10 * 60e3) { window._ultMirada = Date.now(); mirar(); } });
  }
}

// Primer pintado con todas las mejoras ya cargadas.
try { renderAll(); } catch (_) {}

// ---------- Análisis profundo después de cada entreno ----------
{
  const r1 = (x, d = 1) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);
  const ritmo = (v) => { if (!v) return null; const s = 1000 / v, m = Math.floor(s / 60); return `${m}:${String(Math.round(s % 60)).padStart(2, "0")} /km`; };
  const hm = (s) => (s == null ? "?" : fmtMin(s / 60));
  window.analisisEntreno = function (a) {
    const d = a.det || {}, L = [];
    const TIPOS = { Hike: "Senderismo", Walk: "Caminata", TrailRun: "Trail", Run: "Carrera", Ride: "Bici", GravelRide: "Gravel", MountainBikeRide: "BTT", VirtualRide: "Rodillo", Swim: "Natación", OpenWaterSwim: "Aguas abiertas", WeightTraining: "Fuerza" };
    L.push(`Deporte: ${TIPOS[d.tipo] || SPORTN[a.sp] || a.sp}${a.nombre ? `, "${a.nombre}"` : ""}${d.inicio ? `, empezó ${String(d.inicio).slice(11, 16)}` : ""}${d.dispositivo ? `, reloj ${d.dispositivo}` : ""}.`);
    L.push(`Tiempo en movimiento ${hm(d.mov_s ?? a.min * 60)}${d.total_s ? ` (total ${hm(d.total_s)})` : ""}; distancia ${r1(a.km, 2)} km; desnivel +${a.up} m${d.bajada != null ? ` / −${Math.round(d.bajada)} m` : ""}${d.altMax != null ? `; altitud ${Math.round(d.altMin)}–${Math.round(d.altMax)} m` : ""}.`);
    if (d.vel) L.push(`Velocidad media ${r1(d.vel * 3.6)} km/h (${ritmo(d.vel)})${d.velMax ? `, máxima ${r1(d.velMax * 3.6)} km/h` : ""}${d.vVert ? `; velocidad vertical media ${Math.round(d.vVert * 3600)} m/h` : ""}.`);
    L.push(`Pulso medio ${a.fc ?? "?"} ppm, máximo ${d.fcMax ?? "?"} ppm${d.lthr ? `; su pulso de umbral (LTHR) es ${d.lthr}` : ""}.`);
    if (d.fcZonas && d.fcZonasS) {
      const lim = [0, ...d.fcZonas], tot = d.fcZonasS.reduce((x, y) => x + (y || 0), 0) || 1;
      L.push("Tiempo por zonas de pulso (de intervals.icu, sobre el tiempo total): " + d.fcZonasS.map((t, i) => `Z${i + 1} (${lim[i]}–${lim[i + 1] ?? "máx"} ppm) ${hm(t)} = ${Math.round((t / tot) * 100)} %`).join("; ") + ".");
    }
    if (d.cad) L.push(`Cadencia media ${Math.round(a.sp === "run" ? d.cad * 2 : d.cad)} ${a.sp === "bike" ? "rpm" : "pasos/min"}${d.zancada ? `, zancada media ${r1(d.zancada, 2)} m` : ""}.`);
    if (d.w) L.push(`Potencia media ${Math.round(d.w)} W, normalizada ${d.np ? Math.round(d.np) : "?"} W${d.ftp ? `, FTP ${d.ftp} W` : ""}${d.vi ? `, índice de variabilidad ${r1(d.vi, 2)}` : ""}.`);
    L.push(`Carga ${d.carga ?? Math.round(a.tss)} (TSS de intervals)${d.trimp ? `, TRIMP ${Math.round(d.trimp)}` : ""}${d.intensidad ? `, intensidad ${Math.round(d.intensidad)} %` : ""}${d.desacople != null ? `, desacoplamiento pulso/ritmo ${r1(d.desacople)} %` : ""}${d.ef ? `, factor de eficiencia ${r1(d.ef, 2)}` : ""}${d.kcal ? `, ${Math.round(d.kcal)} kcal` : ""}${d.temp != null ? `, temperatura media ${Math.round(d.temp)} °C` : ""}.`);
    // Lo planificado ese día.
    try {
      const i = Math.round((a.f - lunes) / 864e5), s = i >= 0 && i < 7 ? planSemana().out[i] : null;
      if (s) L.push(`Planificado para ese día: ${s.sp === "rest" ? "descanso" : `${s.n}, ${fmtMin(s.min)}, ${s.z || ""}`}${s.motivo ? ` (motivo: ${s.motivo})` : ""}.`);
    } catch (_) {}
    // Sesiones parecidas de los últimos 60 días.
    const par = allActs().filter((x) => x !== a && x.sp === a.sp && x.f >= addD(hoy, -60) && x.f < a.f && x.min > 0.5 * a.min && x.min < 2 * a.min).slice(-6);
    if (par.length) L.push(`Sesiones parecidas recientes: ` + par.map((x) => `${x.f.getDate()}/${x.f.getMonth() + 1} ${fmtMin(x.min)}, ${r1(x.km)} km, +${x.up} m, FC ${x.fc ?? "?"}${x.det?.vel ? `, ${ritmo(x.det.vel)}` : ""}${x.det?.desacople != null ? `, desacople ${r1(x.det.desacople)} %` : ""}`).join(" | ") + ".");
    // Contexto del día.
    try {
      const c = carga(), Lc = c.ctl.length - 1, R = window.recuperacionReal?.(), N = window.NOCHES?.at(-1);
      L.push(`Forma ${Math.round(c.ctl[Lc])}, fatiga ${Math.round(c.atl[Lc])}, frescura ${Math.round(c.tsb[Lc])} (ya incluye este entreno).${R ? ` Recuperación de esta mañana ${R.total} %.` : ""}${N ? ` Última noche registrada (${N.fecha}): ${fmtMin(N.sueno * 60)} de sueño${N.vfc ? `, VFC ${N.vfc}` : ""}${N.fcr ? `, pulso en reposo ${N.fcr}` : ""}.` : ""}`);
    } catch (_) {}
    return `ANÁLISIS DESPUÉS DEL ENTRENO (datos reales de su reloj vía intervals.icu):
${L.join("\n")}

Escribe tú primero un ANÁLISIS DE ENTRENADOR PROFESIONAL, profundo y con números (para este mensaje ignora el límite de 110 palabras y el ajuste de respuestas breves: hasta unas 350 palabras, y aquí sí puedes usar negritas y listas). Usa títulos cortos en negrita y listas cortas, en este orden:
1. Resumen en una frase: qué ha sido y qué estímulo ha tenido.
2. Ejecución frente a lo planificado: qué coincide y qué no, y si el cambio tiene sentido.
3. Intensidad: reparto por zonas con sus rangos de pulso y qué significa (aeróbico, umbral…).
4. Eficiencia y técnica: pulso frente a ritmo o potencia, desacoplamiento, cadencia y zancada, velocidad de ascenso; compáralo con sus sesiones parecidas y di si mejora o empeora.
5. Carga: cuánto suma y cómo deja su forma, fatiga y frescura; encaje en la semana y en su próxima carrera.
6. Recuperación: qué comer en la próxima hora con gramos según su peso, hidratación, sueño, y qué toca mañana (si propones un cambio, dilo con el motivo).
Termina con 2 preguntas concretas: esfuerzo percibido de 1 a 10 y sensaciones o molestias. Usa solo los datos de arriba; si falta uno, dilo en vez de inventarlo.`;
  };
}

// Una vez: rehacer el análisis del último entreno con el formato nuevo, más profundo.
{
  const E = store.get("chequeos", {});
  if (!E.postV2 && P.entrevista === "hecha") {
    E.postV2 = 1; delete E.post; store.set("chequeos", E);
    setTimeout(() => { const F = store.get("chequeos", {}); if (F.manana === iso(hoy) && typeof chequeoEntrenador === "function") chequeoEntrenador(); }, 6000);
  }
}
if (window._app) window._app.acts = () => allActs();

// ---------- Actividades reales: reconocer qué hiciste de verdad y ponerlo al lado de lo previsto ----------
{
  const TIPO = {
    Run: ["Carrera", "carrera", "run"], VirtualRun: ["Carrera en cinta", "carrera", "run"], TrailRun: ["Trail", "carrera", "run"],
    Hike: ["Senderismo", "senderismo", "hike"], Walk: ["Caminata", "senderismo", "hike"],
    Ride: ["Bici de carretera", "bici", "bike"], GravelRide: ["Gravel", "bici", "bike"], MountainBikeRide: ["BTT", "bici", "bike"], VirtualRide: ["Rodillo", "bici", "bike"], EBikeRide: ["Bici eléctrica", "bici", "bike"],
    Swim: ["Natación en piscina", "natacion", "swim"], OpenWaterSwim: ["Aguas abiertas", "natacion", "swim"],
    WeightTraining: ["Fuerza", "fuerza", "str"], Workout: ["Entreno", "fuerza", "str"], Yoga: ["Yoga / movilidad", "fuerza", "str"],
    NordicSki: ["Esquí de fondo", "carrera", "otro"], BackcountrySki: ["Esquí de montaña", "senderismo", "otro"], Rowing: ["Remo", "combinado", "otro"],
  };
  window.tipoAct = (a) => {
    const t = TIPO[a.det?.tipo];
    if (t) return { n: t[0], ic: t[1], g: t[2] };
    if (a.dep === "senderismo") return { n: "Senderismo", ic: "senderismo", g: "hike" };
    if (a.dep === "trail") return { n: "Trail", ic: "carrera", g: "run" };
    return { n: SPORTN[a.sp] || "Actividad", ic: window.ICO_SP[a.sp] || "forma", g: a.sp };
  };
  window.datosAct = (a) => [fmtMin(a.min), a.km > 0.1 ? dec(a.km) + " km" : "", a.up > 20 ? "+" + Math.round(a.up) + " m" : ""].filter(Boolean).join(" · ");
  window.realesDia = (d) => (typeof allActs === "function" ? allActs() : []).filter((x) => +x.f === +d);

  // Compara lo previsto con lo hecho: mismo deporte y duración parecida = hecho; si no, dice qué cambió.
  const compara = (s, del) => {
    if (!del.length) return null;
    const plan = s.sp === "brick" ? ["run", "bike"] : [s.sp];
    const mismos = del.filter((a) => plan.includes(window.tipoAct(a).g));
    if (!mismos.length) return { tag: `<span class="tag chg">Cambiado</span>`, txt: `Hiciste ${del.map((a) => window.tipoAct(a).n.toLowerCase()).join(" y ")} en lugar de lo previsto` };
    const min = mismos.reduce((t, a) => t + a.min, 0), obj = (s.min || 0) + (s.dos?.min || 0);
    if (obj && min < obj * 0.7) return { tag: `<span class="tag">Más corto</span>`, txt: `${fmtMin(min)} de ${fmtMin(obj)} previstos` };
    if (obj && min > obj * 1.3) return { tag: `<span class="tag">Más largo</span>`, txt: `${fmtMin(min)} frente a ${fmtMin(obj)} previstos` };
    return { tag: `<span class="tag ok">Hecho</span>`, txt: "Como estaba previsto" };
  };
  window.comparaDia = compara;
  hechoDia = function (i, s) {
    const d = addD(lunes, i);
    if (d > hoy || (s.sp === "rest" && !window.realesDia(d).length) || s.previo) return "";
    const del = window.realesDia(d);
    if (s.sp === "rest") return del.length ? `<span class="tag chg">Activo en descanso</span>` : "";
    const c = compara(s, del);
    return c ? c.tag : "";
  };

  // Hoy: "Entrenamientos completados" con lo previsto al lado.
  const caja = document.createElement("div");
  caja.id = "hechosHoy";
  function pintaHechos() {
    const ancla = document.getElementById("hoyHero");
    if (!ancla) return;
    if (!caja.isConnected) ancla.after(caja);
    const del = window.realesDia(hoy);
    if (!del.length) { caja.innerHTML = ""; return; }
    let s = null;
    try { s = planSemana().out[dow(hoy)]; } catch (_) {}
    const c = s && s.sp !== "rest" ? compara(s, del) : null;
    caja.innerHTML = `<h2 class="hh-t">Entrenamientos completados</h2>
      ${del.map((a) => { const t = window.tipoAct(a); return `<div class="hh-act">${ICOB(t.ic)}<span><b>${esc(t.n)}</b><small>${esc(window.datosAct(a))}${a.fc ? " · " + a.fc + " ppm" : ""}${a.det?.inicio ? " · " + String(a.det.inicio).slice(11, 16) : ""}</small></span></div>`; }).join("")}
      ${s && s.sp !== "rest" && !s.previo ? `<div class="hh-cmp"><div><small>Previsto</small><b>${esc(s.n)}</b><span>${esc(fmtMin(s.min))}</span></div><div><small>Hecho</small><b>${esc(del.map((a) => window.tipoAct(a).n).join(" + "))}</b><span>${esc(fmtMin(del.reduce((t, a) => t + a.min, 0)))}</span></div></div>${c ? `<p class="hh-n">${c.tag} ${esc(c.txt)}. Noa lo tiene en cuenta para ajustar lo que viene.</p>` : ""}` : s && s.sp === "rest" ? `<p class="hh-n"><span class="tag chg">Activo en descanso</span> Hoy tocaba descanso. Noa lo tiene en cuenta para ajustar lo que viene.</p>` : ""}`;
  }
  const rhH = renderHoy;
  renderHoy = function () { rhH(); try { pintaHechos(); } catch (e) { window.anotaFallo?.("hechos-hoy", e); } };

  // Noa sabe qué hiciste de verdad hoy y si cambia respecto a lo previsto.
  const ctxH = contexto;
  contexto = function () {
    let extra = "";
    try {
      const del = window.realesDia(hoy);
      if (del.length) {
        const s = planSemana().out[dow(hoy)], c = s ? compara(s, del) : null;
        extra = `\n\nACTIVIDAD REAL DE HOY (reconocida por el tipo que manda el reloj): ${del.map((a) => `${window.tipoAct(a).n} ${window.datosAct(a)}`).join("; ")}. Previsto: ${s ? s.n + " " + fmtMin(s.min) : "nada"}. ${c ? c.txt.replace(/<[^>]+>/g, "") + "." : ""} Si no coincide con lo previsto, reajusta los próximos días teniendo en cuenta lo que hizo de verdad (carga, impacto y fatiga), no lo que tocaba.`;
      }
    } catch (_) {}
    return ctxH() + extra;
  };
  renderAll?.();
}
