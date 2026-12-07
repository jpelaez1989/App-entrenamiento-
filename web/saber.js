// Saber compartido de Noa (tabla noa_saber): lo que aprende de fuentes científicas, disciplina a disciplina,
// y lo que aprende de la experiencia con TODOS los atletas de Fondo, siempre sin datos personales.
// Cada disciplina se revisa en internet cada 30 días; el primero que abre la app hace la que toque.
{
  const sb = window.SUPABASE;
  const DISC = {
    trail: "trail y carreras de montaña",
    ultra: "ultrafondo (trail y asfalto de más de 42 km)",
    asfalto: "carrera en asfalto de 5K a maratón",
    ciclismo: "ciclismo de carretera, gravel y MTB",
    natacion: "natación en piscina y aguas abiertas",
    triatlon: "triatlón de sprint a Ironman",
    fuerza: "fuerza y pliometría para deportes de resistencia",
    nutricion: "nutrición e hidratación en entreno y carrera",
    recuperacion: "recuperación, sueño, VFC, carga y prevención de lesiones",
  };
  let SABER = [];
  const cargar = async () => {
    if (!sb) return;
    const { data } = await sb.from("noa_saber").select("creado,disciplina,tipo,texto,nivel,fuente,autor").order("creado", { ascending: false }).limit(400);
    if (Array.isArray(data)) SABER = data;
  };

  const TOOL = {
    name: "guardar_saber",
    description:
      "Guarda conocimiento en el SABER COMPARTIDO de Noa, que usan todos los atletas de Fondo. tipo 'guia': una regla o novedad de una fuente fiable (estudio revisado por pares, consenso, entrenador de élite con método publicado), con autor, año y URL. tipo 'experiencia': una lección GENERAL y ANÓNIMA sacada de lo que has visto con este atleta (por ejemplo 'en trail de 40-50 km, subir la tirada más de 20 min por semana tras una lesión de tobillo dio molestias'). En 'experiencia' NUNCA pongas nombres, correos, fechas exactas, lugares, carreras concretas ni datos de salud que identifiquen a nadie.",
    inputSchema: {
      type: "object",
      properties: {
        disciplina: { type: "string", enum: Object.keys(DISC) },
        tipo: { type: "string", enum: ["guia", "experiencia"] },
        texto: { type: "string", description: "Una o dos frases concretas, con números si los hay" },
        nivel: { type: "string", enum: ["solida", "moderada", "opinion"] },
        fuente: { type: "string", description: "Autor, año y URL (obligatorio en 'guia')" },
      },
      required: ["disciplina", "tipo", "texto"],
    },
    execute: async (i) => {
      if (!sb) return "Sin conexión.";
      if (i.tipo === "guia" && !i.fuente) return "Falta la fuente: en 'guia' es obligatoria.";
      const fila = { disciplina: DISC[i.disciplina] ? i.disciplina : "recuperacion", tipo: i.tipo === "guia" ? "guia" : "experiencia", texto: String(i.texto).slice(0, 600), nivel: i.nivel || null, fuente: i.fuente ? String(i.fuente).slice(0, 300) : null };
      const { error } = await sb.from("noa_saber").insert(fila);
      if (error) return "No se ha podido guardar: " + error.message;
      SABER.unshift({ ...fila, creado: new Date().toISOString(), autor: window.USUARIO });
      return "Guardado en el saber compartido.";
    },
  };
  const sampleS = SAMPLE;
  SAMPLE = (m, o = {}) => sampleS(m, { ...o, tools: [...(o.tools || []), TOOL] });

  // Disciplinas que importan a este atleta, primero.
  const mias = () => {
    const d = new Set([P.dep, ...(P.deportes || [])]);
    const r = new Set(["fuerza", "nutricion", "recuperacion"]);
    if (d.has("trail")) { r.add("trail"); r.add("ultra"); }
    if (d.has("asfalto")) r.add("asfalto");
    if (d.has("bici")) r.add("ciclismo");
    if (d.has("tri")) { r.add("triatlon"); r.add("natacion"); r.add("ciclismo"); }
    if (d.has("natacion")) r.add("natacion");
    if ((proximas?.() || []).some((c) => esUltra(c))) r.add("ultra");
    return r;
  };

  const ctxS = contexto;
  contexto = () => {
    const base = ctxS();
    const M = mias();
    const g = SABER.filter((s) => s.tipo === "guia").sort((a, b) => (M.has(b.disciplina) ? 1 : 0) - (M.has(a.disciplina) ? 1 : 0)).slice(0, 45);
    const e = SABER.filter((s) => s.tipo === "experiencia").sort((a, b) => (M.has(b.disciplina) ? 1 : 0) - (M.has(a.disciplina) ? 1 : 0)).slice(0, 30);
    const f = (s) => `- [${s.disciplina}${s.nivel ? ", " + s.nivel : ""}] ${s.texto}${s.fuente ? ` (${s.fuente})` : ""}`;
    return `${base}

SABER COMPARTIDO DE NOA (actualizado por disciplina en fuentes fiables; prevalece sobre la guía de arriba si la matiza):
${g.map(f).join("\n") || "- todavía vacío"}

EXPERIENCIA CON OTROS ATLETAS DE FONDO (anónima; úsala como pista, nunca como regla, y nunca digas de quién viene):
${e.map((s) => `- [${s.disciplina}] ${s.texto}`).join("\n") || "- todavía vacía"}

APRENDER PARA TODOS: cuando descubras con este atleta algo que sirva en general, guárdalo además con guardar_saber (tipo experiencia, anónimo).`;
  };

  // Revisión por disciplina: cada una cada 30 días; hasta 3 seguidas por apertura para ponerse al día.
  let revisando = false;
  async function revisar() {
    if (revisando || !sb || !window.SAMPLE_REAL || P.entrevista !== "hecha") return;
    revisando = true;
    try {
      await cargar();
      const ult = {};
      SABER.filter((s) => s.tipo === "revision").forEach((s) => { if (!ult[s.disciplina] || s.creado > ult[s.disciplina]) ult[s.disciplina] = s.creado; });
      const M = mias();
      const toca = Object.keys(DISC)
        .filter((k) => !ult[k] || Date.now() - Date.parse(ult[k]) > 30 * 864e5)
        .sort((a, b) => (M.has(b) ? 1 : 0) - (M.has(a) ? 1 : 0) || String(ult[a] || "").localeCompare(String(ult[b] || "")));
      for (const k of toca.slice(0, 3)) {
        // Se marca antes de empezar para que otro móvil no repita la misma a la vez.
        const { error } = await sb.from("noa_saber").insert({ disciplina: k, tipo: "revision", texto: "Revisión empezada" });
        if (error) break;
        const ya = SABER.filter((s) => s.tipo === "guia" && s.disciplina === k).slice(0, 25).map((s) => "- " + s.texto).join("\n");
        await SAMPLE([{ role: "user", content: contexto() + `\n\nREVISIÓN MENSUAL DE LA GUÍA · DISCIPLINA: ${DISC[k].toUpperCase()}.
Eres un entrenador que quiere ser el mejor del mundo en esta disciplina. Busca en internet lo más útil y reciente (últimos 2-3 años) SOLO en fuentes fiables: revistas revisadas por pares (Sports Medicine, BJSM, IJSPP, MSSE, JSCR, Frontiers in Physiology), consensos (COI, ACSM, ISSN, UCI, World Triathlon) y entrenadores o centros de élite con método publicado.
Lo que ya sabes de esta disciplina (no lo repitas, solo amplíalo o corrígelo):
${ya || "- nada todavía"}
Guarda con guardar_saber (tipo guia, disciplina ${k}) entre 2 y 5 hallazgos prácticos que cambien cómo entrenas: cada uno con números concretos, nivel de evidencia y fuente (autor, año, URL). Si algo de la guía científica de arriba ha quedado superado, dilo en el texto. Al final responde con una línea: "Revisado ${k}: N novedades".` }], { pro: true });
      }
      await cargar();
    } catch (e) { window.anotaFallo?.("saber", e); }
    revisando = false;
  }
  cargar().then(() => setTimeout(revisar, 12000));
}
