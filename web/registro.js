// Registro inicial: lo primero que hace un atleta nuevo, antes de hablar con el entrenador.
// Así el entrenador ya parte de unos datos y la entrevista profundiza en vez de preguntar lo básico.
// Se carga antes que entrevista.js, dentro del bloque principal de la app.
(function () {
  const caja = document.getElementById("alta");
  if (!caja) return;
  const pendiente = () => P.registro !== "hecho" && P.entrevista !== "hecha";
  window.registroPendiente = pendiente;

  const MOD = { carretera: "Carretera", gravel: "Gravel", mtb: "Montaña (MTB)" };
  const TITULOS = ["Sobre ti", "Tu deporte", "Tu semana", "Tus carreras", "Tus datos del reloj"];
  let R = null; // estado del registro

  const chip = (grupo, k, txt, on) => `<button type="button" class="chip" data-g="${grupo}" data-k="${esc(String(k))}" aria-pressed="${!!on}">${esc(txt)}</button>`;
  const campo = (id, label, attrs = "", val = "") => `<div><label class="f" for="${id}">${label}</label><input id="${id}" ${attrs} value="${esc(String(val ?? ""))}"></div>`;

  function abrir() {
    R = { k: 0, Q: JSON.parse(JSON.stringify(P)), nueva: null };
    R.Q.carreras = R.Q.carreras || [];
    R.Q.nombre = R.Q.nombre || "";
    caja.classList.remove("hide");
    document.body.style.overflow = "hidden";
    pinta();
  }
  function cerrar() {
    caja.classList.add("hide");
    document.body.style.overflow = "";
    R = null;
  }

  function formCarrera() {
    const c = R.nueva;
    const tri = c.dep === "tri", bici = c.dep === "bici";
    return `<div class="card" style="margin-top:12px">
      ${campo("rcNom", "Nombre de la carrera", 'placeholder="Ej.: Ultra Sierra Nevada"', c.nombre)}
      <label class="f">Tipo</label><div class="chips">${Object.entries(DEP).map(([k, v]) => chip("rcDep", k, v.n, c.dep === k)).join("")}</div>
      ${bici ? `<label class="f">Modalidad</label><div class="chips">${Object.entries(MOD).map(([k, v]) => chip("rcMod", k, v, (c.mod || "carretera") === k)).join("")}</div>` : ""}
      ${tri
        ? `<div class="g2">${campo("rcNado", "Natación (m)", 'type="number" inputmode="numeric"', c.nado)}<div></div>${campo("rcBkm", "Bici (km)", 'type="number" inputmode="decimal" step="0.1"', c.bkm)}${campo("rcBdp", "Bici desnivel (m)", 'type="number" inputmode="numeric"', c.bdp)}${campo("rcRkm", "Carrera (km)", 'type="number" inputmode="decimal" step="0.1"', c.rkm)}${campo("rcRdp", "Carrera desnivel (m)", 'type="number" inputmode="numeric"', c.rdp)}</div>`
        : `<div class="g2">${campo("rcKm", "Kilómetros", 'type="number" inputmode="decimal" step="0.1"', c.km)}${campo("rcDp", "Desnivel positivo (m)", 'type="number" inputmode="numeric"', c.dp)}</div>`}
      <div class="g2">${campo("rcFecha", "Fecha", 'type="date"', c.fecha)}<div><label class="f" for="rcPrio">Importancia</label><select id="rcPrio">${[["A", "A · Principal"], ["B", "B · Importante"], ["C", "C · Preparación"]].map(([v, t]) => `<option value="${v}" ${c.prio === v ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
      <div style="display:flex;gap:10px;margin-top:14px"><button type="button" class="ghost" id="rcCancel">Cancelar</button><button type="button" class="acc" id="rcOk" style="flex:1">Guardar carrera</button></div>
    </div>`;
  }
  function leerCarreraForm() {
    const c = R.nueva, v = (id) => document.getElementById(id)?.value;
    c.nombre = v("rcNom") ?? c.nombre; c.fecha = v("rcFecha") ?? c.fecha; c.prio = v("rcPrio") ?? c.prio;
    if (c.dep === "tri") { c.nado = v("rcNado"); c.bkm = v("rcBkm"); c.bdp = v("rcBdp"); c.rkm = v("rcRkm"); c.rdp = v("rcRdp"); }
    else { c.km = v("rcKm"); c.dp = v("rcDp"); }
  }
  function guardarCarrera() {
    leerCarreraForm();
    const c = R.nueva;
    if (!String(c.nombre).trim() || !c.fecha) return "Pon al menos el nombre y la fecha.";
    const r = { id: Date.now(), nombre: String(c.nombre).trim(), fecha: c.fecha, dep: c.dep, prio: c.prio, meta: "", res: "" };
    if (c.dep === "tri") {
      r.tri = { nado: +c.nado || 0, bici: +c.bkm || 0, bdp: +c.bdp || 0, carrera: +c.rkm || 0, cdp: +c.rdp || 0 };
      if (!r.tri.bici) return "Pon al menos los km de bici y de carrera.";
      r.dist = catTri(r.tri);
    } else {
      r.km = +c.km || null; r.dplus = +c.dp || 0;
      if (!r.km) return "Pon los kilómetros exactos de la prueba.";
      if (c.dep === "bici") r.mod = c.mod || "carretera";
      r.dist = categoria(c.dep, r.km, r.dplus) || Object.keys(DEP[c.dep].d)[0];
    }
    R.Q.carreras.push(r);
    R.Q.tipo = "carrera";
    R.nueva = null;
    return "";
  }

  function fuentes() {
    const D = window.DATOS_REALES, n = D?.acts?.length || 0;
    const noches = (window.SIN_SALUD && window.SIN_SALUD.length) ? 0 : 1;
    if (!n && !noches) return `<div class="alert"><p class="sm"><b>Aún no llegan datos de tu reloj.</b> Conecta tu reloj a intervals.icu (Suunto, Garmin, Coros, Polar…) y activa la importación de entrenos y de sueño. Puedes seguir y hablar con el entrenador; cuando lleguen los datos, los usará.</p></div>`;
    const ult = D.acts.slice(-1)[0];
    return `<div class="lista">
      <div class="fila"><span class="ic">🏃</span><span><b>${n} entrenos</b><br><span class="sm mut">${ult ? "el último el " + ult.f : ""} · vía intervals.icu</span></span><span></span><span class="ten bien">✓</span></div>
      <div class="fila"><span class="ic">🌙</span><span><b>Sueño, VFC y pulso en reposo</b><br><span class="sm mut">${noches ? "llegan cada noche" : "todavía no hay 7 noches"}</span></span><span></span><span class="ten ${noches ? "bien" : "mal"}">${noches ? "✓" : "–"}</span></div>
    </div><p class="sm mut" style="margin-top:12px">Con esto y lo que acabas de contarme, tu entrenador ya sabe de dónde partes. Ahora te hará una entrevista para conocerte a fondo y después construirá tu plan.</p>`;
  }

  function pinta() {
    const Q = R.Q, k = R.k;
    let b = "";
    if (k === 0) b = `
      ${campo("rN", "Nombre", 'autocomplete="given-name"', Q.nombre)}
      <div class="g2"><div><label class="f" for="rS">Sexo</label><select id="rS"><option value="h" ${Q.sexo !== "m" ? "selected" : ""}>Hombre</option><option value="m" ${Q.sexo === "m" ? "selected" : ""}>Mujer</option></select></div>${campo("rNac", "Fecha de nacimiento", 'type="date"', Q.registro ? Q.nac : "")}</div>
      <div class="g2">${campo("rAlt", "Altura (cm)", 'type="number" inputmode="numeric"', Q.registro ? Q.altura : "")}${campo("rPeso", "Peso (kg)", 'type="number" inputmode="decimal" step="0.1"', Q.registro ? Q.peso : "")}</div>
      <label class="f" for="rAnos">Años entrenando</label><select id="rAnos">${[["0", "Menos de 1"], ["2", "1 a 3"], ["4", "3 a 5"], ["6", "Más de 5"]].map(([v, t]) => `<option value="${v}" ${String(Q.anos) === v ? "selected" : ""}>${t}</option>`).join("")}</select>
      <label class="f">Lesiones que tienes ahora o se te repiten</label><div class="chips">${LESIONES.map((l) => chip("les", l, l, Q.lesiones.includes(l))).join("")}</div>`;
    if (k === 1) b = `
      <label class="f">Tu deporte principal</label><div class="chips">${Object.entries(DEP).map(([kk, v]) => chip("dep", kk, v.n, Q.dep === kk)).join("")}</div>
      ${Q.dep === "bici" ? `<label class="f">Especialidad de ciclismo</label><div class="chips">${Object.entries(MOD).map(([kk, v]) => chip("modB", kk, v, (Q.modBici || "carretera") === kk)).join("")}</div>` : ""}
      <label class="f">¿Qué buscas?</label>${TIPOS.map(([t, n, d]) => `<button type="button" class="opt" data-tipo="${t}" aria-pressed="${Q.tipo === t}"><span class="r"></span><span><b>${n}</b><br><span class="sm mut">${d}</span></span></button>`).join("")}`;
    if (k === 2) b = `
      <label class="f">Días que puedes entrenar</label><div class="chips">${DIAS.map((d, i) => chip("dia", i, d, Q.diasSel.includes(i))).join("")}</div>
      <div class="g2">${campo("rH", "Horas por semana", 'type="number" inputmode="decimal" step="0.5"', Q.horas)}<div><label class="f" for="rL">Día de la sesión larga</label><select id="rL">${Q.diasSel.slice().sort((a, c) => a - c).map((i) => `<option value="${i}" ${+Q.largo === i ? "selected" : ""}>${DIASL[i]}</option>`).join("")}</select></div></div>
      <label class="f">Tienes a mano</label><div class="chips">${ACCESO.map(([kk, n]) => chip("acc", kk, n, Q.acceso.includes(kk))).join("")}</div>`;
    if (k === 3) b = `
      <p class="mut" style="margin-bottom:10px">Pon las carreras que ya tengas con sus km y desnivel exactos. El entrenador las buscará en internet para comprobar los datos oficiales. Si aún no lo tienes claro, puedes añadirlas después.</p>
      ${Q.carreras.length ? `<div class="lista">${Q.carreras.map((c, i) => `<div class="fila"><span class="ic">🏁</span><span><b>${esc(c.nombre)}</b><br><span class="sm mut">${esc(DEP[c.dep].n)} · ${esc(distTxt(c))} · ${esc(c.fecha)} · ${c.prio}</span></span><span></span><button type="button" class="link" data-quitar="${i}" aria-label="Quitar">✕</button></div>`).join("")}</div>` : ""}
      ${R.nueva ? formCarrera() : `<button type="button" class="ghost" id="rcNueva" style="width:100%;margin-top:12px">+ Añadir una carrera</button>`}`;
    if (k === 4) b = fuentes();
    const ult = k === 4;
    caja.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><span class="sm mut">Paso ${k + 1} de 5</span>${k === 3 && !Q.carreras.length ? '<button class="link" id="rDespues">Las añadiré después</button>' : ""}</div>
      <div class="bar" style="margin:10px 0 22px"><i style="width:${(k + 1) * 20}%;background:var(--acc)"></i></div>
      ${k === 0 ? '<p class="over" style="margin-bottom:4px">Bienvenido</p>' : ""}<h1 style="font-size:32px;margin-bottom:16px">${TITULOS[k]}</h1>
      <div style="flex:1">${b}</div><p class="sm" style="color:var(--bad)" id="rMsg"></p>
      <div style="display:flex;gap:10px;margin-top:20px">${k > 0 ? '<button class="ghost" id="rBack">Atrás</button>' : ""}<button class="acc" id="rNext" style="flex:1">${ult ? "Empezar con mi entrenador" : "Siguiente"}</button></div>`;
  }

  function leer() {
    const Q = R.Q, v = (id) => document.getElementById(id)?.value, msg = (t) => { document.getElementById("rMsg").textContent = t; return false; };
    if (R.k === 0) {
      const n = (v("rN") || "").trim(), nac = v("rNac"), alt = +v("rAlt"), peso = +v("rPeso");
      if (!n) return msg("Dime cómo te llamas.");
      if (!nac) return msg("Pon tu fecha de nacimiento.");
      if (!(alt > 120 && alt < 230)) return msg("Pon tu altura en centímetros.");
      if (!(peso > 30 && peso < 200)) return msg("Pon tu peso en kilos.");
      Object.assign(Q, { nombre: n, sexo: v("rS"), nac, altura: alt, peso, anos: v("rAnos") });
    }
    if (R.k === 2) {
      if (Q.diasSel.length < 2) return msg("Elige al menos 2 días.");
      Q.horas = +v("rH") || Q.horas;
      Q.largo = +v("rL");
    }
    if (R.k === 3 && R.nueva) { const e = guardarCarrera(); if (e) return msg(e); }
    return true;
  }

  function terminar() {
    R.Q.registro = "hecho";
    if (R.Q.tipo === "carrera" && !R.Q.carreras.length) R.Q.tipo = "forma";
    Object.keys(R.Q).forEach((k) => { P[k] = R.Q[k]; });
    saveP();
    cerrar();
    try { renderAll(); } catch (_) {}
    // La entrevista empieza de nuevo, ya con los datos del registro.
    CHAT = [];
    store.set("chat", CHAT);
    location.hash = "chat";
    window.empezarEntrevista?.();
  }

  caja.addEventListener("click", (e) => {
    if (!R || !caja.dataset.reg) return;
    const t = e.target, Q = R.Q;
    const c = t.closest(".chip[data-g]");
    if (c) {
      const g = c.dataset.g, k = c.dataset.k;
      if (g === "les") Q.lesiones = toggle(Q.lesiones, k);
      if (g === "acc") Q.acceso = toggle(Q.acceso, k);
      if (g === "dia") { Q.horas = +document.getElementById("rH")?.value || Q.horas; const n = toggle(Q.diasSel, +k); Q.diasSel = n; if (!n.includes(+Q.largo) && n.length) Q.largo = Math.max(...n); }
      if (g === "dep") { Q.dep = k; Q.dist = Object.keys(DEP[k].d)[1] || Object.keys(DEP[k].d)[0]; }
      if (g === "modB") Q.modBici = k;
      if (g === "rcDep") { leerCarreraForm(); R.nueva.dep = k; }
      if (g === "rcMod") { leerCarreraForm(); R.nueva.mod = k; }
      if (R.k === 0) { const keep = { n: document.getElementById("rN")?.value, nac: document.getElementById("rNac")?.value, alt: document.getElementById("rAlt")?.value, peso: document.getElementById("rPeso")?.value }; pinta(); document.getElementById("rN").value = keep.n; document.getElementById("rNac").value = keep.nac; document.getElementById("rAlt").value = keep.alt; document.getElementById("rPeso").value = keep.peso; return; }
      pinta();
      return;
    }
    const o = t.closest("[data-tipo]");
    if (o) { Q.tipo = o.dataset.tipo; pinta(); return; }
    const q = t.closest("[data-quitar]");
    if (q) { Q.carreras.splice(+q.dataset.quitar, 1); pinta(); return; }
    if (t.id === "rcNueva") { R.nueva = { nombre: "", dep: Q.dep, mod: Q.modBici, fecha: iso(addD(hoy, 90)), prio: Q.carreras.some((x) => x.prio === "A") ? "B" : "A" }; pinta(); return; }
    if (t.id === "rcCancel") { R.nueva = null; pinta(); return; }
    if (t.id === "rcOk") { const er = guardarCarrera(); if (er) { document.getElementById("rMsg").textContent = er; return; } pinta(); return; }
    if (t.id === "rDespues") { R.nueva = null; R.k = 4; pinta(); return; }
    if (t.id === "rBack") { R.k--; pinta(); return; }
    if (t.id === "rNext") { if (!leer()) return; if (R.k === 4) return terminar(); R.k++; pinta(); }
  }, true);

  window.abrirRegistro = () => { caja.dataset.reg = "1"; abrir(); };
  // El asistente antiguo de "alta" era una simulación: en la app real se usa este registro.
  const btnAlta = document.getElementById("btnAlta");
  if (btnAlta) btnAlta.style.display = "none";
  document.addEventListener("click", (e) => {
    if (pendiente() && e.target.closest("#avisoEntrevista")) { e.preventDefault(); window.abrirRegistro(); }
  }, true);
  if (pendiente()) window.abrirRegistro();
})();
