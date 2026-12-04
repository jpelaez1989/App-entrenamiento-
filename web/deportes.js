// Varios deportes por atleta: quien solo corre, quien hace montaña y bici, quien hace de todo.
// P.deportes = todos los que practica; P.dep = el principal (marca la plantilla del plan).
// P.modsBici = especialidades de ciclismo (carretera, gravel, mtb); P.modBici = la principal.
(function () {
  const DEPORTES = { asfalto: "Asfalto", trail: "Trail y montaña", bici: "Ciclismo", natacion: "Natación", tri: "Triatlón" };
  const MODS = { carretera: "Carretera", gravel: "Gravel", mtb: "Montaña (MTB)" };
  window.DEPORTES = DEPORTES;
  window.MODS_BICI = MODS;

  function normaliza(Q) {
    if (!Array.isArray(Q.deportes) || !Q.deportes.length) Q.deportes = [Q.dep || "asfalto"];
    Q.deportes = Q.deportes.filter((d) => DEPORTES[d]);
    if (!Q.deportes.length) Q.deportes = ["asfalto"];
    if (!DEP[Q.dep] || !Q.deportes.includes(Q.dep)) Q.dep = Q.deportes.find((d) => DEP[d]) || "asfalto";
    if (!Array.isArray(Q.modsBici) || !Q.modsBici.length) Q.modsBici = [Q.modBici || "carretera"];
    if (!Q.modsBici.includes(Q.modBici)) Q.modBici = Q.modsBici[0];
    return Q;
  }
  window.normalizaDeportes = normaliza;
  normaliza(P);

  // Elegir deportes (varios) y el principal: se usa en el registro y en el perfil.
  window.selectorDeportes = (Q) => {
    const chip = (g, k, t, on) => `<button type="button" class="chip" data-g="${g}" data-k="${k}" aria-pressed="${!!on}">${esc(t)}</button>`;
    const bici = Q.deportes.includes("bici") || Q.deportes.includes("tri");
    const principales = Q.deportes.filter((d) => DEP[d]);
    return `<label class="f">Deportes que practicas <span class="sm mut">(elige todos los que hagas)</span></label><div class="chips">${Object.entries(DEPORTES).map(([k, v]) => chip("deps", k, v, Q.deportes.includes(k))).join("")}</div>
      ${principales.length > 1 ? `<label class="f">¿Cuál es el principal?</label><div class="chips">${principales.map((k) => chip("dep", k, DEPORTES[k], Q.dep === k)).join("")}</div>` : ""}
      ${bici ? `<label class="f">Ciclismo que haces <span class="sm mut">(puedes elegir varios)</span></label><div class="chips">${Object.entries(MODS).map(([k, v]) => chip("mods", k, v, Q.modsBici.includes(k))).join("")}</div>` : ""}
      ${Q.deportes.length === 1 && Q.deportes[0] === "natacion" ? '<p class="sm mut" style="margin-top:8px">Si solo nadas, el plan de momento se organiza como triatlón sin bici ni carrera: díselo al entrenador y lo adapta.</p>' : ""}`;
  };
  // Aplica un toque en esos chips. Devuelve true si era uno de ellos.
  window.tocaDeportes = (Q, g, k) => {
    if (g === "deps") {
      const n = toggle(Q.deportes, k);
      if (!n.length) return true; // al menos uno
      Q.deportes = n;
    } else if (g === "dep") Q.dep = k;
    else if (g === "mods") {
      const n = toggle(Q.modsBici, k);
      if (!n.length) return true;
      Q.modsBici = n;
      Q.modBici = n[0];
    } else return false;
    if (Q.deportes.length === 1 && Q.deportes[0] === "natacion") Q.dep = "tri";
    normaliza(Q);
    if (Q.deportes.length === 1 && Q.deportes[0] === "natacion") Q.dep = "tri";
    Q.dist = DEP[Q.dep].d[Q.dist] ? Q.dist : Object.keys(DEP[Q.dep].d)[1] || Object.keys(DEP[Q.dep].d)[0];
    return true;
  };

  // ---------- Perfil › Objetivo ----------
  const pd = document.getElementById("pDeporte");
  if (pd) {
    const caja = document.createElement("div");
    caja.id = "pDeportes";
    pd.previousElementSibling?.before(caja);
    pd.previousElementSibling && (pd.previousElementSibling.style.display = "none");
    pd.style.display = "none";
    const pm = document.getElementById("pModW");
    if (pm) pm.style.display = "none";
    caja.addEventListener("click", (e) => {
      const c = e.target.closest(".chip[data-g]");
      if (!c) return;
      if (window.tocaDeportes(P, c.dataset.g, c.dataset.k)) { saveP(); renderAll(); }
    });
    const rp = renderPerfil;
    renderPerfil = function () {
      rp();
      normaliza(P);
      caja.innerHTML = window.selectorDeportes(P);
      const pm2 = document.getElementById("pModW");
      if (pm2) pm2.style.display = "none";
    };
  }

  // ---------- Plan: un hueco para cada deporte secundario ----------
  const planBase = planSemana;
  planSemana = function () {
    const r = planBase();
    const otros = (P.deportes || []).filter((d) => d !== P.dep);
    if (!otros.length || window.sinPlan?.()) return r;
    const suave = (s) => s && !s.race && !s.mod && /suave|regenerativo|Recuperación|Rodaje de fondo/i.test(s.n);
    const usados = new Set();
    for (const d of otros) {
      const alt = d === "bici" && !["bici", "tri"].includes(P.dep) ? { sp: "bike", n: P.modBici === "mtb" ? "Técnica en sendero" : P.modBici === "gravel" ? "Salida por pista suave" : "Bici suave", z: "Z1–Z2" }
        : d === "natacion" && P.dep !== "tri" ? { sp: "swim", n: "Natación técnica", z: "Z2" }
        : (d === "asfalto" || d === "trail") && ["bici"].includes(P.dep) ? { sp: "run", n: d === "trail" ? "Rodaje suave por montaña" : "Rodaje suave", z: "Z2" }
        : null;
      if (!alt) continue;
      let i = r.out.findIndex((s, k) => !usados.has(k) && suave(s) && s.sp !== alt.sp);
      // Sin rodajes suaves libres: se usa la segunda sesión de fuerza, si hay dos.
      if (i < 0) { const f = r.out.map((s, k) => (s && s.sp === "str" && !s.mod && !usados.has(k) ? k : -1)).filter((k) => k >= 0); if (f.length > 1) i = f[1]; }
      if (i < 0) continue;
      usados.add(i);
      r.out[i] = { ...r.out[i], ...alt, ...(r.out[i].sp === "str" ? { min: Math.max(45, r.out[i].min) } : {}), motivo: `Para mantener ${DEPORTES[d].toLowerCase()}, que también practicas` };
    }
    return r;
  };
})();
