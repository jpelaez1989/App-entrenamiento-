// Repaso semanal de Noa: "Tu semana", "La próxima semana" y sugerencias que se responden con un toque.
// Se prepara el domingo desde las 17:00 (y el lunes, si no se abrió el domingo). Se puede pedir a mano en Plan.
// Las respuestas llegan a Noa por el chat y Noa ajusta el plan con sus herramientas.
{
  const CLAVE = "repaso";
  const semanaRepaso = () => {
    // Domingo desde las 17:00: la semana que termina. Lunes y martes: la semana pasada. Resto: la semana en curso (a mano).
    const ahora = new Date(), d = dow(hoy);
    if (d === 6 && ahora.getHours() >= 17) return { lunes: lunes, auto: true };
    if (d <= 1) return { lunes: addD(lunes, -7), auto: true };
    return { lunes: lunes, auto: false };
  };
  const md = (t) => esc(String(t || "")).replace(/\*\*(.+?)\*\*/g, "<mark>$1</mark>").replace(/\n+/g, "</p><p>");

  function resumenSemana(l0) {
    const L = [];
    const l1 = addD(l0, 7);
    const acts = allActs().filter((a) => a.f >= l0 && a.f < l1);
    let plan = null;
    try { if (+l0 === +lunes) plan = planSemana().out; } catch (_) {}
    for (let i = 0; i < 7; i++) {
      const d = addD(l0, i);
      if (d > hoy) break;
      const del = acts.filter((a) => +a.f === +d);
      const s = plan?.[i];
      L.push(`${DIAS[i]} ${d.getDate()}: previsto ${s ? (s.sp === "rest" ? "descanso" : `${s.n} ${fmtMin(s.min)}`) : "?"}; hecho ${del.length ? del.map((a) => `${window.tipoAct ? window.tipoAct(a).n : SPORTN[a.sp]} ${window.datosAct ? window.datosAct(a) : fmtMin(a.min)}${a.fc ? `, FC ${a.fc}` : ""}`).join(" + ") : "nada"}`);
    }
    const min = acts.reduce((t, a) => t + a.min, 0), km = acts.reduce((t, a) => t + (a.km || 0), 0), tss = acts.reduce((t, a) => t + (a.tss || 0), 0);
    L.push(`Total hecho: ${fmtMin(min)}, ${dec(km)} km, ${Math.round(tss)} TSS en ${acts.length} actividades.`);
    const N = (window.NOCHES || []).filter((n) => { const f = parseIso(n.fecha); return f > l0 && f <= l1; });
    if (N.length) L.push(`Sueño: ${dec(N.reduce((t, n) => t + n.sueno, 0) / N.length)} h de media en ${N.length} noches; noches de menos de 6,5 h: ${N.filter((n) => n.sueno < 6.5).length}.${N.some((n) => n.vfc) ? ` VFC media ${Math.round(N.filter((n) => n.vfc).reduce((t, n) => t + n.vfc, 0) / N.filter((n) => n.vfc).length)}.` : ""}`);
    const V = (window.VALORACIONES || []).filter((v) => { const f = parseIso(v.fecha); return f >= l0 && f < l1; });
    if (V.length) L.push(`Valoraciones después de entrenar: ${V.map((v) => `${v.fecha} esfuerzo ${v.rpe}/10, ${v.sensaciones}${v.molestia && v.molestia !== "ninguna" ? `, molestia ${v.molestia}` : ""}${v.nota ? ` ("${v.nota}")` : ""}`).join("; ")}.`);
    return L.join("\n");
  }


  // Números exactos de la semana (calculados aquí, no por la IA).
  function metricas(l0) {
    const l1 = addD(l0, 7), A = allActs();
    const sem = (a0) => A.filter((a) => a.f >= a0 && a.f < addD(a0, 7));
    const acts = sem(l0), prev = sem(addD(l0, -7));
    const suma = (L, k) => L.reduce((t, a) => t + (a[k] || 0), 0);
    const M = { min: suma(acts, "min"), km: suma(acts, "km"), up: suma(acts, "up"), tss: suma(acts, "tss"), n: acts.length, minPrev: suma(prev, "min"), tssPrev: suma(prev, "tss") };
    // Lo previsto (solo si es la semana del plan actual).
    try {
      if (+l0 === +lunes) {
        const out = planSemana().out;
        const pas = out.map((x, i) => ({ x, d: addD(l0, i) })).filter(({ x, d }) => x.sp !== "rest" && !x.previo && d <= hoy);
        M.planMin = out.filter((x) => x.sp !== "rest").reduce((t, x) => t + (x.min || 0) + (x.dos?.min || 0), 0);
        M.planN = pas.length;
        M.hechas = pas.filter(({ d }) => A.some((a) => +a.f === +d)).length;
      }
    } catch (_) {}
    // Reparto por deporte y por intensidad.
    M.dep = {};
    acts.forEach((a) => { const n = window.tipoAct ? window.tipoAct(a).n : SPORTN[a.sp]; M.dep[n] = (M.dep[n] || 0) + a.min; });
    const z = [0, 0, 0, 0, 0];
    acts.forEach((a) => (a.z || []).forEach((p, i) => (z[i] += p * a.min)));
    const zt = z.reduce((t, x) => t + x, 0);
    if (zt > 0) M.zonas = { suave: Math.round(((z[0] + z[1]) / zt) * 100), medio: Math.round((z[2] / zt) * 100), duro: Math.round(((z[3] + z[4]) / zt) * 100) };
    // Forma, fatiga y frescura al principio y al final de la semana.
    try {
      const c = carga(), idx = (d) => 90 - Math.round((hoy - d) / 864e5);
      const i0 = Math.max(0, idx(addD(l0, -1))), i1 = Math.min(90, idx(addD(l1, -1) > hoy ? hoy : addD(l1, -1)));
      M.forma = [Math.round(c.ctl[i0]), Math.round(c.ctl[i1])];
      M.fatiga = [Math.round(c.atl[i0]), Math.round(c.atl[i1])];
      M.frescura = [Math.round(c.tsb[i0]), Math.round(c.tsb[i1])];
    } catch (_) {}
    // Sueño y corazón de la semana frente a las 4 anteriores.
    const NO = window.NOCHES || [], en = (a, b) => NO.filter((n) => { const f = parseIso(n.fecha); return f > a && f <= b; });
    const med = (L, k) => { const v = L.map((n) => n[k]).filter((x) => x != null && x > 0); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
    const ns = en(l0, l1), nb = en(addD(l0, -28), l0);
    M.sueno = med(ns, "sueno"); M.suenoBase = med(nb, "sueno"); M.nochesCortas = ns.filter((n) => n.sueno < 6.5).length; M.noches = ns.length;
    M.vfc = med(ns, "vfc"); M.vfcBase = med(nb, "vfc"); M.fcr = med(ns, "fcr"); M.fcrBase = med(nb, "fcr");
    // Sensaciones.
    const V = (window.VALORACIONES || []).filter((v) => { const f = parseIso(v.fecha); return f >= l0 && f < l1; });
    if (V.length) { M.rpe = V.reduce((t, v) => t + v.rpe, 0) / V.length; M.molestias = [...new Set(V.map((v) => v.molestia).filter((m) => m && m !== "ninguna"))]; }
    // Hoy y la carrera.
    try { const R = window.recuperacionReal?.(); if (R) M.recup = R.total; } catch (_) {}
    try { const a = activa(); if (a) { M.carrera = a.nombre; M.semanas = semanasHasta(); M.fase = planSemana().fn; } } catch (_) {}
    return M;
  }
  const pct = (a, b) => (a != null && b ? Math.round(((a - b) / b) * 100) : null);
  const flecha = (d, bueno = 1) => (d == null || d === 0 ? "" : `<em class="${d * bueno > 0 ? "up" : "dn"}">${d > 0 ? "▲" : "▼"} ${Math.abs(d)}${typeof d === "number" && Math.abs(d) < 1000 ? "" : ""}</em>`);
  function textoMetricas(M) {
    const L = [`NÚMEROS EXACTOS DE LA SEMANA: ${fmtMin(M.min)}, ${dec(M.km)} km, +${Math.round(M.up)} m, ${Math.round(M.tss)} TSS en ${M.n} actividades (semana anterior: ${fmtMin(M.minPrev)}, ${Math.round(M.tssPrev)} TSS).`];
    if (M.planN != null) L.push(`Cumplimiento: ${M.hechas} de ${M.planN} sesiones previstas hasta hoy; previsto en toda la semana ${fmtMin(M.planMin)}.`);
    if (M.zonas) L.push(`Intensidad: ${M.zonas.suave} % suave (Z1-Z2), ${M.zonas.medio} % medio (Z3), ${M.zonas.duro} % duro (Z4-Z5).`);
    if (M.forma) L.push(`Forma ${M.forma[0]} → ${M.forma[1]}, fatiga ${M.fatiga[0]} → ${M.fatiga[1]}, frescura ${M.frescura[0]} → ${M.frescura[1]}.`);
    if (M.sueno) L.push(`Sueño ${dec(M.sueno)} h de media (sus 4 semanas anteriores: ${M.suenoBase ? dec(M.suenoBase) + " h" : "sin datos"}), ${M.nochesCortas} noches de menos de 6,5 h.`);
    if (M.vfc) L.push(`VFC ${Math.round(M.vfc)} ms (base ${M.vfcBase ? Math.round(M.vfcBase) : "?"}), pulso en reposo ${M.fcr ? Math.round(M.fcr) : "?"} (base ${M.fcrBase ? Math.round(M.fcrBase) : "?"}).`);
    if (M.rpe) L.push(`Esfuerzo percibido medio ${dec(M.rpe)}/10${M.molestias?.length ? `; molestias: ${M.molestias.join(", ")}` : ""}.`);
    if (M.recup != null) L.push(`Recuperación de hoy: ${M.recup} %.`);
    if (M.carrera) L.push(`Próxima carrera objetivo: ${M.carrera}, a ${M.semanas} semanas; fase actual: ${M.fase}.`);
    return L.join("\n");
  }
  function htmlMetricas(M) {
    const t = (n, v, extra = "") => `<div class="rp-n"><small>${n}</small><b>${v}</b>${extra}</div>`;
    const cel = [
      t("Tiempo", fmtMin(M.min), flecha(pct(M.min, M.minPrev)) ? `<span>${flecha(pct(M.min, M.minPrev))} % vs semana anterior</span>` : ""),
      t("Distancia", M.km > 0.1 ? dec(M.km) + " km" : "—", M.up > 20 ? `<span>+${Math.round(M.up)} m desnivel</span>` : ""),
      t("Carga", Math.round(M.tss) + " TSS", M.tssPrev ? `<span>antes ${Math.round(M.tssPrev)}</span>` : ""),
      M.planN != null ? t("Cumplimiento", `${M.hechas}/${M.planN}`, `<span>sesiones hechas</span>`) : t("Actividades", String(M.n)),
      M.forma ? t("Forma", String(M.forma[1]), `<span>${flecha(M.forma[1] - M.forma[0])} en la semana</span>`) : "",
      M.frescura ? t("Frescura", (M.frescura[1] > 0 ? "+" : "") + M.frescura[1], `<span>fatiga ${M.fatiga[1]}</span>`) : "",
      M.sueno ? t("Sueño", dec(M.sueno) + " h", `<span>${M.suenoBase ? `${flecha(Math.round((M.sueno - M.suenoBase) * 60))} min vs tu media` : ""}${M.nochesCortas ? ` · ${M.nochesCortas} cortas` : ""}</span>`) : "",
      M.vfc ? t("VFC", Math.round(M.vfc) + " ms", M.vfcBase ? `<span>${flecha(Math.round(M.vfc - M.vfcBase))} vs tu media</span>` : "") : "",
      M.fcr ? t("Pulso reposo", Math.round(M.fcr) + " ppm", M.fcrBase ? `<span>${flecha(Math.round(M.fcr - M.fcrBase), -1)} vs tu media</span>` : "") : "",
      M.rpe ? t("Esfuerzo medio", dec(M.rpe) + "/10", M.molestias?.length ? `<span>molestias: ${esc(M.molestias.join(", "))}</span>` : `<span>sin molestias</span>`) : "",
    ].filter(Boolean).join("");
    const dep = Object.entries(M.dep).sort((a, b) => b[1] - a[1]);
    return `<div class="rp-nums">${cel}</div>
      ${M.zonas ? `<div class="rp-zon"><small>Intensidad</small><div class="rp-bar"><i style="flex:${M.zonas.suave};background:var(--ok)"></i><i style="flex:${M.zonas.medio};background:#ff9a1f"></i><i style="flex:${M.zonas.duro};background:var(--acc)"></i></div><p class="sm mut">${M.zonas.suave} % suave · ${M.zonas.medio} % medio · ${M.zonas.duro} % duro</p></div>` : ""}
      ${dep.length ? `<p class="sm mut rp-dep">${dep.map(([n, m]) => `${esc(n)} ${fmtMin(m)}`).join(" · ")}</p>` : ""}
      ${M.carrera ? `<p class="rp-meta">${ICOB ? ICOB("meta") : ""}<span><b>${esc(M.carrera)}</b><small>a ${M.semanas} semanas · fase ${esc(String(M.fase || "").toLowerCase())}</small></span></p>` : ""}`;
  }

  async function generar(l0) {
    const R = store.get(CLAVE, {});
    if (R.cargando === iso(l0) && Date.now() - (R.desde || 0) < 90000) return;
    store.set(CLAVE, { ...R, cargando: iso(l0), desde: Date.now() });
    pinta();
    const pedido = `REPASO SEMANAL (semana del ${l0.getDate()} ${MESES[l0.getMonth()]} al ${addD(l0, 6).getDate()} ${MESES[addD(l0, 6).getMonth()]}).
Datos reales de la semana, día a día:
${resumenSemana(l0)}
${textoMetricas(metricas(l0))}

Escribe como su entrenador profesional un repaso de la semana. Responde SOLO con un JSON válido, sin texto antes ni después, con esta forma:
{"semana":"...","proxima":"...","sugerencias":[{"tipo":"Plan de entrenamiento|Nutrición|Salud|Pregunta","titulo":"...","texto":"...","opciones":["...","..."]}]}
- "semana": 90 a 140 palabras. Usa los NÚMEROS EXACTOS de arriba (no los recalcules). Qué tipo de semana ha sido, qué ha ido bien y qué la ha marcado, con números concretos (km, minutos, pulso, sueño). Marca con **negrita** 1 o 2 frases clave. Sin listas.
- "proxima": 60 a 100 palabras. Qué toca la semana que viene y por qué (fase, próxima carrera y semanas que faltan, molestias o fatiga), con días concretos si los sabes. Marca con **negrita** 1 o 2 frases clave.
- "sugerencias": de 1 a 3. Solo cosas que de verdad mejoren su plan o que necesites saber (cambiar un ejercicio, material que falta, comida, molestias, un test). "titulo" es una pregunta corta (máximo 12 palabras); "texto" explica el motivo con datos (máximo 45 palabras); "opciones" son 2 respuestas de máximo 5 palabras, la primera es la que recomiendas.
No inventes datos: si algo falta, no lo menciones.`;
    try {
      const r = await SAMPLE([{ role: "user", content: contexto() + "\n\n" + pedido }], { pro: true });
      const t = String(r.text || "");
      const j = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
      if (!j.semana) throw new Error("vacío");
      j.sugerencias = (Array.isArray(j.sugerencias) ? j.sugerencias : []).filter((s) => s && s.titulo && Array.isArray(s.opciones) && s.opciones.length >= 2).slice(0, 3);
      store.set(CLAVE, { k: iso(l0), j, resp: {}, hecho: Date.now() });
    } catch (e) {
      store.set(CLAVE, { ...store.get(CLAVE, {}), cargando: null, fallo: String(e.message || e) });
      window.anotaFallo?.("repaso", e);
    }
    pinta();
  }

  const caja = document.createElement("div");
  caja.id = "repaso";
  const COL = { "Plan de entrenamiento": "plan", "Nutrición": "nutri", "Salud": "salud", "Pregunta": "preg" };

  function pinta() {
    const ancla = document.getElementById("pl-sem");
    if (!ancla) return;
    if (!caja.isConnected) ancla.prepend(caja);
    const { lunes: l0 } = semanaRepaso();
    const R = store.get(CLAVE, {});
    const titulo = `${l0.getDate()} ${MESES[l0.getMonth()]} – ${addD(l0, 6).getDate()} ${MESES[addD(l0, 6).getMonth()]}`;
    if (R.cargando === iso(l0) && Date.now() - (R.desde || 0) < 90000) {
      caja.innerHTML = `<div class="card rp-card"><p class="over">Repaso semanal · ${esc(titulo)}</p><h2>Noa está preparando tu repaso…</h2><p class="mut sm">Tarda unos segundos.</p></div>`;
      return;
    }
    if (R.k !== iso(l0) || !R.j) {
      caja.innerHTML = `<div class="card rp-card"><p class="over">Repaso semanal</p><h2>¿Cómo va tu semana?</h2>${htmlMetricas(metricas(l0))}<p class="mut sm" style="margin-top:12px">Noa repasa lo que has hecho, tu sueño y tus sensaciones, y te dice qué toca y qué cambiaría.${R.fallo ? " La última vez no salió: prueba otra vez." : ""}</p><button class="acc" type="button" id="rpPedir" style="margin-top:12px;width:100%">Hacer el repaso con Noa</button></div>`;
      caja.querySelector("#rpPedir").onclick = () => generar(l0);
      return;
    }
    const j = R.j, resp = R.resp || {};
    caja.innerHTML = `<div class="card rp-card">
      <p class="over">Repaso semanal · ${esc(titulo)}</p>
      <h2>Tu semana</h2>${htmlMetricas(metricas(l0))}<div class="rp-txt"><p>${md(j.semana)}</p></div>
      ${j.proxima ? `<h2 style="margin-top:16px">La próxima semana</h2><div class="rp-txt"><p>${md(j.proxima)}</p></div>` : ""}
    </div>
    ${j.sugerencias.length ? `<h2 class="rp-h">${ICOB("plan")}Sugerencias para tu plan</h2>` : ""}
    ${j.sugerencias.map((s, i) => `<div class="card rp-sug">
      <span class="rp-tipo ${COL[s.tipo] || "preg"}">${esc(s.tipo || "Pregunta")}</span>
      <h3>${esc(s.titulo)}</h3>${s.texto ? `<p class="mut">${esc(s.texto)}</p>` : ""}
      ${resp[i] != null ? `<p class="rp-ok">Tu respuesta: <b>${esc(s.opciones[resp[i]])}</b></p>` : `<div class="rp-ops">${s.opciones.slice(0, 3).map((o, n) => `<button type="button" class="${n === 0 ? "acc" : ""}" data-s="${i}" data-o="${n}">${esc(o)}</button>`).join("")}</div>`}
    </div>`).join("")}`;
    caja.onclick = (e) => {
      const b = e.target.closest("[data-s]");
      if (!b) return;
      const i = +b.dataset.s, n = +b.dataset.o, s = j.sugerencias[i];
      const R2 = store.get(CLAVE, {});
      R2.resp = { ...(R2.resp || {}), [i]: n };
      store.set(CLAVE, R2);
      pinta();
      location.hash = "chat";
      setTimeout(() => { try { enviar(`Sobre tu sugerencia "${s.titulo}": ${s.opciones[n]}. Ajusta el plan si hace falta.`); } catch (_) {} }, 250);
    };
  }

  const rpR = renderPlan;
  renderPlan = function () { rpR(); try { pinta(); } catch (e) { window.anotaFallo?.("repaso", e); } };

  // Domingo por la tarde y lunes: si aún no está hecho, se prepara solo al abrir la app.
  setTimeout(() => {
    try {
      const { lunes: l0, auto } = semanaRepaso(), R = store.get(CLAVE, {});
      if (auto && window.SAMPLE_REAL && P.entrevista === "hecha" && R.k !== iso(l0)) generar(l0);
    } catch (_) {}
  }, 6000);
}
