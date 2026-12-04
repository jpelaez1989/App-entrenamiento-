// El entrenador aprende: guarda lo que descubre del atleta (qué le funciona, qué no, cómo
// responde a cada tipo de entreno) y razona siempre con sus entrenos reales y con
// criterios de especialista según la prueba concreta (km y desnivel exactos).
(function () {
  P.aprendizajes = Array.isArray(P.aprendizajes) ? P.aprendizajes : [];
  const AREAS = ["asfalto", "trail", "ultra", "bici", "natacion", "triatlon", "fuerza", "nutricion", "lesiones", "recuperacion", "cabeza", "general"];

  const TOOL_APRENDER = {
    name: "aprender",
    description:
      "Guarda algo que has aprendido de ESTE atleta y que te servirá para entrenarle mejor en el futuro: cómo responde a un tipo de entreno, qué le sienta mal, qué come bien en carrera, ritmos reales que sostiene, señales de fatiga que le avisan, lo que le motiva, conclusiones de una carrera o de un bloque. Úsala cada vez que descubras algo nuevo y útil, sin pedir permiso. Si contradice algo guardado, guarda la versión nueva y di cuál sustituye.",
    inputSchema: {
      type: "object",
      properties: {
        area: { type: "string", enum: AREAS },
        texto: { type: "string", description: "Una frase concreta, con números si los hay" },
        sustituye: { type: "string", description: "Texto (o parte) del aprendizaje antiguo que queda superado, si hay" },
      },
      required: ["area", "texto"],
    },
    execute: async (i) => {
      if (i.sustituye) P.aprendizajes = P.aprendizajes.filter((a) => !a.texto.includes(i.sustituye));
      P.aprendizajes.push({ fecha: iso(hoy), area: AREAS.includes(i.area) ? i.area : "general", texto: String(i.texto).slice(0, 300) });
      P.aprendizajes = P.aprendizajes.slice(-80);
      saveP();
      window.subirFicha?.();
      return "Aprendido y guardado.";
    },
  };


  // Datos oficiales de las carreras, comprobados en internet por el entrenador.
  const TOOL_CARRERA = {
    name: "guardar_datos_carrera",
    description: "Guarda los datos OFICIALES de una carrera del calendario del atleta después de comprobarlos en internet (web oficial, reglamento, ITRA, UTMB, Ironman, federación). Sustituyen a los que metió el atleta si no coinciden.",
    inputSchema: {
      type: "object",
      properties: {
        nombre_en_calendario: { type: "string", description: "Nombre de la carrera tal como está en su calendario" },
        nombre_oficial: { type: "string" },
        fecha: { type: "string", description: "AAAA-MM-DD" },
        hora_salida: { type: "string" },
        km: { type: "number" },
        desnivel_positivo_m: { type: "number" },
        desnivel_negativo_m: { type: "number" },
        nado_m: { type: "number" }, bici_km: { type: "number" }, bici_desnivel_m: { type: "number" }, carrera_km: { type: "number" }, carrera_desnivel_m: { type: "number" },
        tiempo_limite: { type: "string" },
        cortes: { type: "string", description: "Puntos y horas de corte" },
        avituallamientos: { type: "string", description: "Dónde están y qué dan" },
        material_obligatorio: { type: "string" },
        terreno: { type: "string", description: "Tipo de terreno, tramos técnicos, altitud máxima" },
        fuentes: { type: "array", items: { type: "string" }, description: "URLs consultadas" },
        diferencias: { type: "string", description: "Qué no coincidía con lo que metió el atleta" },
      },
      required: ["nombre_en_calendario", "fuentes"],
    },
    execute: async (i) => {
      const q = (s) => String(s || "").toLowerCase();
      const c = P.carreras.find((x) => q(x.nombre) === q(i.nombre_en_calendario)) || P.carreras.find((x) => q(x.nombre).includes(q(i.nombre_en_calendario)) || q(i.nombre_en_calendario).includes(q(x.nombre)));
      if (!c) return "No encuentro esa carrera en su calendario. Usa el nombre exacto.";
      if (i.fecha) c.fecha = i.fecha;
      if (c.dep === "tri" && i.bici_km) c.tri = { nado: i.nado_m || 0, bici: i.bici_km, bdp: i.bici_desnivel_m || 0, carrera: i.carrera_km || 0, cdp: i.carrera_desnivel_m || 0 };
      else if (i.km) { c.km = i.km; c.dplus = i.desnivel_positivo_m || c.dplus || 0; }
      const k = c.dep === "tri" ? catTri(c.tri) : c.km ? categoria(c.dep, c.km, c.dplus) : null;
      if (k) c.dist = k;
      c.oficial = { ...i, comprobado: iso(hoy) };
      saveP();
      setTimeout(() => { try { renderAll(); } catch (_) {} }, 0);
      return `Guardado: ${c.nombre} con datos oficiales. El plan se ha recalculado.`;
    },
  };

  const sampleBase = SAMPLE;
  SAMPLE = (m, o = {}) => sampleBase(m, { ...o, tools: [...(o.tools || []), TOOL_APRENDER, TOOL_CARRERA] });

  const fmt = (d) => `${d.getDate()}/${d.getMonth() + 1}`;
  function resumenReal() {
    const A = allActs().filter((a) => a.f >= addD(hoy, -120));
    if (!A.length) return "Sin entrenos registrados todavía.";
    const ult = A.filter((a) => a.f >= addD(hoy, -21)).map((a) =>
      `${fmt(a.f)} ${SPORTN[a.sp] || a.sp} ${fmtMin(a.min)}${a.km ? ` ${dec(a.km)} km` : ""}${a.up ? ` +${a.up} m` : ""}${a.fc ? ` FC ${a.fc}` : ""}${a.nombre ? ` "${String(a.nombre).slice(0, 40)}"` : ""}`);
    const sem = [];
    for (let k = 7; k >= 0; k--) {
      const ini = addD(lunes, -7 * k), fin = addD(ini, 7);
      const S = A.filter((a) => a.f >= ini && a.f < fin);
      sem.push(`${fmt(ini)}: ${fmtMin(S.reduce((x, a) => x + a.min, 0))}, ${dec(S.filter((a) => a.sp === "run").reduce((x, a) => x + a.km, 0))} km a pie, +${S.reduce((x, a) => x + (a.up || 0), 0)} m`);
    }
    const larga = (sp, dias) => A.filter((a) => a.sp === sp && a.f >= addD(hoy, -dias)).sort((a, b) => b.min - a.min)[0];
    const lr30 = larga("run", 30), lr90 = larga("run", 90), lb90 = larga("bike", 90);
    const desc = (a) => (a ? `${fmtMin(a.min)}, ${dec(a.km)} km, +${a.up} m (${fmt(a.f)})` : "ninguna");
    return `ENTRENOS REALES (fuente: su reloj vía intervals.icu; básate en esto, no en suposiciones):
Últimas 3 semanas:
${ult.join("\n") || "nada"}
Volumen por semana (lunes de inicio): ${sem.join(" | ")}
Tirada a pie más larga: 30 días ${desc(lr30)}; 90 días ${desc(lr90)}. Bici más larga 90 días: ${desc(lb90)}.`;
  }

  function criterioPrueba() {
    const c = activa?.();
    if (!c) return "";
    const e = kmE(c), h = durC(c) / 60;
    let t = `PRUEBA OBJETIVO: ${c.nombre}, ${DEP[c.dep].n}, ${distTxt(c)}${c.km ? ` (≈${Math.round(e)} km-esfuerzo)` : " (faltan km y desnivel exactos: pídeselos)"}, duración estimada ${fmtMin(h * 60)}.`;
    if (esUltra(c)) t += `
Es ULTRAFONDO: entrena como especialista en ultra, no como en una media o un maratón. Prioridades: volumen y tiempo en pies antes que velocidad; tiradas largas por horas y desnivel, no por km; fines de semana con tirada larga y rodaje largo al día siguiente (piernas cansadas); subir andando fuerte con o sin bastones; fuerza excéntrica y técnica de bajada para aguantar el desnivel negativo; desnivel semanal que vaya acercándose al de la carrera; entrenar el estómago con 60-90 g de hidratos por hora y ensayar la comida de carrera; correr de noche con frontal si la prueba lo pide; material obligatorio y chaleco en las tiradas; prevenir rozaduras y ampollas; cabeza para los momentos malos. La intensidad alta ocupa poco: umbral y cuestas cortas para economía, no series de pista.`;
    else if (c.dep === "trail") t += `
Es trail de distancia media: mezcla trabajo de umbral y cuestas con tiradas en montaña que acumulen desnivel parecido al de la carrera; técnica de bajada y fuerza.`;
    else if (c.dep === "tri") t += `
Es TRIATLÓN${c.tri ? ` con natación ${c.tri.nado} m, bici ${c.tri.bici} km (+${c.tri.bdp || 0} m) y carrera ${c.tri.carrera} km (+${c.tri.cdp || 0} m)` : " (faltan las distancias de cada segmento: pídeselas)"}. Reparte el tiempo según lo que más pesa en la carrera y su punto débil; combinados bici + carrera; ritmos de natación por 100 m; si la bici tiene mucho desnivel, trabaja fuerza-resistencia en subida; ensaya la nutrición en la bici.`;
    else if (c.dep === "bici") t += `
Es CICLISMO de ${MODBICI[c.mod || P.modBici || "carretera"]}. ${{ carretera: "Potencia sostenida, umbral, sweet spot y salidas largas; ir a rueda y cambios de ritmo de grupo.", gravel: "Horas en pista, potencia sostenida en terreno irregular, técnica en tierra suelta, comer y beber en marcha, autonomía y material (presiones, mecánica).", mtb: "Esfuerzos explosivos y repetidos en subida (VO2), técnica en sendero y bajadas, fuerza de tronco y brazos, potencia en terreno cambiante." }[c.mod || P.modBici || "carretera"]}`;
    else if (c.dep === "asfalto") t += `
Es asfalto: ritmos precisos por km, series y umbral con ritmos objetivo, tirada larga con bloques a ritmo de carrera en maratón; poco desnivel.`;
    return t;
  }


  const METODO = `METODOLOGÍA POR DISCIPLINA (síguela siempre al proponer o cambiar entrenos):
- MONTAÑA Y TRAIL: NUNCA pongas ritmos por km en terreno con desnivel: dependen de la pendiente, el suelo y la altitud y no significan nada. Prescribe por tiempo (no por km), desnivel positivo de la sesión, pulso por zonas y esfuerzo percibido de 1 a 10. Cuestas: por duración y pendiente (por ejemplo 8 × 3 min al 8-12 %, bajando trotando). En subidas largas, andar fuerte es entrenamiento, no fracaso; con bastones si la carrera los permite. Si conoce su velocidad de ascenso (m/h), úsala como referencia en subidas sostenidas. Bajadas: técnica, cadencia alta y fuerza excéntrica. El desnivel semanal crece poco a poco hacia el de la carrera.
- ULTRAFONDO: tiempo en pies y desnivel acumulado por encima de la velocidad; bloques de fin de semana con tirada larga y rodaje largo al día siguiente; casi todo en zona 1-2; entrenar el estómago (60-90 g/h); ensayar material, noche y gestión de bajones.
- ASFALTO (5K a maratón): aquí sí se usan ritmos por km, calculados de una marca o test reciente y real. Polarizado: 80 % suave, umbral (cruise intervals, tempo) y series de VO2 según la distancia; en maratón, bloques largos a ritmo de carrera dentro de la tirada larga.
- CICLISMO: por vatios (% de FTP) si tiene potenciómetro; si no, por pulso y esfuerzo. Carretera: umbral, sweet spot y salidas largas. Gravel: potencia sostenida en terreno irregular, técnica en tierra y autonomía. MTB: esfuerzos cortos y repetidos en subida, técnica y fuerza.
- NATACIÓN: por ritmo por 100 m respecto a su CSS, con mucha técnica si es novato; en aguas abiertas, orientación y neopreno.
- TRIATLÓN: reparte según el peso de cada segmento y su punto débil; combinados bici + carrera; la carrera a pie siempre se planifica sabiendo que llega con fatiga de la bici.
- FUERZA: 2 sesiones por semana en base, 1 en específico; prioriza excéntricos y unilaterales para montaña.
- NUTRICIÓN DURANTE EL ENTRENO (Jeukendrup 2014; ACSM/AND/DC 2016): depende de duración E intensidad. Suave (Z1-Z2) de menos de 2 h: nada, solo agua y sales si hace calor; suave de 2-3 h: unos 30 g/h; suave de más de 3 h: 30-60 g/h. Intensa de menos de 75 min: nada; de 75 min a 2 h: 30-45 g/h; de 2-3 h: unos 60 g/h; de más de 3 h o carrera larga: 60-90 g/h (glucosa + fructosa, entrenando el estómago antes). Día a día: 3-5 g/kg en días suaves, 5-7 g/kg con 1 h moderada, 6-10 g/kg con 1-3 h, 8-12 g/kg con más de 4 h. Nunca recomiendes geles o 60-90 g/h en sesiones suaves y cortas. Cuando des cantidades, di en una frase en qué te basas.
REGLA DE DATOS: usa solo ritmos, pulsos o vatios que estén confirmados (ver abajo). Si un umbral no está confirmado, prescribe por esfuerzo percibido y pregunta por una marca o un test en vez de inventar números.`;
  function umbralesConfirmados() {
    const S = AUTO.src || {};
    const n = { fcmax: `FC máx ${AUTO.fcmax}`, umbralFc: `FC umbral ${AUTO.umbralFc}`, umbral: `ritmo umbral en llano ${AUTO.umbral}/km`, ftp: `FTP ${AUTO.ftp} W`, css: `natación ${AUTO.css}/100 m` };
    const si = Object.keys(n).filter((k) => S[k]).map((k) => `${n[k]} (${S[k]})`);
    const no = Object.keys(n).filter((k) => !S[k]).map((k) => n[k].split(" ").slice(0, 2).join(" "));
    return `UMBRALES CONFIRMADOS: ${si.join("; ") || "ninguno"}. SIN CONFIRMAR (los números de arriba son de ejemplo, NO los uses): ${no.join(", ") || "ninguno"}.`;
  }

  function carrerasOficiales() {
    const C = (proximas?.() || []);
    if (!C.length) return "";
    const si = C.filter((c) => c.oficial), no = C.filter((c) => !c.oficial);
    return `DATOS OFICIALES DE SUS CARRERAS:\n${si.map((c) => `- ${c.nombre}: ${JSON.stringify(c.oficial).slice(0, 700)}`).join("\n") || "- ninguna comprobada todavía"}${no.length ? `\nSIN COMPROBAR EN INTERNET: ${no.map((c) => c.nombre).join(", ")}. Cuando venga al caso, búscalas con web_search, contrasta con fuentes fiables y guárdalas con guardar_datos_carrera.` : ""}`;
  }

  // Salud femenina: lo que contó en el registro, para entrenarla de verdad como mujer.
  function bloqueMujer() {
    if (P.sexo !== "m") return "";
    const M = P.mujer || {};
    if (!M.etapa) return "ES MUJER y aún no has hablado con ella de su ciclo o etapa vital: pregúntalo con tacto cuando venga al caso.";
    const ET = { ciclo: "ciclo regular", irregular: "ciclo irregular", sin_regla: "MÁS DE 3 MESES SIN REGLA sin embarazo", embarazo: "embarazada", posparto: "posparto", perimenopausia: "perimenopausia", menopausia: "menopausia" };
    let dia = "";
    if (M.fur && M.duracion) {
      const d = Math.floor((hoy - parseIso(M.fur)) / 864e5);
      if (d >= 0) dia = ` Hoy sería aproximadamente el día ${(d % M.duracion) + 1} de un ciclo de ${M.duracion} días (estimación por calendario: decide por cómo se encuentra, no por el calendario).`;
    }
    const s = (k) => (M[k] === "si" ? "sí" : M[k] === "no" ? "no" : "sin responder");
    let t = `ES MUJER. Etapa: ${ET[M.etapa] || M.etapa}.${M.anticonceptivo ? ` Anticonceptivo hormonal: ${M.anticonceptivo}.` : ""}${M.registra ? ` Quiere registrar el ciclo: ${s("registra")}.` : ""}${dia}${M.sintomas?.length ? ` Síntomas que le afectan: ${M.sintomas.join(", ")}.` : ""}${M.etapa === "embarazo" ? ` Semanas: ${M.semanas || "?"}; visto bueno médico: ${s("okMedico")}.` : ""}${M.etapa === "posparto" ? ` Semanas desde el parto: ${M.semanasParto ?? "?"}; parto: ${M.parto || "?"}; suelo pélvico valorado: ${s("suelo")}; lactancia: ${s("lactancia")}.` : ""} Fracturas por estrés: ${s("fractura")}. Anemia o ferritina baja: ${s("ferritina")}. Escapes de orina al correr o saltar: ${s("escapes")}.`;
    const alertas = [];
    if (M.etapa === "sin_regla") alertas.push("La ausencia de regla más de 3 meses puede indicar baja disponibilidad de energía (RED-S): recomiéndale con tacto ver a su médico o ginecóloga, revisa que coma lo suficiente y no subas la carga hasta valorarlo");
    if (M.fractura === "si") alertas.push("Antecedente de fractura por estrés: progresión de impacto prudente y vigila la energía disponible");
    if (M.ferritina === "si") alertas.push("Anemia o ferritina baja: sugiérele analítica de control si hace tiempo de la última");
    if (M.escapes === "si" || (M.etapa === "posparto" && M.suelo !== "si")) alertas.push("Suelo pélvico: recomiéndale fisioterapeuta de suelo pélvico y adapta el impacto");
    if (M.etapa === "embarazo" && M.okMedico !== "si") alertas.push("Sin visto bueno médico no le pongas entrenos: pídele que lo consulte");
    if (M.etapa === "posparto" && (M.semanasParto ?? 0) < 12) alertas.push("Menos de 12 semanas posparto: nada de correr; caminar, suelo pélvico y fuerza suave");
    return t + (alertas.length ? ` A TENER EN CUENTA: ${alertas.join(". ")}.` : "");
  }

  const ctxBase = contexto;
  contexto = () => {
    const ap = P.aprendizajes.length
      ? `LO QUE YA HAS APRENDIDO DE ESTE ATLETA (úsalo siempre y amplíalo con la herramienta aprender):\n${P.aprendizajes.map((a) => `- [${a.area}] ${a.texto} (${a.fecha})`).join("\n")}`
      : "Aún no has guardado aprendizajes de este atleta: cada vez que descubras algo útil sobre él, guárdalo con la herramienta aprender.";
    return `${ctxBase()}

DEPORTES QUE PRACTICA: ${(P.deportes || [P.dep]).map((d) => (window.DEPORTES || {})[d] || d).join(", ")}; principal: ${(window.DEPORTES || {})[P.dep] || P.dep}${(P.deportes || []).includes("bici") || P.dep === "bici" ? `; ciclismo: ${(P.modsBici || [P.modBici || "carretera"]).map((m) => (window.MODS_BICI || {})[m] || m).join(", ")}` : ""}. Planifica pensando en todos: mantén los secundarios y úsalos como entrenamiento cruzado sin restar a su objetivo principal.

${bloqueMujer()}

${METODO}

${umbralesConfirmados()}

${resumenReal()}${window.SIN_SALUD && window.SIN_SALUD.length ? `\nSIN DATOS REALES DE ${window.SIN_SALUD.join(", ").toUpperCase()}: los valores de sueño, variabilidad, pulso en reposo, recuperación y semáforo del contexto son de relleno; no los menciones ni decidas con ellos.` : ""}

${criterioPrueba()}

${carrerasOficiales()}

${ap}

FORMA DE TRABAJAR: eres un entrenador especialista en asfalto, trail, ultrafondo, ciclismo y triatlón hasta Ironman. Decide con sus datos reales de arriba (volumen, tiradas largas, desnivel, pulso, sueño, variabilidad) y con lo que ya has aprendido de él; si un dato no está, dilo y pregúntalo en vez de inventarlo. Cuando compares lo planificado con lo que hizo de verdad, explica la diferencia y ajusta.`;
  };

  let comprobando = false;
  async function comprobarCarreras() {
    if (comprobando || P.entrevista !== "hecha") return;
    const c = (proximas?.() || []).find((x) => !x.oficial && !x.buscada);
    if (!c) return;
    comprobando = true;
    c.buscada = iso(hoy);
    saveP();
    try {
      const r = await SAMPLE([{ role: "user", content: contexto() + `\n\nCOMPRUEBA ESTA CARRERA QUE ACABA DE AÑADIR: ${c.nombre} (${DEP[c.dep].n}, ${distTxt(c)}, ${c.fecha}). Búscala en internet en fuentes fiables, guarda los datos oficiales con guardar_datos_carrera y escríbele en 2-4 frases qué has comprobado, qué no coincidía y qué significa para su preparación.` }], {});
      if (r.text) { CHAT.push({ role: "assistant", content: r.text }); CHAT = CHAT.slice(-30); store.set("chat", CHAT); renderAll(); }
    } catch (_) {}
    comprobando = false;
  }
  document.getElementById("cfForm")?.addEventListener("submit", () => setTimeout(comprobarCarreras, 300));
  setTimeout(comprobarCarreras, 4000);
})();

// Los días de esta semana anteriores a tu plan no muestran sesiones inventadas: muestran lo que hiciste de verdad.
{
  if (window.SUPABASE) {
    if (P.entrevista === "hecha" && !P.planDesde) { P.planDesde = iso(hoy); saveP(); }
    const basePlan = planSemana;
    planSemana = function () {
      const r = basePlan.apply(this, arguments);
      const desde = P.planDesde ? parseIso(P.planDesde) : null;
      r.out = r.out.map((s, i) => {
        const d = addD(lunes, i);
        if (d >= hoy || (desde && d >= desde)) return s;
        // Antes de empezar el plan no se enseña nada: ni sesiones ni entrenos anteriores.
        return { sp: "rest", n: "Antes de tu plan", min: 0, z: "—", previo: true };
      });
      return r;
    };
  }
}

// Cada pantalla se pinta por separado: si una falla, las demás siguen al día.
// Los fallos se guardan en tu ficha (P.diag) para poder revisarlos y corregirlos.
{
  const anota = (donde, e) => {
    try {
      const d = Array.isArray(P.diag) ? P.diag : [];
      const txt = donde + ": " + String((e && e.message) || e).slice(0, 200) + " · " + String((e && e.stack) || "").split("\n").slice(0, 2).join(" ").slice(0, 200);
      if (d.some((x) => x.txt === txt)) return;
      d.push({ t: new Date().toISOString(), v: window.VERSION_APP, ua: navigator.userAgent.slice(0, 120), txt });
      P.diag = d.slice(-10);
      saveP();
    } catch (_) {}
  };
  window.anotaFallo = anota;
  window.addEventListener("error", (e) => { if (window.APP_OK) anota("error", e.error || e.message); });
  window.addEventListener("unhandledrejection", (e) => anota("promesa", e.reason));
  renderAll = function () {
    const pasos = [["hoy", renderHoy], ["nutri", renderNutriHoy], ["plan", renderPlan], ["chat", renderChat], ["sesiones", rellenaSes], ["perfil", renderPerfil]];
    const v = cur();
    if (v === "datos") pasos.push(["datos", renderDatos]);
    if (v === "rutas") pasos.push(["rutas", renderRutas]);
    for (const [n, f] of pasos) { try { f(); } catch (e) { anota(n, e); } }
  };
  renderAll();
}

// El chat siempre se queda en el último mensaje.
{
  const log = document.getElementById("chatLog");
  if (log) {
    const abajo = () => { log.scrollTop = log.scrollHeight; };
    new MutationObserver(abajo).observe(log, { childList: true, subtree: true, characterData: true });
    window.addEventListener("hashchange", () => setTimeout(abajo, 50));
    setTimeout(abajo, 100);
  }
}
