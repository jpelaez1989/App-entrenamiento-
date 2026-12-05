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

  // ---------- Sin plan hasta terminar la entrevista ----------
  // Un atleta nuevo no tiene entrenos inventados: el plan nace de la entrevista.
  const sinPlan = () => !!window.SUPABASE && P.entrevista !== "hecha";
  window.sinPlan = sinPlan;
  const planBase = planSemana;
  planSemana = function () {
    const r = planBase();
    if (!sinPlan()) return r;
    return { ...r, fn: "Sin plan", out: r.out.map(() => ({ sp: "rest", n: "Sin plan todavía", min: 0, z: "" })) };
  };
  const tarjetaSinPlan = (txt) => `<div class="card" id="sinPlanCard" style="border:2px dashed var(--line,#ddd);text-align:center;padding:26px 18px"><div class="ico-gr">${ICO("plan",{t:40,g:1.5})}</div><h2 style="margin:8px 0 6px">Aún no tienes plan</h2><p class="sm mut">${txt}</p><a href="#chat" data-v="chat" class="btnSinPlan">Hablar con mi entrenador</a></div>`;
  function aplicaSinPlan() {
    const on = sinPlan();
    const ocultar = (el) => { if (el) el.style.display = on ? "none" : ""; };
    // Hoy
    const hero = document.getElementById("hoyHero");
    if (hero) hero.classList.toggle("vacio", on);
    if (hero && on) { hero.classList.remove("v2"); hero.style.setProperty("--c", "#3a3d43"); hero.innerHTML = `<span class="lbl">Hoy</span><div class="num" style="font-size:44px">Sin entreno</div><p class="h-sub" style="position:relative;z-index:1">Tu plan se crea cuando termines la entrevista con tu entrenador.</p>`; }
    ocultar(document.getElementById("alts")?.closest(".card"));
    ocultar(document.getElementById("nutriHoy"));
    ocultar(document.getElementById("hoyAcc"));
    const mw = document.getElementById("miniWeek");
    ocultar(mw); ocultar(mw?.previousElementSibling); ocultar(document.getElementById("btnFallo"));
    // Plan
    const pl = document.getElementById("pl-sem");
    if (pl) {
      [...pl.children].forEach((c) => { if (c.id !== "sinPlanCard") c.style.display = on ? "none" : ""; });
      const card = document.getElementById("sinPlanCard");
      if (on && !card) pl.insertAdjacentHTML("afterbegin", tarjetaSinPlan("Antes de ponerte un solo entreno, tu entrenador necesita conocerte: tus carreras, tu historial, tus días libres y tus lesiones. Con eso y con tus datos reales del reloj construye tu plan desde cero."));
      if (!on) card?.remove();
    }
    if (on) {
      const t = document.getElementById("planTit"), o = document.getElementById("planObj");
      if (t) t.textContent = "Tu plan";
      if (o) o.textContent = "Pendiente de la entrevista";
    }
  }
  const rhSP = renderHoy;
  renderHoy = function () { rhSP(); aplicaSinPlan(); };
  const rpSP = renderPlan;
  renderPlan = function () { rpSP(); aplicaSinPlan(); };
  aplicaSinPlan();

  // ---------- Perfil sin piezas simuladas del prototipo ----------
  if (window.SUPABASE) {
    const rpReal = renderPerfil;
    renderPerfil = function () {
      rpReal();
      // Material: el registrado de verdad, no una lista de ejemplo.
      const z = document.getElementById("zapas");
      if (z) {
        const M = P.material || [];
        z.innerHTML = (M.length ? M.map((m) => `<div class="kv"><span><b>${esc(m.nombre || "")}</b><span class="src" style="color:var(--mut)">${esc(m.uso || "")}</span></span><span class="v">${m.km != null ? (+m.km).toLocaleString("es-ES") + " km" : ""}</span></div>`).join("") : '<p class="sm mut">Aún no has registrado material.</p>') + '<button type="button" class="ghost" id="irMaterial" style="width:100%;margin-top:10px">Gestionar mi material</button>';
        const p0 = z.previousElementSibling; if (p0 && p0.tagName === "P") p0.textContent = "Zapatillas, bicis y todo lo que usas para entrenar.";
        document.getElementById("irMaterial").onclick = () => { perTab = "mat"; renderPerfil(); window.scrollTo(0, 0); };
      }
      // Relojes: estado real de la conexión con intervals.icu.
      const mc = document.getElementById("marcas");
      if (mc) {
        const D = window.DATOS_REALES, n = D?.acts?.length || 0, disp = [...new Set((D?.acts || []).map((a) => a.src).filter(Boolean))];
        mc.innerHTML = `<h2>Tus fuentes de datos</h2><div class="brand"><div class="lb" style="background:#e03a3e">i</div><div><b>intervals.icu</b><br><span class="sm mut">${n ? `<span class="dot"></span> Conectado · ${n} entrenos${disp.length ? " de " + esc(disp.slice(0, 3).join(", ")) : ""}` : "Sin datos todavía"}</span></div></div><p class="sm mut" style="margin-top:10px">Tu reloj (Suunto, Garmin, Coros, Polar…) manda los entrenos, el sueño y el pulso a intervals.icu, y la app los lee de ahí cada vez que la abres.</p>${window.SIN_INTERVALS ? window.formIntervals() : ""}
          <div class="brand" style="margin-top:12px"><div class="lb" style="background:#fc4c02">St</div><div><b>Strava, Garmin Connect, Coros…</b><br><span class="sm mut">Conéctalos dentro de intervals.icu y la app recibe todo de ahí, también los km de tus zapatillas y bicis.</span></div><a class="ghost" href="https://intervals.icu/settings" target="_blank" rel="noopener" style="text-decoration:none;padding:10px 14px;border-radius:12px;white-space:nowrap">Abrir</a></div>
          ${(window.RELOJ?.material || []).length ? `<p class="sm mut" style="margin-top:8px">Material recibido: ${(window.RELOJ.material).filter((g) => !g.retirado).map((g) => esc(g.nombre) + (g.km != null ? " " + g.km + " km" : "")).join(" · ")}</p>` : ""}`;
      }
      document.querySelectorAll("#p-reloj > p.sm.mut").forEach((p) => { if (/simulad/i.test(p.textContent)) p.style.display = "none"; });
      // Marca actual: solo si es real.
      const ma = document.getElementById("mActual");
      if (ma) ma.textContent = (P.marcas && P.marcas[P.marcaD]) || "—";
    };
  }

  // ---------- Datos: sin descanso inventado ----------
  if (window.SUPABASE && typeof renderDatos === "function") {
    const rdBase = renderDatos;
    renderDatos = function () {
      rdBase();
      const d = document.getElementById("d-sueno");
      if (!d) return;
      const falta = window.SIN_SALUD && window.SIN_SALUD.length;
      [...d.children].forEach((c) => { if (c.id !== "sinSalud") c.style.display = falta ? "none" : ""; });
      if (falta && !document.getElementById("sinSalud")) d.insertAdjacentHTML("afterbegin", `<div class="card" id="sinSalud" style="text-align:center"><div class="ico-gr">${ICO("reloj",{t:40,g:1.5})}</div><h2 style="margin:6px 0">Aún no hay datos de descanso</h2><p class="sm mut">Faltan al menos 7 noches de ${window.SIN_SALUD.join(", ")} en intervals.icu.</p></div>`);
    };
  }
})();
