// Rediseño propio de Hoy: cuenta atrás a tu carrera, sesión de hoy con su perfil
// de intensidad y semana en barras de volumen. Se carga después de entreno.js.
(function () {
  const hoyV = document.getElementById("v-hoy");
  if (!hoyV) return;
  const PRIO = { A: "Objetivo principal", B: "Importante", C: "Preparación" };
  const dias = (a, b) => Math.round((a - b) / 864e5);

  // Tarjeta de la próxima carrera, arriba del todo.
  const carta = document.createElement("div");
  carta.id = "proxCarrera";
  const anclaje = document.getElementById("hoyHero")?.previousElementSibling;
  (anclaje || document.getElementById("hoyHero"))?.before(carta);

  function pintaCarrera() {
    try {
      const futuras = porFecha().filter((c) => c.fecha && parseIso(c.fecha) >= hoy && !c.res);
      if (!futuras.length) { carta.innerHTML = ""; return; }
      const c = futuras.find((x) => x.prio === "A") || futuras[0];
      const sig = futuras[0] !== c ? futuras[0] : null;
      const d = dias(parseIso(c.fecha), hoy), w = Math.ceil(d / 7), f = fase(w);
      const total = 26 * 7, prog = Math.max(0.04, Math.min(1, 1 - d / total));
      carta.innerHTML = `
        <button class="rc" type="button" onclick="location.hash='plan'">
          <div class="rc-top"><span class="rc-chip">${PRIO[c.prio] || "Carrera"}</span><span class="rc-fase">${esc(f[0])}</span></div>
          <div class="rc-main"><div><b class="rc-n">${esc(c.nombre)}</b><span class="rc-s">${esc((DEP[c.dep]?.n || "") + (c.dist ? " · " + c.dist : ""))} · ${parseIso(c.fecha).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}</span></div>
          <div class="rc-d"><b>${d}</b><span>días</span></div></div>
          <div class="rc-bar"><i style="width:${(prog * 100).toFixed(0)}%"></i></div>
          ${sig ? `<div class="rc-sig">Antes: <b>${esc(sig.nombre)}</b> en ${dias(parseIso(sig.fecha), hoy)} días</div>` : ""}
        </button>`;
    } catch (e) { carta.innerHTML = ""; }
  }

  // Sesión de hoy: color del deporte, duración, perfil de intensidad y datos clave.
  function pintaHero() {
    const el = document.getElementById("hoyHero");
    if (!el || !window.resumenSesion) return;
    const di = dow(hoy), s = planSemana().out[di];
    if (!s) return;
    el.classList.add("v2");
    if (s.sp === "rest") {
      el.innerHTML = `<span class="lbl">Hoy</span><div class="num">Descanso</div><p class="h-sub">El cuerpo asimila el trabajo de la semana. Duerme bien, come normal y, si te apetece, 20 minutos de movilidad.</p>`;
      return;
    }
    const r = window.resumenSesion(s);
    const km = r.km > 0.2 ? (s.sp === "swim" ? `${r.metros} m` : `${r.km.toFixed(1).replace(".", ",")} km`) : "";
    el.innerHTML = `
      <div class="h-row"><span class="lbl">${esc(SPORTN[s.sp])}${s.mod ? " · cambiado" : ""}</span><span class="h-ver">Ver entreno ›</span></div>
      <div class="num">${fmtMin(s.min)}</div>
      <h3>${esc(s.n)}</h3>
      ${["run", "bike", "swim", "brick"].includes(s.sp) ? `<div class="h-graf">${r.svg}</div>` : ""}
      <div class="h-datos">${km ? `<span><small>Distancia</small><b>${km}</b></span>` : ""}<span><small>Carga</small><b>${r.tss} TSS</b></span>${zonaTxt(s) ? `<span class="obj"><small>Objetivo</small><b>${esc(zonaTxt(s))}</b></span>` : ""}</div>`;
  }

  // Semana en barras: la altura es el tiempo de cada día.
  function pintaSemana() {
    const mw = document.getElementById("miniWeek");
    if (!mw) return;
    const out = planSemana().out, di = dow(hoy), mx = Math.max(60, ...out.map((x) => x.min || 0));
    const tot = out.reduce((a, x) => a + (x.min || 0), 0);
    mw.classList.add("barras");
    mw.innerHTML = out.map((x, i) => `<button type="button" class="${i === di ? "hoy" : ""} ${i < di ? "pasado" : ""}" aria-label="${DIAS[i]}: ${esc(x.n)}"><span class="bt">${x.min ? Math.round(x.min / 5) * 5 + "'" : ""}</span><span class="bb"><i style="height:${x.min ? Math.max(8, (x.min / mx) * 100) : 4}%;background:${x.sp === "rest" ? "var(--soft)" : SPC[x.sp]}"></i></span><span class="bd">${DIAS[i]}</span></button>`).join("");
    const t = mw.previousElementSibling;
    if (t && t.classList.contains("titulo-seccion")) t.innerHTML = `Tu semana <small class="tsub">${fmtMin(tot)} en total</small>`;
  }

  const base = renderHoy;
  renderHoy = function () { base(); pintaCarrera(); pintaHero(); pintaSemana(); };
  pintaCarrera(); pintaHero(); pintaSemana();
  // Perfil: en la app real, cada dato dice de dónde sale y no se inventa nada.
  if (window.SUPABASE && typeof renderPerfil === "function") {
    const rp = renderPerfil;
    renderPerfil = function () {
      rp();
      const el = document.getElementById("auto");
      if (!el) return;
      const S = AUTO.src || {}, SIN = "sin dato todavía: díselo al entrenador";
      const v = (k, txt) => (S[k] ? [txt, S[k], true] : ["—", SIN, false]);
      const filas = [
        ["Edad", edad() + " años", "de tu fecha de nacimiento", true],
        ["Pulso máximo", ...v("fcmax", AUTO.fcmax + " ppm")],
        ["Pulso en reposo", ...v("fcrep", AUTO.fcrep + " ppm")],
        ["Umbral (carrera)", ...v("umbral", AUTO.umbral + " /km" + (S.umbralFc ? " · " + AUTO.umbralFc + " ppm" : ""))],
        ...(P.dep === "bici" || P.dep === "tri" ? [["Potencia umbral (FTP)", ...v("ftp", AUTO.ftp + " W · " + dec(AUTO.ftp / P.peso) + " W/kg")]] : []),
        ...(P.dep === "tri" ? [["Ritmo natación", ...v("css", AUTO.css + " /100 m")]] : []),
        ["Índice de masa corporal", dec(P.peso / (P.altura / 100) ** 2), "de tu altura y peso", true],
      ];
      el.innerHTML = filas.map(([a, b, c, ok]) => `<div class="kv"><span><b>${a}</b><span class="src"${ok ? "" : ' style="color:var(--mut)"'}>${esc(c)}</span></span><span class="v num" style="font-size:22px">${esc(b)}</span></div>`).join("");
      const h = el.closest(".card")?.querySelector("h2"); if (h) h.textContent = "Tus umbrales";
      const p = el.previousElementSibling;
      if (p && p.tagName === "P") p.textContent = "Cada dato dice de dónde sale. Lo que le cuentes al entrenador manda sobre lo que lea de intervals.icu.";
    };
  }
})();
