// Mejoras de diseño de la pantalla Hoy: títulos de sección, anillos de sueño y recuperación,
// y tus datos de salud en lista con flechas de tendencia.
// datos-reales.js mete este código al final del bloque principal de la app.
(function () {
  const hoyV = document.getElementById("v-hoy");
  if (!hoyV) return;

  // Títulos de sección para ordenar la pantalla.
  const titulo = (txt, antesDe) => {
    if (!antesDe) return;
    const h = document.createElement("h2");
    h.className = "titulo-seccion";
    h.textContent = txt;
    antesDe.before(h);
  };
  const semaforoCard = document.getElementById("ringSvg")?.closest(".card");
  titulo("Entrenamiento para hoy", document.getElementById("hoyHero"));
  titulo("Salud", semaforoCard);

  const salud = document.createElement("div");
  salud.id = "saludHoy";
  semaforoCard?.after(salud);
  const altsCard = document.getElementById("alts")?.closest(".card");
  const nutri = document.getElementById("nutriHoy");
  // "Tu semana" como título de sección, igual que los demás.
  const semana = document.getElementById("miniWeek")?.previousElementSibling;
  if (semana) { semana.className = "titulo-seccion"; semana.style.margin = "26px 2px 10px"; }

  const media = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const anillo = (pct, color, texto, etiqueta) => {
    const r = 44, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct));
    return `<div class="anillo"><svg viewBox="0 0 104 104"><circle cx="52" cy="52" r="${r}" fill="none" stroke="var(--soft)" stroke-width="10"/><circle cx="52" cy="52" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 52 52)"/><text x="52" y="60" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="800" font-size="28" fill="var(--ink)">${texto}</text></svg><div class="et">${etiqueta}</div></div>`;
  };
  // sube = true si que suba es bueno
  const tend = (hoy, base, sube, margen) => {
    if (!isFinite(hoy) || !isFinite(base)) return '<span class="ten igual">–</span>';
    const d = hoy - base;
    if (Math.abs(d) < margen) return '<span class="ten igual">=</span>';
    const bueno = d > 0 === sube;
    return `<span class="ten ${bueno ? "bien" : "mal"}">${d > 0 ? "↑" : "↓"}</span>`;
  };
  const fila = (ic, nombre, valor, unidad, tendencia, nota) =>
    `<div class="fila"><span class="ic">${ic}</span><span><b>${nombre}</b>${nota ? `<br><span class="sm mut">${nota}</span>` : ""}</span><span class="val">${valor}${unidad ? `<small>${unidad}</small>` : ""}</span>${tendencia}</div>`;

  function pintaSalud() {
    const falta = window.SUPABASE && window.SIN_SALUD && window.SIN_SALUD.length;
    if (semaforoCard) semaforoCard.style.display = falta ? "none" : "";
    if (falta) {
      salud.innerHTML = `<div class="card" style="text-align:center;padding:22px 18px"><div class="ico-gr">${ICO("reloj",{t:40,g:1.5})}</div><h2 style="margin:6px 0">Aún no hay datos de salud</h2><p class="sm mut">Faltan al menos 7 noches de ${window.SIN_SALUD.join(", ")}. Conecta tu reloj a intervals.icu y activa la importación de sueño y bienestar. Mientras tanto no te enseño nada inventado.</p><button class="link" id="syncAhora" style="margin-top:8px">Actualizar ahora</button></div>`;
      salud.querySelector("#syncAhora")?.addEventListener("click", (e) => { e.target.textContent = "Actualizando…"; window.sincronizarAhora?.(); });
      return;
    }
    try {
      const n = NOCHE(), r = recup(), c = carga(), L = c.ctl.length - 1;
      const BR = window.basesReales && window.NOCHES && window.NOCHES.length ? window.basesReales() : null;
      const sMedia = BR && BR.sueno7 ? BR.sueno7 : media(SUENO60.slice(-8, -1)), hMedia = BR && BR.vfc ? BR.vfc : HRV_BASE, rMedia = BR && BR.fcr ? BR.fcr : RHR_BASE;
      const fh = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}`; };
      const ultN = window.NOCHES && window.NOCHES.length ? window.NOCHES[window.NOCHES.length - 1] : null, conPuntos = ultN && ultN.puntos != null;
      const pSueno = conPuntos ? ultN.puntos / 100 : Math.min(1, n.sueno / 8);
      const colRec = r >= 67 ? "#2ea865" : r >= 34 ? "#f2a900" : "#e0401c";
      const SI = window.SALUD_INFO;
      const fNoche = SI && SI.ultima ? (() => { const d = parseIso(SI.ultima), a = addD(d, -1); return DIASL[dow(a)] + " " + a.getDate() + " al " + DIASL[dow(d)] + " " + d.getDate(); })() : "";
      const cab = SI ? (SI.hoy ? `<p class="sm mut saludFecha">Tu noche del ${fNoche} · toca para ver el detalle</p>` : `<div class="alert calm saludFecha" style="margin-bottom:10px"><p class="sm"><b>La noche de hoy aún no ha llegado a intervals.icu.</b> Los datos de abajo son de la noche del ${esc(fNoche)}, no de hoy. Suunto suele mandarla con algo de retraso; la miro cada 15 minutos y en cuanto llegue se actualiza todo.</p><button class="link" id="syncAhora">Actualizar ahora</button></div>`) : "";
      salud.innerHTML = cab + `
        <div class="lista"><div class="anillos">${anillo(pSueno, "#3b82f6", Math.round(pSueno * 100) + (conPuntos ? "" : "%"), conPuntos ? "Puntuación de sueño" : "Sueño (de 8 h)")}<span class="sep"></span>${anillo(r / 100, colRec, r + "%", "Recuperación")}</div></div>
        <div class="lista" style="margin-top:12px">
          ${fila(ICOB("luna"), "Horas dormidas", fh(n.sueno), "", tend(n.sueno, sMedia, true, 0.25), `media 7 días ${fh(sMedia)}`)}
          ${fila(ICOB("corazon"), "FC en reposo", Math.round(n.rhr), "ppm", tend(n.rhr, rMedia, false, 1.5), `normal ${Math.round(rMedia)}`)}
          ${fila(ICOB("vfc"), "VFC", Math.round(n.hrv), "ms", tend(n.hrv, hMedia, true, 3), `normal ${Math.round(hMedia)}`)}
          ${fila(ICOB("forma"), "Forma", Math.round(c.ctl[L]), "", tend(c.ctl[L], c.ctl[Math.max(0, L - 7)], true, 1), "carga de las últimas 6 semanas")}
          ${fila(ICOB("fatiga"), "Fatiga", Math.round(c.atl[L]), "", tend(c.atl[L], c.ctl[L], false, 3), "carga de los últimos 7 días")}
        </div>`;
      salud.querySelector("#syncAhora")?.addEventListener("click", (e) => { e.target.textContent = "Actualizando…"; window.sincronizarAhora?.(); });
    } catch (e) {
      salud.innerHTML = "";
    }
  }

  const renderHoyBase = renderHoy;
  renderHoy = function () {
    renderHoyBase();
    pintaSalud();
  };
  pintaSalud();

  // En la app real aún no se envían entrenos al reloj: no prometerlo.
  if (window.SUPABASE) {
    const sinEnvio = () => {
      const se = document.getElementById("semEnvio");
      if (se) se.innerHTML = '<p class="sm mut">Los entrenos todavía no se envían solos a tu reloj: de momento los ves aquí y en el modo guiado.</p>';
      document.querySelectorAll("#hoyAcc [data-w]").forEach((b) => b.remove());
      const ae = document.getElementById("autoEnvio")?.closest(".card"); if (ae) ae.style.display = "none";
    };
    const renderPlanBase = renderPlan;
    renderPlan = function () { renderPlanBase(); sinEnvio(); };
    const renderHoy2 = renderHoy;
    renderHoy = function () { renderHoy2(); sinEnvio(); };
    sinEnvio();
  }
  if (altsCard) altsCard.querySelector("h2").textContent = "¿Otra opción para hoy?";
})();
