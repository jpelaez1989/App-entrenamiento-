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

  const sampleBase = SAMPLE;
  SAMPLE = (m, o = {}) => sampleBase(m, { ...o, tools: [...(o.tools || []), TOOL_APRENDER] });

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

  const ctxBase = contexto;
  contexto = () => {
    const ap = P.aprendizajes.length
      ? `LO QUE YA HAS APRENDIDO DE ESTE ATLETA (úsalo siempre y amplíalo con la herramienta aprender):\n${P.aprendizajes.map((a) => `- [${a.area}] ${a.texto} (${a.fecha})`).join("\n")}`
      : "Aún no has guardado aprendizajes de este atleta: cada vez que descubras algo útil sobre él, guárdalo con la herramienta aprender.";
    return `${ctxBase()}

${resumenReal()}

${criterioPrueba()}

${ap}

FORMA DE TRABAJAR: eres un entrenador especialista en asfalto, trail, ultrafondo, ciclismo y triatlón hasta Ironman. Decide con sus datos reales de arriba (volumen, tiradas largas, desnivel, pulso, sueño, variabilidad) y con lo que ya has aprendido de él; si un dato no está, dilo y pregúntalo en vez de inventarlo. Cuando compares lo planificado con lo que hizo de verdad, explica la diferencia y ajusta.`;
  };
})();
