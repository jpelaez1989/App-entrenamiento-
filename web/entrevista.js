// Entrevista inicial del entrenador y ficha del atleta guardada en la nube.
// datos-reales.js mete este código al final del bloque principal de la app,
// así que usa sus variables y funciones (P, saveP, SAMPLE, contexto, CHAT, renderAll…).
(function () {
  if (!window.SUPABASE) return;

  const OPC_DIST = Object.entries(DEP).map(([k, v]) => `${k}: ${Object.keys(v.d).join(", ")}`).join(" | ");

  // ---------- guardar la ficha en la nube ----------
  let tGuardar = null, enSubida = false;
  function subirFicha() {
    if (!window.FICHA_OK) return;
    clearTimeout(tGuardar);
    tGuardar = setTimeout(async () => {
      if (!window.FICHA_OK) return;
      P.actualizado = Date.now();
      enSubida = true;
      saveP();
      enSubida = false;
      try {
        await window.SUPABASE.from("perfiles").upsert({ id: window.USUARIO, ficha: P });
      } catch (_) {}
    }, 400);
  }
  // Cualquier cambio de la ficha (carreras, material, aprendizajes…) se sube a la nube.
  const setBase = store.set.bind(store);
  store.set = (k, v) => { setBase(k, v); if (k === "perfil" && !enSubida && window.FICHA_OK) subirFicha(); };
  window.subirFicha = subirFicha;
  // Cambios hechos a mano en la pantalla de Perfil.
  document.getElementById("v-perfil")?.addEventListener("change", subirFicha);

  // ---------- herramienta guardar_perfil ----------
  const TOOL_PERFIL = {
    name: "guardar_perfil",
    description:
      "Guarda en la ficha del atleta lo que te ha contado (datos personales, objetivo, carreras, disponibilidad, lesiones, material, marcas…). Rellena solo lo que haya dicho o confirmado. El plan de entrenamiento se rehace solo con estos datos. Llámala con entrevista_completa=true cuando ya tengas todo lo necesario.",
    inputSchema: {
      type: "object",
      properties: {
        nombre: { type: "string" },
        sexo: { type: "string", enum: ["h", "m"], description: "h = hombre, m = mujer" },
        nacimiento: { type: "string", description: "AAAA-MM-DD" },
        altura_cm: { type: "number" },
        peso_kg: { type: "number" },
        anos_entrenando: { type: "number", description: "años entrenando resistencia de forma regular" },
        deporte_principal: { type: "string", enum: Object.keys(DEP) },
        especialidad_ciclismo: { type: "string", enum: ["carretera", "gravel", "mtb"], description: "Su especialidad principal de ciclismo" },
        mujer: { type: "object", description: "Solo mujeres: etapa (ciclo, irregular, sin_regla, embarazo, posparto, perimenopausia, menopausia), anticonceptivo, registra (si/no), fur (AAAA-MM-DD), duracion (días), sintomas (lista), semanas, semanasParto, parto, suelo, lactancia, fractura, ferritina, escapes (si/no). Solo lo que haya dicho." },
        deportes: { type: "array", items: { type: "string", enum: ["asfalto", "trail", "bici", "natacion", "tri"] }, description: "TODOS los deportes que practica (sustituye la lista)" },
        especialidades_ciclismo: { type: "array", items: { type: "string", enum: ["carretera", "gravel", "mtb"] }, description: "Todas las modalidades de ciclismo que hace" },
        tipo_objetivo: { type: "string", enum: ["carrera", "marca", "forma"], description: "carrera = preparar carreras; marca = bajar un tiempo o subir potencia; forma = sin objetivo" },
        carrera_principal: {
          type: "object",
          description: `La carrera objetivo principal. Distancias válidas por deporte: ${OPC_DIST}`,
          properties: { nombre: { type: "string" }, fecha: { type: "string", description: "AAAA-MM-DD" }, deporte: { type: "string", enum: Object.keys(DEP) }, distancia: { type: "string" }, objetivo_tiempo: { type: "string" } },
        },
        carreras: {
          type: "array",
          description: "Calendario completo de carreras de la temporada (sustituye al actual).",
          items: {
            type: "object",
            properties: {
              nombre: { type: "string" },
              fecha: { type: "string", description: "AAAA-MM-DD" },
              deporte: { type: "string", enum: Object.keys(DEP) },
              distancia: { type: "string", description: "Categoría (por ejemplo Maratón, 70.3, Ultra 80 a 120 km). Si das km, se calcula sola." },
              km: { type: "number", description: "Kilómetros exactos de la prueba (no triatlón)" },
              modalidad: { type: "string", enum: ["carretera", "gravel", "mtb"], description: "Solo ciclismo" },
              nado_m: { type: "number", description: "Triatlón: metros de natación" },
              bici_km: { type: "number", description: "Triatlón: km de bici" },
              bici_desnivel_m: { type: "number" },
              carrera_km: { type: "number", description: "Triatlón: km de carrera a pie" },
              carrera_desnivel_m: { type: "number" },
              desnivel_m: { type: "number", description: "Desnivel positivo exacto en metros" },
              prioridad: { type: "string", enum: ["A", "B", "C"] },
              objetivo_tiempo: { type: "string" },
              resultado: { type: "string" },
            },
            required: ["nombre", "fecha", "deporte", "prioridad"],
          },
        },
        marca: { type: "object", description: "Si el objetivo es mejorar una marca", properties: { prueba: { type: "string", enum: [...new Set(Object.values(MARCAS_D).flat())] }, objetivo: { type: "string" }, fecha_limite: { type: "string" } } },
        dias_disponibles: { type: "array", items: { type: "integer", minimum: 0, maximum: 6 }, description: "0 = lunes … 6 = domingo" },
        dia_tirada_larga: { type: "integer", minimum: 0, maximum: 6 },
        horas_semana: { type: "number" },
        acceso: { type: "array", items: { type: "string", enum: ACCESO.map((a) => a[0]) } },
        lesiones: { type: "array", items: { type: "string", enum: LESIONES } },
        otras_lesiones: { type: "string", description: "Otras lesiones, operaciones o molestias que no están en la lista, en texto libre. Incluye también las que ya tenía escritas." },
        sudoracion: { type: "string", enum: ["0", "1", "2"], description: "0 poco, 1 normal, 2 mucho" },
        tolera_geles: { type: "string", enum: ["bien", "regular", "mal"] },
        alergias: { type: "string" },
        umbrales: {
          type: "object",
          description: "Valores fisiológicos que el atleta conoce o confirma (de un test, del reloj o de un laboratorio). Mandan sobre los calculados.",
          properties: {
            fc_max: { type: "integer" },
            fc_umbral: { type: "integer", description: "pulso en el umbral de carrera" },
            ritmo_umbral: { type: "string", description: "ritmo umbral de carrera, m:ss por km" },
            ftp: { type: "integer", description: "vatios" },
            ritmo_nado: { type: "string", description: "ritmo umbral de natación (CSS), m:ss por 100 m" },
          },
        },
        notas: { type: "string", description: "Todo lo demás importante para entrenarle: marcas recientes, volumen actual, historial de lesiones, trabajo y horarios, sueño, estrés, preferencias, lo que le gusta y lo que no, ciclo menstrual si aplica. Escribe la ficha completa, no solo lo nuevo." },
        entrevista_completa: { type: "boolean" },
      },
    },
  };

  function guardarPerfil(i) {
    const hechos = [];
    const pon = (k, v, txt) => {
      if (v === undefined || v === null || v === "") return;
      P[k] = v;
      hechos.push(txt);
    };
    pon("nombre", i.nombre, "nombre");
    pon("sexo", i.sexo, "sexo");
    pon("nac", i.nacimiento, "fecha de nacimiento");
    pon("altura", i.altura_cm, "altura");
    pon("peso", i.peso_kg, "peso");
    if (i.anos_entrenando != null) pon("anos", String(i.anos_entrenando < 1 ? 0 : i.anos_entrenando < 3 ? 2 : i.anos_entrenando < 5 ? 4 : 6), "años entrenando");
    pon("dep", i.deporte_principal, "deporte");
    pon("modBici", i.especialidad_ciclismo, "especialidad de ciclismo");
    if (i.mujer && typeof i.mujer === "object") { P.mujer = { ...(P.mujer || {}), ...i.mujer }; hechos.push("salud femenina"); }
    if (Array.isArray(i.deportes) && i.deportes.length) { P.deportes = i.deportes; hechos.push("deportes"); }
    if (Array.isArray(i.especialidades_ciclismo) && i.especialidades_ciclismo.length) { P.modsBici = i.especialidades_ciclismo; hechos.push("ciclismo"); }
    window.normalizaDeportes?.(P);
    pon("tipo", i.tipo_objetivo, "tipo de objetivo");
    const cp = i.carrera_principal;
    if (cp) {
      if (cp.deporte) P.dep = cp.deporte;
      if (cp.distancia && DEP[P.dep]?.d[cp.distancia]) P.dist = cp.distancia;
      if (cp.fecha) P.fecha = cp.fecha;
      if (cp.objetivo_tiempo != null) P.meta = cp.objetivo_tiempo;
      hechos.push("carrera principal");
    }
    if (Array.isArray(i.carreras)) {
      P.carreras = i.carreras.map((c, n) => ({ id: n + 1, nombre: c.nombre, fecha: c.fecha, dep: DEP[c.deporte] ? c.deporte : P.dep, ...(c.modalidad ? { mod: c.modalidad } : {}), ...(c.bici_km ? { tri: { nado: c.nado_m || 0, bici: c.bici_km, bdp: c.bici_desnivel_m || 0, carrera: c.carrera_km || 0, cdp: c.carrera_desnivel_m || 0 } } : {}), dist: (c.bici_km && catTri({ nado: c.nado_m || 0, bici: c.bici_km })) || (c.km && categoria(DEP[c.deporte] ? c.deporte : P.dep, c.km, c.desnivel_m)) || c.distancia, km: c.km || null, dplus: c.desnivel_m || 0, prio: c.prioridad || "B", meta: c.objetivo_tiempo || "", res: c.resultado || "" }));
      hechos.push(`${P.carreras.length} carreras`);
    }
    if (i.marca) {
      if (i.marca.prueba) P.marcaD = i.marca.prueba;
      if (i.marca.objetivo) P.marcaObj = i.marca.objetivo;
      if (i.marca.fecha_limite) P.fechaM = i.marca.fecha_limite;
      hechos.push("marca objetivo");
    }
    if (Array.isArray(i.dias_disponibles) && i.dias_disponibles.length) pon("diasSel", [...new Set(i.dias_disponibles)].sort(), "días");
    pon("largo", i.dia_tirada_larga, "día de tirada larga");
    pon("horas", i.horas_semana, "horas por semana");
    if (Array.isArray(i.acceso)) pon("acceso", i.acceso, "material e instalaciones");
    if (Array.isArray(i.lesiones)) pon("lesiones", i.lesiones, "lesiones");
    if (typeof i.otras_lesiones === "string" && i.otras_lesiones.trim()) P.lesionesOtras = i.otras_lesiones.trim();
    pon("sudor", i.sudoracion, "sudoración");
    pon("geles", i.tolera_geles, "geles");
    pon("alergias", i.alergias, "alergias");
    pon("notas", i.notas, "notas");
    if (i.umbrales && typeof i.umbrales === "object") {
      P.fisio = { ...(P.fisio || {}), ...i.umbrales };
      window.aplicaUmbrales?.();
      hechos.push("umbrales (zonas y ritmos recalculados)");
    }
    if (i.entrevista_completa) {
      P.entrevista = "hecha";
      P.planDesde = iso(hoy);
      window.ENTREVISTA_PENDIENTE = false;
      // Hoy ya habéis hablado: el seguimiento diario empieza mañana.
      const E = store.get("chequeos", {});
      E.manana = iso(hoy);
      store.set("chequeos", E);
      hechos.push("entrevista completada");
    }
    P.real = 1;
    subirFicha();
    setTimeout(() => {
      try {
        renderAll();
        pintaAviso();
      } catch (_) {}
    }, 0);
    return hechos.length ? "Guardado en la ficha: " + hechos.join(", ") + ". El plan se ha recalculado." : "No había nada nuevo que guardar.";
  }

  // Todas las llamadas al entrenador llevan también la herramienta de la ficha.
  if (SAMPLE) {
    const base = SAMPLE;
    SAMPLE = (h, o = {}) => base(h, { ...o, tools: [...(o.tools || []), { ...TOOL_PERFIL, execute: guardarPerfil }] });
  }

  // ---------- instrucciones para el entrenador ----------
  const ENTREVISTA = `

ENTREVISTA INICIAL PENDIENTE. Todavía no conoces bien a este atleta: los datos de perfil y el plan de arriba son PROVISIONALES y pueden ser de ejemplo. No cambies entrenos ni des el plan por bueno hasta terminar la entrevista.
Es vuestra PRIMERA REUNIÓN: no le conoces de nada. No le preguntes qué tal ha dormido ni le hables del entreno de hoy ni de su recuperación; eso será el seguimiento diario cuando ya tenga plan. Hazla como un entrenador de verdad en la primera reunión: por bloques, máximo 3 preguntas por mensaje, y comenta brevemente cada respuesta antes de seguir. Usa lo que ya ves en sus datos del reloj (entrenos de los últimos meses, sueño, pulso, variabilidad) para preguntar con criterio y confirmar en vez de preguntar lo obvio.
El atleta ya rellenó un REGISTRO con sus datos básicos (ver ficha de arriba): no vuelvas a preguntarlos; solo confírmalos si algo no cuadra con sus datos del reloj. Bloques, en este orden (sáltate lo que ya esté en el registro):
1. Quién es: nombre, edad o fecha de nacimiento, sexo, altura y peso.
2. Historial: años entrenando, deportes que hace y cuánto entrena ahora (horas o km por semana), su sesión más larga reciente. Si hace montaña o ultras: la prueba más larga que ha terminado (km, desnivel y horas), cuántas horas seguidas aguanta hoy, si ha corrido de noche, si usa bastones y cómo le fue comiendo en carreras largas.
3. Objetivos: carreras de la temporada con fecha, KILÓMETROS EXACTOS y DESNIVEL POSITIVO EXACTO (nunca rangos; en triatlón, metros de natación y km y desnivel de bici y de carrera; en ciclismo, si es carretera, gravel o montaña), prioridad (A principal, B, C) y tiempo que busca. Busca cada carrera en internet (web oficial o reglamento) y confírmale los datos oficiales; guárdalos con guardar_datos_carrera; o si quiere mejorar una marca o solo estar en forma.
4. Marcas y niveles: últimos tiempos en 5K, 10K, media o maratón, ritmo o pulso de umbral si lo sabe, pulso máximo, FTP en bici, 100 m nadando. Guarda los valores que conozca en guardar_perfil.umbrales: con ellos se calculan todas sus zonas y ritmos.
5. Disponibilidad: qué días puede entrenar, cuántas horas a la semana, qué día prefiere para la tirada larga, horario (mañana o tarde) y si puede hacer dobles.
6. Salud: lesiones actuales y pasadas, molestias, si tiene alguna condición médica o toma medicación relevante.
7. Medios y material: piscina, rodillo, gimnasio, montaña o pista cerca, potenciómetro, y qué zapatillas, bicis y material usa (guárdalo con guardar_material). Dile que puede mandarte fotos de su material y de la comida deportiva que compra.
8. Vida: trabajo y horarios, sueño, estrés, y cómo se lleva con geles, comidas en carrera y alergias. Si es mujer: en el registro ya contestó sobre su etapa, ciclo, anticonceptivo, síntomas, fracturas, ferritina y suelo pélvico (ver arriba); con tacto, profundiza solo en lo que falte o en lo que sea importante para su entrenamiento.
9. Preferencias: qué le motiva, qué entrenos le gustan o le aburren, si quiere fuerza.
Después de cada bloque que te conteste, guarda lo nuevo con guardar_perfil (en "notas" escribe la ficha completa acumulada). Al final, llama a guardar_perfil con entrevista_completa=true y preséntale SU PLAN construido desde cero con lo que te ha contado: cómo se organiza la temporada por bloques hasta cada carrera, cómo será su semana tipo (qué día cada cosa y por qué) y qué es lo más importante de las próximas 4 semanas. Dile que lo tiene en Plan y que a partir de mañana le escribirás cada día para ver cómo está y ajustar. Pregúntale si está de acuerdo.`;
  const SIEMPRE = `

LA ENTREVISTA INICIAL YA ESTÁ HECHA: no la repitas ni vuelvas a preguntar lo que ya está en la ficha. Si falta un dato concreto, pregúntalo en una sola frase cuando venga al caso.
Si el atleta te cuenta algo que cambia su ficha (nueva carrera, cambio de objetivo, de días disponibles, una lesión, etc.), guárdalo con guardar_perfil para que el plan se rehaga.`;
  const contextoBase = contexto;
  contexto = () => contextoBase() + (P.entrevista === "hecha" ? SIEMPRE : ENTREVISTA);

  // ---------- aviso en Hoy y arranque de la entrevista ----------
  function pintaAviso() {
    let a = document.getElementById("avisoEntrevista");
    if (P.entrevista === "hecha") {
      a?.remove();
      return;
    }
    if (!a) {
      a = document.createElement("a");
      a.id = "avisoEntrevista";
      a.href = "#chat";
      a.dataset.v = "chat";
      a.className = "card";
      a.style.cssText = "display:block;text-decoration:none;color:inherit;border:2px solid var(--acc,#ff5a1f);margin:0 0 18px";
      a.innerHTML =
        '<strong>Tu entrenador necesita conocerte</strong><p class="sm mut" style="margin:6px 0 0">Antes de darte el plan definitivo te hará unas preguntas sobre tus objetivos, carreras, días libres y lesiones. Toca aquí para empezar.</p>';
      const hoyV = document.getElementById("v-hoy");
      const head = hoyV?.querySelector(".head");
      if (head) head.after(a);
      else hoyV?.prepend(a);
    }
  }
  pintaAviso();

  async function empezarEntrevista() {
    if (P.entrevista === "hecha" || !SAMPLE || CHAT.some((m) => m.entrevista2)) return;
    if (window.registroPendiente?.()) return; // primero el registro de datos
    // Primera reunión: el chat empieza limpio, sin saludos de mañana anteriores.
    CHAT = [];
    store.set("chat", CHAT);
    try {
      const r = await SAMPLE(
        [{ role: "user", content: contexto() + "\n\nEMPIEZA AHORA LA ENTREVISTA. Es la primera vez que habláis. Escribe tú primero: preséntate como su entrenador, dile que vais a construir su plan desde cero a partir de lo que te cuente y de su historial de entrenos, que primero quieres conocerle bien y que serán unas preguntas por bloques. No menciones el sueño de anoche, la recuperación ni el entreno de hoy. Ya ha rellenado el registro (nombre, edad, altura, peso, años entrenando, deporte, objetivo, días, horas, lesiones y carreras): salúdale por su nombre, resume en una frase lo que ya sabes de él y de sus entrenos recientes, y empieza por lo que falta, sin volver a preguntar lo del registro." }],
        {},
      );
      if (!r.text) return;
      CHAT.push({ role: "assistant", content: r.text, entrevista2: true });
      CHAT = CHAT.slice(-30);
      store.set("chat", CHAT);
      renderAll();
    } catch (_) {}
  }
  window.empezarEntrevista = empezarEntrevista;
  empezarEntrevista();

  // ---------- empezar de cero ----------
  // Borra tus datos personales (ficha, chat, respuestas, material) y la app te trata como nuevo.
  // Los entrenos y las noches del reloj se quedan: vienen de intervals.icu.
  const tu = document.getElementById("p-tu");
  if (tu && !document.getElementById("cardCero")) {
    const c = document.createElement("div");
    c.className = "card";
    c.id = "cardCero";
    c.innerHTML = '<h2>Empezar de cero</h2><p class="sm mut" style="margin-bottom:10px">Borra tu ficha, tus carreras, el chat, tus respuestas, tu material y lo que ha aprendido el entrenador. Tus entrenos y tus noches del reloj se quedan. Después el entrenador te conocerá como a un atleta nuevo.</p><button type="button" class="ghost" id="btnCero" style="width:100%;color:var(--bad,#d93a2b)">Borrar mis datos y empezar de cero</button><p class="sm" id="msgCero" style="margin-top:8px"></p>';
    tu.appendChild(c);
    let armado = false;
    document.getElementById("btnCero").addEventListener("click", async (e) => {
      const b = e.currentTarget, m = document.getElementById("msgCero");
      if (!armado) { armado = true; b.textContent = "Toca otra vez para borrarlo todo"; setTimeout(() => { armado = false; b.textContent = "Borrar mis datos y empezar de cero"; }, 6000); return; }
      b.disabled = true; m.textContent = "Borrando…";
      window.FICHA_OK = false; // que nada vuelva a subir la ficha vieja
      clearTimeout(tGuardar);
      try {
        const S = window.SUPABASE, U = window.USUARIO, ahora = Date.now();
        for (const tabla of ["sensaciones", "valoraciones", "material", "ciclo"]) {
          const { error } = await S.from(tabla).delete().eq("usuario", U);
          if (error) throw error;
        }
        const { error } = await S.from("perfiles").upsert({ id: U, ficha: { solo_reinicio: true, reiniciado: ahora, actualizado: ahora } });
        if (error) throw error;
        Object.keys(localStorage).filter((k) => k.startsWith("fondo3.")).forEach((k) => localStorage.removeItem(k));
        m.textContent = "Hecho. Empezando de nuevo…";
        setTimeout(() => { location.hash = ""; location.reload(); }, 800);
      } catch (err) {
        window.FICHA_OK = true;
        m.textContent = "No se pudo borrar: " + (err.message || err);
        b.disabled = false;
      }
    });
  }
})();
