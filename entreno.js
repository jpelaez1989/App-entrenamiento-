// Ficha completa de un entreno: al tocar un día se despliega con objetivo, gráfico de intensidad,
// cada paso con ritmo, pulso o vatios, sensaciones, zonas, carga estimada, comida y bebida.
// datos-reales.js mete este código al final del bloque principal de la app.
(function () {
  // ---------- Hidratos durante el entreno según duración E intensidad ----------
  // Base: Jeukendrup 2014 (Sports Med 44:S25) y posición ACSM/AND/Dietitians of Canada 2016.
  // A intensidad suave se usa sobre todo grasa y el glucógeno da de sobra para menos de 2 h:
  // no hace falta comer. Las cantidades altas (60-90 g/h) son para sesiones largas o exigentes.
  const DURO = /series|umbral|tempo|ritmo|vo2|fartlek|test|cuestas|intervalo|competi|sweet|Z3|Z4|Z5/i;
  window.sesionSuave = (s) => !!s && !s.race && s.sp !== "rest" && !DURO.test((s.n || "") + " " + (s.z || ""));
  window.hcHora = function (min, s) {
    const h = (min || 0) / 60, suave = window.sesionSuave(s), carrera = !!(s && s.race);
    let g, txt;
    if (carrera) {
      g = h < 1.25 ? 0 : h < 2 ? 45 : h < 2.5 ? 60 : 80;
      txt = g ? `${g === 80 ? "60–90" : g === 60 ? "60" : "30–60"} g de hidratos por hora, empezando pronto y en tomas pequeñas.` : "En menos de 75 min no hace falta comer: como mucho un enjuague con bebida.";
    } else if (suave) {
      g = h < 2 ? 0 : h < 3 ? 30 : 45;
      txt = g ? `${g === 30 ? "Unos 30" : "30–60"} g de hidratos por hora: a ritmo suave no hace falta más, y sirve para acostumbrar el estómago.` : "No hace falta comer: a intensidad suave usas sobre todo grasa y tu glucógeno da de sobra para menos de 2 h.";
    } else {
      g = h < 1.25 ? 0 : h < 2 ? 40 : h < 3 ? 60 : 75;
      txt = g ? `${g === 40 ? "30–45" : g === 60 ? "Unos 60" : "60–90"} g de hidratos por hora: la intensidad alta gasta glucógeno rápido.` : "No hace falta comer en menos de 75 min, aunque sea intenso.";
    }
    return { g, txt, fuente: "Según Jeukendrup 2014 y la posición del ACSM de 2016: la cantidad depende de la duración y de la intensidad." };
  };

  // ---------- Umbrales reales: lo que cuentas al entrenador > intervals.icu > tus entrenos ----------
  function aplicaUmbrales() {
    const R = window.RELOJ || {}, F = P.fisio || {}, src = (AUTO.src = {});
    const ok = (v) => v != null && v !== "" && !(typeof v === "number" && !isFinite(v));
    // Primero lo que le dijiste al entrenador, luego intervals.icu, luego lo observado.
    const pon = (k, ...ops) => { for (const [v, s] of ops) if (ok(v)) { AUTO[k] = v; src[k] = s; return; } };
    const DIJ = "lo que le dijiste al entrenador", ICU = "tu ajuste en intervals.icu";
    pon("fcmax", [F.fc_max, DIJ], [R.fc_max, ICU], [window.FCMAX_OBS, "el pulso más alto de tus entrenos"]);
    pon("umbralFc", [F.fc_umbral, DIJ], [R.fc_umbral_carrera, ICU]);
    if (AUTO.umbralFc) AUTO.lt1 = Math.round(AUTO.umbralFc * 0.9);
    pon("umbral", [F.ritmo_umbral, DIJ], [R.ritmo_umbral_s_km ? fmtPace(R.ritmo_umbral_s_km) : null, ICU]);
    pon("ftp", [F.ftp, DIJ], [R.ftp, ICU]);
    pon("css", [F.ritmo_nado, DIJ], [R.ritmo_nado_s_100 ? fmtPace(R.ritmo_nado_s_100) : null, ICU]);
    if (window.DATOS_REALES) pon("fcrep", [Math.round(RHR_BASE), "media de tus noches"]);
  }
  window.aplicaUmbrales = aplicaUmbrales;
  aplicaUmbrales();

  const ZN = ["Muy suave", "Suave", "Moderado", "Umbral", "Máximo"];
  const RPE = ["2–3/10", "3–4/10", "5–6/10", "7–8/10", "9/10"];
  const SENS = [
    "Muy fácil. Puedes hablar sin esfuerzo.",
    "Cómodo. Puedes mantener una conversación.",
    "Exigente pero controlado. Frases cortas.",
    "Duro y sostenido. Solo palabras sueltas.",
    "Muy duro. No puedes hablar.",
  ];
  const IFZ = [0.55, 0.68, 0.8, 0.92, 1.05];
  const KMH = [22, 26, 30, 33, 36]; // bici, por zona (estimado)
  const PARA = [
    [/Series|Carrera con series/, "Subir tu VO2máx y tu velocidad: series cortas y duras con recuperación completa."],
    [/umbral|Umbral|Sweet/, "Mejorar tu umbral: el ritmo más rápido que aguantas mucho rato. Es lo que más rinde en carreras largas."],
    [/VO2/, "Subir tu potencia máxima aeróbica con bloques muy intensos."],
    [/Cuestas/, "Fuerza específica de piernas y economía de carrera subiendo, con poco impacto."],
    [/larga|Larga|Salida|fondo/, "Resistencia aeróbica: que tu cuerpo aguante más tiempo gastando menos y quemando más grasa."],
    [/desnivel/, "Acostumbrar piernas y tendones a subir y bajar, a ritmo aeróbico."],
    [/bajada/, "Técnica y confianza en bajada: pasos cortos y rápidos, mirada adelante."],
    [/regenerativo|Recuperación/, "Recuperar: mover las piernas muy suave para asimilar el trabajo de días anteriores."],
    [/Natación técnica/, "Técnica de nado: posición del cuerpo, respiración y agarre, sin fatiga."],
    [/Natación por series/, "Velocidad sostenida en el agua con series de 100 m."],
    [/Combinado/, "Acostumbrar las piernas a correr justo después de la bici, como en el triatlón."],
    [/Fuerza|fuerza|Movilidad/, "Fuerza y estabilidad para prevenir lesiones y ser más eficiente."],
    [/suave|Suave|Rodaje|Bici/, "Base aeróbica: volumen cómodo que sostiene todo lo demás."],
  ];
  const para = (n) => (PARA.find(([r]) => r.test(n)) || [0, ""])[1];
  const zcol = (z) => (z < 0 ? "var(--line)" : ZCOL[z]);
  const deporteDe = (p, s) => (s.sp === "brick" ? (/^Bici|Transición/.test(p.t) ? "bike" : "run") : s.sp);
  // MONTAÑA: el ritmo por km no sirve (depende de la pendiente y del terreno).
  // Se entrena por pulso, sensaciones, tiempo y desnivel.
  const MONTE = /montaña|desnivel|Cuestas|Subidas|bajada|sendero|trail/i;
  const esMontana = (s) => !!s && (s.sp === "run" || s.sp === "brick") && !s.race &&
    (MONTE.test(s.n || "") || (typeof activa === "function" && activa()?.dep === "trail" && !/llano|asfalto|pista|series$/i.test(s.n || "")));
  window.esMontana = esMontana;
  const objBase = objPaso;
  objPaso = function (p, s) {
    if (p.z >= 0 && esMontana(s) && deporteDe(p, s) === "run") {
      const Z = ZONAS[p.z], [a, b] = fcZ(Z[2], Z[3]);
      if (/andando/.test(p.t)) return `Pulso ${a}–${b} ppm · paso corto y constante, con bastones si los usas`;
      if (/Subir/.test(p.t)) return `Pulso ${a}–${b} ppm · si se dispara, anda`;
      if (/Bajar/.test(p.t)) return "Bajando suelto, pasos cortos, sin frenar en seco";
      return `Por pulso ${a}–${b} ppm · en subida anda si hace falta`;
    }
    return objBase(p, s);
  };
  const zonaBase = zonaTxt;
  zonaTxt = function (s) {
    if (esMontana(s)) {
      const z = /Z5/.test(s.z) ? 4 : /Z4/.test(s.z) ? 3 : /Z3/.test(s.z) ? 2 : /Z1(?!–)/.test(s.z) ? 0 : 1;
      const Z = ZONAS[z], [a, b] = fcZ(Z[2], Z[3]);
      return `Por pulso ${a}–${b} · esfuerzo ${RPE[z]} · sin mirar el ritmo`;
    }
    return zonaBase(s);
  };


  // Ritmo medio previsto de un paso (s/km) para estimar distancia de carrera.
  const ritmoPaso = (p) => {
    const u = parsePace(AUTO.umbral) || 300, Z = ZONAS[Math.max(0, p.z)];
    return u * (Z[4] + Z[5]) / 2;
  };
  function estimar(s) {
    const L = plano(pasos(s));
    let km = 0, tss = 0, sec = 0, metros = 0;
    L.forEach((p) => {
      sec += p.sec;
      const sp = deporteDe(p, s), z = p.z < 0 ? 0 : p.z;
      tss += (p.sec / 3600) * (p.z < 0 ? 0.4 : IFZ[z]) ** 2 * 100;
      if (p.m) metros += p.m;
      else if (sp === "run" && p.z >= 0 && !esMontana(s)) km += p.sec / ritmoPaso(p);
      else if (sp === "bike" && p.z >= 0) km += (p.sec / 3600) * KMH[z];
    });
    return { L, km: km + metros / 1000, tss: Math.round(tss), sec, metros };
  }

  function grafico(L) {
    const tot = L.reduce((a, p) => a + p.sec, 0) || 1, W = 340, H = 120;
    let x = 0, g = "";
    L.forEach((p) => {
      const w = (p.sec / tot) * W, h = p.z < 0 ? 14 : 26 + p.z * 22;
      g += `<rect x="${x.toFixed(1)}" y="${H - h}" width="${Math.max(1, w - 1).toFixed(1)}" height="${h}" rx="2" fill="${zcol(p.z)}"/>`;
      x += w;
    });
    const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => `<text x="${(f * W).toFixed(0)}" y="${H + 14}" font-size="10" fill="var(--mut)" text-anchor="${f === 0 ? "start" : f === 1 ? "end" : "middle"}">${Math.round((f * tot) / 60)}'</text>`).join("");
    return `<svg viewBox="0 0 ${W} ${H + 18}" style="width:100%;height:auto;display:block">${g}${marcas}</svg>`;
  }

  function paso(p, s) {
    const sp = deporteDe(p, s), obj = objPaso(p, { ...s, sp: s.sp });
    const extra = p.z >= 0 ? `${ZONAS[p.z][0]} ${ZN[p.z]} · esfuerzo ${RPE[p.z]}${sp === "bike" ? " · cadencia 85–95 rpm" : sp === "run" && p.z >= 3 ? " · zancada corta y rápida" : ""}` : "";
    return `<div class="fp"><i style="background:${zcol(p.z)}"></i><div><b>${esc(p.t)}</b>${obj ? `<div class="fo">${esc(obj)}</div>` : ""}${extra ? `<div class="sm mut">${extra}</div>` : ""}${p.z >= 0 ? `<div class="sm mut">${SENS[p.z]}</div>` : ""}${p.nota && p.z >= 0 ? `<div class="sm">${esc(p.nota)}</div>` : ""}</div><span class="fd">${durTxt(p)}</span></div>`;
  }

  function bloqueMaterial(s) {
    if (!window.materialPara) return "";
    const { usar, faltan } = window.materialPara(s);
    if (!usar.length && !faltan.length) return "";
    const filas = usar.map((m) => {
      const vida = m.vida_km ? Math.round(((m.km || 0) / m.vida_km) * 100) : null;
      return `<div class="fp"><i style="background:var(--ac, #ff6a2b)"></i><div><b>${esc(m.nombre)}</b>${m.uso ? `<div class="sm mut">${esc(m.uso)}</div>` : ""}${vida != null ? `<div class="sm ${vida >= 90 ? "rojo" : "mut"}">${m.km || 0} de ${m.vida_km} km${vida >= 90 ? " · toca cambiarlas pronto" : ""}</div>` : ""}</div></div>`;
    }).join("");
    return `<div class="fbloque"><h3>Material para este entreno</h3>${filas || `<p class="mut">Aún no tienes registrado el material que va con este entreno.</p>`}${faltan.length ? `<p class="sm mut" style="margin-top:8px">Si tienes ${faltan.map((x) => x.toLowerCase()).join(", ")}, díselo al entrenador (o mándale una foto 📷) y te diré cuándo usarlo.</p>` : ""}</div>`;
  }

  function durante(min, s) {
    if (!window.nutricionPara) return "";
    const n = window.nutricionPara(min, s);
    if (!n) return "";
    if (!n.plan.length) return `<p class="sm mut">Objetivo: ${n.objetivo} g de hidratos por hora. Mándale al entrenador fotos de tus geles, barritas o bebidas (📷 en el chat) y te montaré el plan con lo que tienes.</p>`;
    return `<div class="fnut"><div class="sm"><b>Tu plan con lo que tienes</b> · objetivo ${n.objetivo} g/h, total ${n.total} g</div>${n.plan.map((x) => `<div class="fp"><span class="fd">${x.min ? `min ${x.min}` : "todo"}</span><div>${esc(x.txt)}</div></div>`).join("")}</div>`;
  }

  function seccionSesion(s) {
    if (s.sp === "rest") return "";
    const e = estimar(s), L0 = pasos(s), zonasUsadas = [...new Set(e.L.filter((p) => p.z >= 0).map((p) => p.z))].sort();
    const h = e.sec / 3600, HC = window.hcHora(e.sec / 60, s), cho = HC.txt + (HC.g ? "" : " Agua, y sales si hace calor.");
    const liq = h < 0.75 ? "Bebe antes y al terminar." : "500–750 ml por hora con sales si sudas mucho o hace calor.";
    const datos = [
      ["Duración", fmtMin(e.sec / 60)],
      e.km > 0.2 ? ["Distancia aprox.", s.sp === "swim" ? `${e.metros} m` : `${dec(e.km)} km`] : null,
      ["Carga estimada", `${e.tss} TSS`],
      ["Intensidad", zonasUsadas.length ? zonasUsadas.map((z) => ZONAS[z][0]).join(" · ") : "—"],
    ].filter(Boolean);
    return `
      <div class="fdatos">${datos.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join("")}</div>
      ${para(s.n) ? `<div class="fbloque"><h3>Para qué sirve</h3><p>${esc(para(s.n))}</p>${DESC[s.n] || s.d ? `<p class="mut" style="margin-top:6px">${esc(DESC[s.n] || s.d)}</p>` : ""}</div>` : ""}
      <div class="fbloque"><h3>Cómo es la sesión</h3>${grafico(e.L)}<div class="legend" style="margin-top:8px">${zonasUsadas.map((z) => `<span><i style="background:${ZCOL[z]}"></i>${ZONAS[z][0]} ${ZN[z]}</span>`).join("")}</div></div>
      <div class="fbloque"><h3>Paso a paso</h3>${L0.map((p) => (p.rep ? `<div class="frep"><div class="frh">${p.rep} × repeticiones</div>${p.arr.map((q) => paso(q, s)).join("")}</div>` : paso(p, s))).join("")}</div>
      ${zonasUsadas.length && s.sp !== "str" ? `<div class="fbloque"><h3>Tus zonas en esta sesión</h3><table><tr><th>Zona</th><th>Pulso</th><th class="n">${s.sp === "bike" ? "Vatios" : s.sp === "swim" ? "/100 m" : esMontana(s) ? "Esfuerzo" : "Ritmo /km"}</th></tr>${zonasUsadas.map((z) => { const Z = ZONAS[z], [a, b] = fcZ(Z[2], Z[3]); return `<tr><td><b>${Z[0]}</b> ${ZN[z]}</td><td>${a}–${b}</td><td class="n">${esMontana(s) ? RPE[z] : esc(objPaso({ z, t: "" }, s).split(" · ")[0])}</td></tr>`; }).join("")}</table></div>` : ""}
      ${bloqueMaterial({ ...s, min: e.sec / 60 })}
      <div class="fbloque"><h3>Comida y bebida</h3><p><b>Antes:</b> ${h >= 1.5 ? "comida con hidratos 2–3 h antes." : "algo ligero si tienes hambre."}</p>${(() => { const d = durante(e.sec / 60, s); return d.includes("fnut") ? `<p><b>Durante:</b> ${esc(HC.txt)} ${liq}</p>${d}` : `<p><b>Durante:</b> ${cho} ${liq}</p>${d}`; })()}<p class="sm mut">${HC.fuente}</p><p><b>Después:</b> hidratos y 20–30 g de proteína en la primera hora.</p></div>`;
  }

  function fichaEntreno(i) {
    const { out } = planSemana(), s = out[i];
    if (!s || s.previo) return;
    const d = addD(lunes, i), SM = semaforo(), esHoy = i === dow(hoy), pasado = i < dow(hoy);
    const col = s.sp === "rest" ? "#3a3d43" : SPC[s.sp];
    const aviso = esHoy && s.sp !== "rest" && SM.col !== "verde"
      ? `<div class="alert" style="margin-top:14px"><b>${SM.col === "rojo" ? "Hoy, semáforo rojo" : "Hoy, semáforo amarillo"}:</b> ${SM.col === "rojo" ? "mejor descanso o 20–40 min muy suaves." : "haz la misma duración pero todo en Z1–Z2."}</div>` : "";
    let el = document.getElementById("fichaEnt");
    if (!el) {
      el = document.createElement("div");
      el.id = "fichaEnt";
      document.body.appendChild(el);
      el.addEventListener("click", (e) => {
        if (e.target === el || e.target.closest("[data-cerrar]")) cerrar();
        const g = e.target.closest("[data-fg]");
        if (g) { cerrar(); guiar(+g.dataset.fg); }
        const r = e.target.closest("[data-fr]");
        if (r) { cerrar(); try { rellenaSes(); $("zSes").value = r.dataset.fr; aplicaSes(); } catch (_) {} rutTab = "crear"; location.hash = "rutas"; }
        const c = e.target.closest("[data-fc]");
        if (c) { cerrar(); location.hash = "chat"; setTimeout(() => { const inp = $("chatIn"); if (inp) { inp.value = c.dataset.fc; inp.focus(); } }, 300); }
      });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrar(); });
    }
    const nombre = s.sp === "rest" ? "Descanso" : s.n;
    el.innerHTML = `<div class="fhoja" role="dialog" aria-modal="true" aria-label="${esc(nombre)}">
      <div class="fcab" style="background:${col}">
        <button class="fx" data-cerrar aria-label="Cerrar">✕</button>
        <span class="sm" style="opacity:.85">${DIASL[i][0].toUpperCase() + DIASL[i].slice(1)} ${d.getDate()} ${MESES[d.getMonth()]}${s.mod ? " · cambiado" : ""}</span>
        <h2 style="color:#fff;margin:6px 0 2px;font-size:30px">${esc(nombre)}</h2>
        ${s.sp === "rest" ? '<p style="opacity:.9">Día libre para asimilar el trabajo. Caminar o movilidad suave está bien.</p>' : `<p style="opacity:.92">${esc(SPORTN[s.sp])} · ${fmtMin(s.min)} · ${esc(zonaTxt(s))}</p>`}
      </div>
      <div class="fcuerpo">
        ${aviso}
        ${s.motivo ? `<p class="sm mut" style="margin-top:12px">Motivo del cambio: ${esc(s.motivo)}</p>` : ""}
        ${seccionSesion(s)}
        ${s.dos ? `<h2 style="margin-top:24px">Y además: ${esc(s.dos.n)}</h2>${seccionSesion(s.dos)}` : ""}
        <div class="facc">
          ${s.sp !== "rest" && !pasado ? `<button class="acc" data-fg="${i}">Empezar guiado</button>` : ""}
          ${["run", "bike", "brick"].includes(s.sp) ? `<button class="ghost" data-fr="${i}">Crear ruta para este entreno</button>` : ""}
          <button class="ghost" data-fc="Sobre el entreno del ${DIASL[i]} (${esc(nombre)}): ">Preguntar al entrenador</button>
        </div>
      </div></div>`;
    el.classList.add("on");
    document.body.style.overflow = "hidden";
    el.querySelector(".fhoja").scrollTop = 0;
  }
  function cerrar() {
    const el = document.getElementById("fichaEnt");
    if (el) el.classList.remove("on");
    document.body.style.overflow = "";
  }
  window.fichaEntreno = fichaEntreno;
  window.resumenSesion = (s) => { const e = estimar(s); return { ...e, svg: grafico(e.L) }; };

  // Abrir la ficha al tocar un día: tira de días del plan, lista de la semana, semana de Hoy y la sesión de hoy.
  $("planStrip")?.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) fichaEntreno(+b.dataset.i); });
  $("semana")?.addEventListener("click", (e) => { const r = e.target.closest(".row"); if (r) fichaEntreno([...r.parentElement.children].indexOf(r)); });
  $("miniWeek")?.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) fichaEntreno([...b.parentElement.children].indexOf(b)); });
  $("hoyHero")?.addEventListener("click", () => { if (!window.sinPlan?.()) fichaEntreno(dow(hoy)); });
  $("diaDet")?.addEventListener("click", () => fichaEntreno(diaSel));
  try { renderAll(); } catch (_) {}
})();
