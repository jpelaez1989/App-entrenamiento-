// Pantalla de detalle del sueño: se abre tocando "Salud" en Hoy.
// Datos reales de tu reloj vía intervals.icu: horas, puntuación, calidad, VFC, FC en reposo,
// FC media durmiendo, SpO2, tendencia de 14 noches y qué significa para tu entreno de hoy.
{
  const NO = () => (Array.isArray(window.NOCHES) ? window.NOCHES : []);

  // ---------- Bases y recuperación SOLO con noches reales ----------
  // Recuperación (cálculo propio, explicado): 50 % VFC frente a tu base (en logaritmo, como hacen HRV4Training y los
  // estudios de entrenamiento guiado por VFC), 25 % pulso en reposo frente a tu base y 25 % sueño (puntuación del reloj o horas sobre 8).
  const ln = Math.log;
  function bases(hasta) {
    const L = NO().slice(0, hasta == null ? NO().length - 1 : hasta).slice(-60);
    const v = L.map((n) => n.vfc).filter((x) => x > 0), r = L.map((n) => n.fcr).filter((x) => x > 0), s = L.map((n) => n.sueno).filter((x) => x > 0);
    const m = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const sd = (a) => { const mm = m(a); return Math.sqrt(m(a.map((x) => (x - mm) ** 2))); };
    return {
      n: L.length,
      vfcLn: v.length ? m(v.map(ln)) : null, vfcLnSd: v.length > 2 ? Math.max(0.05, sd(v.map(ln))) : 0.1, vfc: v.length ? m(v) : null,
      fcr: r.length ? m(r) : null, fcrSd: r.length > 2 ? Math.max(2, sd(r)) : 3,
      sueno7: s.length ? m(s.slice(-7)) : null, sueno: s.length ? m(s) : null,
    };
  }
  function recuperacion(i) {
    const L = NO();
    if (i == null) i = L.length - 1;
    const n = L[i];
    if (!n) return null;
    const B = bases(i);
    if (B.n < 5 || B.vfcLn == null || B.fcr == null || n.vfc == null || n.fcr == null) return null;
    const cl = (x) => Math.max(0, Math.min(100, x));
    const zV = (ln(n.vfc) - B.vfcLn) / B.vfcLnSd, zR = (n.fcr - B.fcr) / B.fcrSd;
    const cV = cl(50 + 25 * zV), cR = cl(50 - 25 * zR), cS = cl(n.puntos != null ? n.puntos : (n.sueno / 8) * 100);
    return { total: Math.round(0.5 * cV + 0.25 * cR + 0.25 * cS), cV: Math.round(cV), cR: Math.round(cR), cS: Math.round(cS), B, n };
  }
  window.recuperacionReal = recuperacion;
  window.basesReales = bases;
  if (window.SUPABASE && NO().length) {
    const recBase = recup;
    recup = function () { const r = recuperacion(); return r ? r.total : recBase(); };
    const semBase = semaforo;
    semaforo = function () {
      const L = NO();
      if (L.length < 7) return semBase();
      const B = bases(), n = L[L.length - 1], sig = [];
      const v7 = L.slice(-7).map((x) => x.vfc).filter((x) => x > 0);
      const m7 = v7.length ? v7.map(ln).reduce((a, b) => a + b, 0) / v7.length : null;
      if (m7 != null && B.vfcLn != null && n.vfc != null && ln(n.vfc) < B.vfcLn - B.vfcLnSd && m7 < B.vfcLn - 0.5 * B.vfcLnSd) sig.push("tu VFC está por debajo de tu rango normal");
      if (L.slice(-2).every((x) => x.fcr != null && B.fcr != null && x.fcr >= B.fcr + 5)) sig.push("tu pulso en reposo lleva 2 días 5 pulsaciones por encima de lo normal");
      if (n.sueno < 6 || (B.sueno && n.sueno < 0.75 * B.sueno)) sig.push("has dormido menos de 6 horas");
      if (EST.dolor) sig.push("nos contaste un dolor");
      const col = sig.length >= 2 || EST.dolor ? "rojo" : sig.length === 1 ? "amarillo" : "verde";
      return { col, sig, m7, m60: B.vfcLn, sd: B.vfcLnSd, r60: B.fcr, s60: B.sueno };
    };
  }
  const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const de = (a) => { const m = media(a); return a.length > 2 ? Math.sqrt(media(a.map((v) => (v - m) ** 2))) : null; };
  // Fases de la noche que llegan del iPhone (Atajo): barra y minutos de cada fase.
  const fasesHtml = (f) => {
    const F = [["profundo_s", "Profundo", "#4338ca"], ["rem_s", "REM", "#8b5cf6"], ["ligero_s", "Ligero", "#60a5fa"], ["despierto_s", "Despierto", "#f59e0b"]].filter(([k]) => f[k] > 0);
    if (!F.length) return "";
    const tot = F.reduce((t, [k]) => t + f[k], 0);
    const hm = (x) => { const m = Math.round(x / 60); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m` : `${m} min`; };
    const hora = (t) => (t ? new Date(t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : "");
    const ref = { profundo_s: "Lo normal: 13–23 % del sueño", rem_s: "Lo normal: 20–25 % del sueño", ligero_s: "Lo normal: alrededor del 50 %", despierto_s: "Unos minutos es normal" };
    return `<h3>Fases del sueño</h3><div class="sp-card">
      <p class="sm mut" style="margin:0 0 8px">${f.inicio ? `Te dormiste a las ${hora(f.inicio)} y te despertaste a las ${hora(f.fin)}` : ""} · datos del iPhone</p>
      <div class="sp-fbar">${F.map(([k, , c]) => `<i style="flex:${f[k]};background:${c}"></i>`).join("")}</div>
      ${F.map(([k, t, c]) => `<div class="sp-fase"><i style="background:${c}"></i><b>${t}</b><span>${hm(f[k])} · ${Math.round((f[k] / tot) * 100)} %</span><small>${ref[k]}</small></div>`).join("")}
    </div>`;
  };
  const fh = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`; };
  const DS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  const fCorta = (d) => `${DS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`;
  // La fecha de cada noche es la mañana en que te despiertas.
  const desfase = () => 0; // intervals.icu ya usa la fecha del día en que te despiertas
  const manana = (n) => addD(parseIso(n.fecha), desfase(n));

  const valoracion = (p) => (p == null ? ["Sin puntuación", "var(--mut)"] : p >= 80 ? ["Excelente", "#2ea865"] : p >= 70 ? ["Buena", "#2ea865"] : p >= 60 ? ["Regular", "#f2a900"] : ["Mala", "#e0401c"]);
  const CALIDAD = { 1: "Excelente", 2: "Buena", 3: "Normal", 4: "Mala" };

  let idx = -1;
  function rango(campo, hasta) {
    const v = NO().slice(Math.max(0, hasta - 60), hasta).map((n) => n[campo]).filter((x) => x != null);
    return { m: media(v), s: de(v), n: v.length };
  }
  function estado(v, R, altoEsBueno) {
    if (v == null || R.m == null || R.n < 5) return ["Aún aprendiendo tu rango", "var(--mut)"];
    const s = Math.max(R.s || 0, altoEsBueno ? 3 : 1.5);
    if (Math.abs(v - R.m) <= s) return ["Dentro de tu rango", "#2ea865"];
    const mejor = altoEsBueno ? v > R.m : v < R.m;
    return mejor ? ["Mejor que tu rango", "#2ea865"] : ["Fuera de tu rango", "#e0401c"];
  }

  const pag = document.createElement("div");
  pag.id = "suenoPag";
  pag.setAttribute("role", "dialog");
  pag.setAttribute("aria-label", "Detalle del sueño");
  document.body.appendChild(pag);

  function barras(lista, campo, color, lineaRef, fmt, base0 = true) {
    const W = 340, H = 110, n = lista.length;
    if (!n) return "";
    const vals = lista.map((x) => x[campo]);
    const vv = vals.filter((v) => v != null);
    const mn = base0 || !vv.length ? 0 : Math.min(...vv, lineaRef || Infinity) * 0.85;
    const mx = (Math.max(...vv, lineaRef || 0) * 1.05 - mn) || 1;
    const bw = W / n;
    let g = "";
    lista.forEach((x, i) => {
      const v = x[campo];
      if (v != null) {
        const h = Math.max(3, ((v - mn) / mx) * (H - 22));
        g += `<rect x="${i * bw + 3}" y="${H - 18 - h}" width="${bw - 6}" height="${h}" rx="4" fill="${i === n - 1 ? color : color}" opacity="${i === n - 1 ? 1 : 0.45}"/>`;
      }
      if (i % 2 === n % 2 || i === n - 1) g += `<text x="${i * bw + bw / 2}" y="${H - 4}" font-size="10" text-anchor="middle" fill="var(--mut)">${manana(x).getDate()}</text>`;
    });
    if (lineaRef) { const y = H - 18 - ((lineaRef - mn) / mx) * (H - 22); g += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".35"/><text x="${W - 2}" y="${y - 3}" font-size="10" text-anchor="end" fill="var(--mut)">${fmt(lineaRef)}</text>`; }
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" preserveAspectRatio="none">${g}</svg>`;
  }

  function pinta() {
    const L = NO();
    if (!L.length) { pag.innerHTML = `<div class="sp-cab"><button class="sp-atras" aria-label="Volver">‹</button><b>Sueño</b><span></span></div><div class="sp-cuerpo"><p class="mut">Aún no han llegado noches de tu reloj.</p></div>`; pag.querySelector(".sp-atras").onclick = cerrar; return; }
    if (idx < 0 || idx >= L.length) idx = L.length - 1;
    const n = L[idx], d = manana(n), dAnt = addD(d, -1);
    const [val, col] = valoracion(n.puntos);
    const p = n.puntos != null ? n.puntos : Math.round(Math.min(100, (n.sueno / 8) * 85));
    const R = 54, C = 2 * Math.PI * R;
    const s7 = media(L.slice(Math.max(0, idx - 7), idx).map((x) => x.sueno));
    const rF = rango("fcr", idx), rV = rango("vfc", idx), rD = rango("fcDormido", idx);
    const eF = estado(n.fcr, rF, false), eV = estado(n.vfc, rV, true), eD = estado(n.fcDormido, rD, false);
    const ult14 = L.slice(Math.max(0, idx - 13), idx + 1);
    const esHoy = idx === L.length - 1 && window.SALUD_INFO?.hoy;
    let paraHoy = "";
    if (esHoy) {
      try {
        const SM = semaforo(), s = planSemana().out[dow(hoy)];
        paraHoy = `<h3>Qué significa para tu entreno de hoy</h3><div class="sp-card"><p><b>${{ verde: "Semáforo verde", amarillo: "Semáforo amarillo", rojo: "Semáforo rojo" }[SM.col]}.</b> ${SM.sig.length ? "Porque " + esc(SM.sig.join(" y ")) + ". " : "Tu sueño, tu VFC y tu pulso en reposo están en tu rango normal. "}${s && s.sp !== "rest" ? `Hoy toca <b>${esc(s.n)}</b> (${fmtMin(s.min)}). ${SM.col === "verde" ? "Adelante con lo previsto." : SM.col === "amarillo" ? "Mantén la duración pero todo en zona suave." : "Mejor descanso o 20-40 min muy suaves."}` : "Hoy es día de descanso."}</p><a class="sp-link" href="#chat">Hablarlo con Noa ›</a></div>`;
      } catch (_) {}
    }
    const fila = (ic, t, sub, subCol, v) => `<div class="sp-fila"><span class="sp-ic">${ic}</span><span class="sp-t"><b>${t}</b>${sub ? `<small style="color:${subCol}">● ${sub}</small>` : ""}</span><span class="sp-v">${v}</span></div>`;
    pag.innerHTML = `
      <div class="sp-cab"><button class="sp-atras" aria-label="Volver">‹</button>
        <div class="sp-fecha"><button class="sp-ant" ${idx === 0 ? "disabled" : ""} aria-label="Noche anterior">‹</button><b>${fCorta(d)}</b><button class="sp-sig" ${idx === L.length - 1 ? "disabled" : ""} aria-label="Noche siguiente">›</button></div><span></span></div>
      <div class="sp-cuerpo">
        <div class="sp-anillo"><svg viewBox="0 0 128 128" width="190" height="190"><circle cx="64" cy="64" r="${R}" fill="none" stroke="var(--line)" stroke-width="12"/><circle cx="64" cy="64" r="${R}" fill="none" stroke="url(#gS)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p / 100)}" transform="rotate(-90 64 64)"/><defs><linearGradient id="gS" x1="0" x2="1"><stop offset="0" stop-color="#5ec8e8"/><stop offset="1" stop-color="#4a7ee8"/></linearGradient></defs></svg>
          <div class="sp-num"><b>${n.puntos != null ? n.puntos : "—"}</b><small>Puntuación de sueño</small></div></div>
        <p class="sp-noche">Noche del ${DIASL[dow(dAnt)]} ${dAnt.getDate()} al ${DIASL[dow(d)]} ${d.getDate()}</p>
        <h3>Resumen</h3>
        <div class="sp-lista">
          ${fila(ICOB("hora"), "Sueño total", s7 ? `media de 7 noches ${fh(s7)}` : "", "var(--mut)", fh(n.sueno))}
          ${fila(ICOB("cama"), "Puntuación de sueño", val, col, n.puntos != null ? n.puntos : "—")}
          ${n.calidad ? fila(ICOB("estrella"), "Calidad según tu reloj", CALIDAD[n.calidad] || "", n.calidad <= 2 ? "#2ea865" : n.calidad === 3 ? "#f2a900" : "#e0401c", n.calidad + " / 4") : ""}
        </div>
        ${(() => { const R = recuperacion(idx); return R ? `<h3>Recuperación</h3><div class="sp-card"><div class="sp-rec"><b>${R.total} %</b><span>VFC ${R.cV} · pulso en reposo ${R.cR} · sueño ${R.cS}</span></div><p class="sm mut" style="margin-top:6px">Cálculo propio de Fondo con tus datos reales: 50 % tu VFC frente a tu base, 25 % tu pulso en reposo frente a tu base y 25 % tu sueño. Base: tus ${R.B.n} noches anteriores. Cada app calcula su recuperación a su manera, así que el porcentaje no tiene por qué coincidir con otras.</p></div>` : `<h3>Recuperación</h3><div class="sp-card"><p class="sm mut">Necesito al menos 5 noches anteriores con VFC y pulso en reposo para calcularla bien.</p></div>`; })()}
        <h3>Métricas de salud</h3>
        <div class="sp-lista">
          ${fila(ICOB("corazon"), "FC en reposo", eF[0] + (rF.m ? ` · normal ${Math.round(rF.m)}` : ""), eF[1], n.fcr != null ? n.fcr + " ppm" : "—")}
          ${fila(ICOB("vfc"), "VFC (variabilidad)", eV[0] + (rV.m ? ` · normal ${Math.round(rV.m)}` : ""), eV[1], n.vfc != null ? Math.round(n.vfc) + " ms" : "—")}
          ${n.fcDormido != null ? fila(ICOB("dormido"), "FC media durmiendo", eD[0] + (rD.m ? ` · normal ${Math.round(rD.m)}` : ""), eD[1], Math.round(n.fcDormido) + " ppm") : ""}
          ${n.spo2 != null ? fila(ICOB("oxigeno"), "Oxígeno en sangre (SpO2)", n.spo2 >= 95 ? "Normal" : n.spo2 >= 92 ? "Algo bajo" : "Bajo: si se repite, consúltalo", n.spo2 >= 95 ? "#2ea865" : "#f2a900", Math.round(n.spo2) + " %") : ""}
        </div>
        ${paraHoy}
        <h3>Últimas ${ult14.length} noches</h3>
        <div class="sp-card"><b class="sp-gt">Horas dormidas</b>${barras(ult14, "sueno", "#4a7ee8", 7, (v) => v + " h")}
          <b class="sp-gt">VFC</b>${barras(ult14, "vfc", "#8b5cf6", rV.m ? Math.round(rV.m) : 0, (v) => "media " + v, false)}
          <b class="sp-gt">FC en reposo</b>${barras(ult14, "fcr", "#e0401c", rF.m ? Math.round(rF.m) : 0, (v) => "media " + v, false)}</div>
        <h3>Fases del sueño</h3>
        ${n.fases ? fasesHtml(n.fases) : `<div class="sp-card"><p class="sm mut">Suunto no envía a intervals.icu el reparto de sueño profundo, ligero y REM. Con el atajo del iPhone (Ajustes de Noa › Sueño al instante) te llegan las fases en cuanto te despiertas.</p></div>`}
        <p class="sm mut" style="margin:14px 2px 30px">Datos de tu reloj vía intervals.icu. El rango normal es tu media de las noches anteriores (hasta 60).</p>
      </div>`;
    pag.querySelector(".sp-atras").onclick = cerrar;
    pag.querySelector(".sp-ant").onclick = () => { idx = Math.max(0, idx - 1); pinta(); };
    pag.querySelector(".sp-sig").onclick = () => { idx = Math.min(L.length - 1, idx + 1); pinta(); };
    pag.querySelector(".sp-link")?.addEventListener("click", cerrar);
  }
  function abrir() { idx = NO().length - 1; pinta(); pag.classList.add("on"); document.documentElement.classList.add("conSueno"); pag.scrollTop = 0; }
  function cerrar() { pag.classList.remove("on"); document.documentElement.classList.remove("conSueno"); }
  window.abrirSueno = abrir;

  // Tocar la salud de Hoy abre el detalle.
  document.getElementById("saludHoy")?.addEventListener("click", (e) => {
    if (e.target.closest("#syncAhora, button, a")) return;
    if (!NO().length) return;
    abrir();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && pag.classList.contains("on")) cerrar(); });
  try { renderAll(); } catch (_) {}
}
