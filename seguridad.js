// Guía científica del entrenador y seguridad ante lesiones.
// 1. GUÍA: las reglas del manual, con su fuente y su nivel de evidencia, van siempre en el contexto del entrenador.
//    Una vez al mes el entrenador revisa en fuentes fiables si algo ha cambiado y lo guarda (P.guia).
// 2. SEGURIDAD en el plan: tope de carga semanal (+10 %), vuelta progresiva tras un parón,
//    modo "No me encuentro al 100 %" y alerta cuando se juntan dolor, mal sueño y carga alta.
{
  const GUIA = `GUÍA CIENTÍFICA DEL ENTRENADOR (base de todas tus decisiones; [S] evidencia sólida, [M] moderada, [O] opinión de expertos. Las de seguridad nunca se relajan; las [O] puedes adaptarlas a lo que aprendas de este atleta. Cuando expliques una decisión, di en pocas palabras en qué te basas):
INTENSIDAD
- [S] Unos 80 % del tiempo en zona suave (Z1-Z2) y el resto repartido entre umbral y alta; es el patrón de los fondistas de élite (Seiler; Stöggl y Sperlich 2015).
- [M] Máximo 2 sesiones de calidad por semana (3 solo en avanzados y bloques cortos) y nunca dos días duros seguidos.
- [S] Zonas por umbral medido: FTP o potencia crítica en bici (Coggan; Jones y Vanhatalo 2017), ritmo umbral o VDOT a pie (Daniels), pulso de umbral (Friel), CSS en natación (nunca por pulso). Revisar umbrales cada 4-6 semanas.
CARGA Y PROGRESIÓN
- [M] Carga semanal: como mucho un 10 % más que sus semanas recientes; la app lo limita sola en el plan. El riesgo sube sobre todo con aumentos bruscos (Nielsen 2014: más del 30 % en principiantes).
- [S] Una sesión de carrera más larga del 110 % de la más larga de los últimos 30 días aumenta el riesgo de lesión (BJSM 2025): la app la recorta.
- [M] Forma (CTL): subir 3-5 puntos por semana, máximo 5-7 durante varias semanas; si se supera, descarga (TrainingPeaks, modelo de Banister).
- [O] Carga aguda/crónica por encima de 1,5 = aviso, no prohibición (Gabbett 2016; muy discutido por Impellizzeri 2020).
- [M] Monotonía por encima de 2 con carga alta: meter un día muy suave (Foster 1998).
- [M] Ciclos de 3 semanas de carga + 1 de descarga (2 + 1 en mayores de 50 o principiantes); la descarga baja el volumen un 30-50 %.
RECUPERACIÓN Y SEÑALES
- [M] Semáforo diario con VFC (media 7 días frente a su rango de 60 días), pulso en reposo (+5 durante 2 días) y sueño (Kiviniemi 2007; AIS). Una señal = misma duración pero suave; dos o más, fiebre, o dolor de 4/10 o que cambia el gesto = descanso o 20-40 min muy suaves.
- [M] Dormir menos de 7 h de media se asocia a más lesiones (Milewski 2014): si pasa, no subir carga esa semana.
- [O] Tras una enfermedad, tantos días suaves como días enfermo. Síntomas por debajo del cuello o fiebre: nada de entrenar. Dolor en el pecho, mareo o palpitaciones raras: parar y médico de inmediato.
- [O] Tras un parón de 7 días o más: la primera semana sin intensidad y volumen subiendo desde lo que de verdad hace ahora, no desde lo que hacía antes.
- [S] La fuerza 2 veces por semana reduce lesiones (Lauersen 2014) y mejora la economía de carrera (Eihara 2022).
PERIODIZACIÓN
- [S] Puesta a punto: bajar el volumen un 41-60 % de forma progresiva manteniendo intensidad y frecuencia, 7-21 días según la distancia (Bosquet 2007).
- [M] Carreras B con mini puesta a punto de 3-5 días; carreras C sin puesta a punto; nada exigente las 2-3 últimas semanas antes de una A larga.
NUTRICIÓN
- [S] Hidratos durante el ejercicio según duración e intensidad (Jeukendrup 2014; ACSM 2016): sesiones suaves de menos de 2 h, nada; 60-90 g/h solo en largas o intensas y entrenando el estómago. Sodio 300-600 mg/h de partida (Armstrong 2021). Cafeína 3-6 mg/kg si ya la ha probado (ISSN, Kerksick 2017).
- [S] Baja disponibilidad de energía (REDs, COI 2023): falta de regla más de 3 meses, fracturas por estrés o bajada de rendimiento con fatiga = parar impacto y médico.
MODALIDADES
- Natación: zonas por CSS, test cada 6-8 semanas, 10-20 % de técnica en cada sesión (40-50 % en novatos), SWOLF, 3-4 sesiones en aguas abiertas antes de una carrera en mar o lago.
- Ultraciclismo: límites de % de FTP según la duración, comer cada 20-30 min (60-90 g/h), plan de sueño y alerta tras 20 h sin dormir.
- Ultra de asfalto: exige experiencia previa, tiradas en días seguidos, tramos andando, nunca antiinflamatorios en carrera.
- Ultra trail: bajadas progresivas desde 10-12 semanas antes, la última bajada larga 10-14 días antes, aviso de altitud por encima de 2.000 m y bloque de calor si hace falta.
- Triatlón: nutrición por segmento, bici con índice de variabilidad ≤ 1,05, entrenar el intestino si hubo problemas digestivos.`;

  P.guia = P.guia && typeof P.guia === "object" ? P.guia : {};
  P.guia.novedades = Array.isArray(P.guia.novedades) ? P.guia.novedades : [];

  const TOOL_GUIA = {
    name: "actualizar_guia",
    description: "Guarda un cambio en la guía científica del entrenador después de comprobarlo en fuentes fiables (revistas revisadas por pares, consensos del COI, ACSM, ISSN, BJSM, IJSPP). Úsala solo en la revisión mensual o si el atleta te enseña una fuente sólida. Si no hay cambios, llámala con tema 'sin cambios'.",
    inputSchema: {
      type: "object",
      properties: {
        tema: { type: "string", description: "Qué regla toca, o 'sin cambios'" },
        cambio: { type: "string", description: "La regla nueva o matizada, en una o dos frases con números" },
        nivel: { type: "string", enum: ["solida", "moderada", "opinion"] },
        fuente: { type: "string", description: "Autor, año y URL" },
      },
      required: ["tema"],
    },
    execute: async (i) => {
      P.guia.revisada = iso(hoy);
      if (i.cambio && !/sin cambios/i.test(i.tema)) {
        P.guia.novedades.push({ fecha: iso(hoy), tema: String(i.tema).slice(0, 80), cambio: String(i.cambio).slice(0, 300), nivel: i.nivel || "moderada", fuente: String(i.fuente || "").slice(0, 200) });
        P.guia.novedades = P.guia.novedades.slice(-15);
      }
      saveP();
      window.subirFicha?.();
      return "Guía actualizada.";
    },
  };
  const sampleG = SAMPLE;
  SAMPLE = (m, o = {}) => sampleG(m, { ...o, tools: [...(o.tools || []), TOOL_GUIA] });

  // ---------- Cálculos de seguridad ----------
  const minDe = (ini, fin) => allActs().filter((a) => a.f >= ini && a.f < fin).reduce((s, a) => s + (a.min || 0), 0);
  let _sk = "", _sv = null;
  function estadoCarga() {
    const A = allActs();
    const k = iso(hoy) + "|" + A.length;
    if (_sk === k) return _sv;
    const sem = [1, 2, 3, 4].map((n) => minDe(addD(lunes, -7 * n), addD(lunes, -7 * (n - 1))));
    const con28 = sem.some((x) => x > 0);
    const ref = Math.max(sem[0], sem.reduce((a, b) => a + b, 0) / 4);
    const antes = A.filter((a) => a.f < lunes);
    const ult = antes.length ? antes[antes.length - 1].f : null;
    const paron = ult ? Math.round((lunes - ult) / 864e5) : 0;
    const hecho = minDe(lunes, hoy);
    _sk = k;
    _sv = { sem, con28, ref, tope: con28 ? Math.max(120, ref * 1.1) : null, paron, vuelta: paron >= 7 && A.length > 0, hecho };
    return _sv;
  }
  window.estadoCarga = estadoCarga;

  const r5 = (x) => Math.max(20, Math.round(x / 5) * 5);
  const suave = (s, f, motivo) => {
    const sp = s.sp === "brick" ? "bike" : s.sp;
    const duro = DURO.test(s.n);
    return { ...s, sp, n: duro || s.sp === "brick" ? easyName(sp) : s.n, z: duro ? "Z1–Z2" : s.z, min: s.sp === "str" ? s.min : r5(s.min * f), motivo };
  };
  const impacto = (s) => s.sp === "run" || s.sp === "brick";

  // Señales que juntas avisan de riesgo de lesión.
  let _rk = "", _rv = [];
  function riesgo() {
    const k = iso(hoy) + "|" + allActs().length + "|" + !!EST.dolor + "|" + (EST.no100 || {}).tipo;
    if (k === _rk) return _rv.slice();
    const sig = [];
    const no = EST.no100 || {};
    if (EST.dolor || no.tipo === "dolor") sig.push("dolor");
    const sinSueno = !window.SUPABASE ? false : !window.SIN_SALUD || window.SIN_SALUD.includes("sueño");
    if (!sinSueno && typeof SUENO !== "undefined" && SUENO.length >= 3 && avg(SUENO.slice(-3)) < 6.5) sig.push("duermes poco");
    try {
      const c = carga(), L = c.ctl.length - 1;
      if (c.ctl[L] > 10 && (c.atl[L] / c.ctl[L] > 1.3 || c.ctl[L] - c.ctl[L - 7] > 7)) sig.push("tu carga ha subido rápido");
    } catch (_) {}
    _rk = k; _rv = sig;
    return sig.slice();
  }
  window.riesgoLesion = riesgo;

  // ---------- El plan con los límites aplicados ----------
  const planG = planSemana;
  planSemana = function () {
    const r = planG.apply(this, arguments);
    if (window.sinPlan?.()) return r;
    const di = dow(hoy), E = estadoCarga(), out = r.out;
    const libre = (s, i) => i >= di && s && !s.race && !s.previo && !s.mod && s.sp !== "rest";
    const yaActivacion = (i) => out[i + 1] && out[i + 1].race;

    // Vuelta tras un parón: primera semana sin intensidad.
    if (E.vuelta) out.forEach((s, i) => { if (libre(s, i) && !yaActivacion(i) && DURO.test(s.n)) out[i] = suave(s, 1, `Vuelta tras ${E.paron} días sin entrenar: esta semana nada de intensidad`); });

    // Tope semanal: lo hecho esta semana + lo que queda ≤ 110 % de tus semanas recientes.
    if (E.tope) {
      const idx = out.map((s, i) => i).filter((i) => libre(out[i], i) && !yaActivacion(i));
      const fijo = out.reduce((a, s, i) => a + (i >= di && !idx.includes(i) ? s.min || 0 : 0), 0);
      const queda = idx.reduce((a, i) => a + out[i].min, 0);
      const cabe = E.tope - E.hecho - fijo;
      if (queda > 0 && queda > cabe) {
        const f = Math.max(0.3, cabe / queda);
        idx.forEach((i) => {
          const s = out[i];
          if (s.sp === "str") return;
          out[i] = { ...s, min: r5(s.min * f), motivo: `Tope de seguridad: esta semana como mucho un 10 % más que tus semanas recientes (${fmtMin(E.tope)} en total)` };
        });
      }
    }

    // "No me encuentro al 100 %".
    const no = EST.no100;
    if (no && no.dia != null) {
      const d0 = no.dia;
      if (no.tipo === "cansado" && out[d0] && libre(out[d0], d0)) out[d0] = suave(out[d0], 0.7, "No te encontrabas al 100 %: misma sesión, más corta y suave");
      if (no.tipo === "enfermo") {
        out.forEach((s, i) => {
          if (i < d0 || !s || s.race) return;
          if (i === d0) out[i] = { sp: "rest", n: "Descanso", min: 0, z: "", motivo: "Enfermo: hoy descanso" };
          else if (i <= d0 + 2 && libre(s, i)) out[i] = suave(s, 0.6, "Después de estar enfermo: días suaves antes de volver a la intensidad");
        });
      }
      if (no.tipo === "dolor") {
        out.forEach((s, i) => {
          if (i < d0 || !s || s.race) return;
          if (i === d0) out[i] = { sp: "rest", n: "Descanso", min: 0, z: "", motivo: "Dolor: hoy descanso" };
          else if (libre(s, i) && impacto(s)) out[i] = { sp: "bike", n: "Bici suave (sin impacto)", min: r5(s.min * 0.8), z: "Z2", motivo: "Dolor: sin impacto hasta que se pase" };
          else if (libre(s, i) && DURO.test(s.n)) out[i] = suave(s, 0.8, "Dolor: sin intensidad hasta que se pase");
        });
      }
    }

    // Riesgo alto (dos señales o más): hoy sin intensidad.
    const R = riesgo();
    if (R.length >= 2 && out[di] && libre(out[di], di) && DURO.test(out[di].n)) out[di] = suave(out[di], 0.8, "Riesgo de lesión: " + R.join(", "));
    // "Lo previsto" en Hoy también respeta los límites.
    if (Array.isArray(r.base)) out.forEach((s, i) => { if (s && !s.mod) r.base[i] = { ...s }; });
    return r;
  };

  // ---------- Pantalla Hoy: botón "No me encuentro al 100 %" y alerta de riesgo ----------
  const fallo = document.getElementById("btnFallo");
  const caja = document.createElement("div");
  caja.id = "no100";
  fallo?.after(caja);
  const alerta = document.createElement("div");
  alerta.id = "alertaRiesgo";
  document.getElementById("hoyHero")?.after(alerta);

  const OPC = [
    ["cansado", "Cansado o he dormido mal", "Hago la sesión más corta y suave."],
    ["enfermo", "Estoy enfermo", "Hoy descanso y los 2 días siguientes, suaves."],
    ["dolor", "Me duele algo", "Hoy descanso y el resto de la semana sin impacto."],
  ];
  let abierto = false;
  function pintaNo100() {
    if (!caja.isConnected) return;
    if (window.sinPlan?.()) { caja.innerHTML = ""; return; }
    const no = EST.no100, di = dow(hoy);
    if (no && no.dia === di) {
      const t = OPC.find((o) => o[0] === no.tipo);
      caja.innerHTML = `<div class="alert calm" style="margin-top:10px"><p class="sm"><b>Hoy: ${esc(t ? t[1].toLowerCase() : "")}.</b> ${esc(t ? t[2] : "")}${no.tipo === "enfermo" ? " Si tienes fiebre o síntomas por debajo del cuello, nada de entrenar. Si notas dolor en el pecho, mareo o palpitaciones raras, para y ve al médico." : no.tipo === "dolor" ? " Si el dolor es de 4 sobre 10 o más, cambia tu forma de moverte o dura más de 2-3 días, que te vea un fisioterapeuta." : ""}</p><button class="link" id="no100Fin">Ya estoy bien: volver al plan</button></div>`;
      caja.querySelector("#no100Fin").onclick = () => { if (no.tipo === "dolor") EST.dolor = false; delete EST.no100; saveE(); abierto = false; renderAll(); };
      return;
    }
    caja.innerHTML = abierto
      ? `<div class="card" style="margin-top:10px"><h3 style="margin:0 0 8px">¿Qué te pasa?</h3>${OPC.map((o) => `<button class="opt" data-k="${o[0]}" style="width:100%"><span class="r"></span><span><b>${o[1]}</b><br><span class="sm mut">${o[2]}</span></span></button>`).join("")}<button class="link" id="no100No">Cancelar</button></div>`
      : `<button class="link" id="no100Si">No me encuentro al 100 %</button>`;
    caja.querySelector("#no100Si")?.addEventListener("click", () => { abierto = true; pintaNo100(); });
    caja.querySelector("#no100No")?.addEventListener("click", () => { abierto = false; pintaNo100(); });
    caja.querySelectorAll(".opt").forEach((b) => b.addEventListener("click", () => {
      EST.no100 = { dia: dow(hoy), tipo: b.dataset.k };
      if (b.dataset.k === "dolor") EST.dolor = true;
      saveE(); abierto = false; renderAll();
    }));
  }
  function pintaAlerta() {
    if (!alerta.isConnected) return;
    const R = window.sinPlan?.() ? [] : riesgo();
    alerta.innerHTML = R.length >= 2
      ? `<div class="alert" style="margin:12px 0"><h3>Ojo: riesgo de lesión</h3><p class="sm" style="margin-top:6px">Se juntan varias señales: ${esc(R.join(", "))}. Hoy nada de intensidad. Si sigue así, te propongo una semana más suave en Plan.</p></div>`
      : "";
  }
  const rhG = renderHoy;
  renderHoy = function () { rhG(); pintaNo100(); pintaAlerta(); };

  // ---------- Contexto del entrenador ----------
  const ctxG = contexto;
  contexto = () => {
    const E = estadoCarga(), R = riesgo(), no = EST.no100;
    const nov = P.guia.novedades.length
      ? `\nACTUALIZACIONES DE LA GUÍA (revisión mensual en fuentes fiables; mandan sobre lo anterior):\n${P.guia.novedades.map((n) => `- [${n.nivel}] ${n.tema}: ${n.cambio} (${n.fuente}, ${n.fecha})`).join("\n")}`
      : "";
    const seg = `SEGURIDAD AHORA MISMO: ${E.tope ? `tope de esta semana ${fmtMin(E.tope)} (110 % de sus semanas recientes; lleva ${fmtMin(E.hecho)} hechos)` : "sin datos de las últimas 4 semanas, no hay tope calculado: sube poco a poco"}.${E.vuelta ? ` Vuelve de un parón de ${E.paron} días: semana sin intensidad.` : ""}${no ? ` Hoy ha marcado "no me encuentro al 100 %": ${no.tipo}.` : ""}${R.length >= 2 ? ` ALERTA DE RIESGO DE LESIÓN: ${R.join(", ")}. No pongas intensidad y propón bajar la semana.` : R.length ? ` Señal a vigilar: ${R.join(", ")}.` : ""} Nunca propongas más de lo que permite el tope, aunque te lo pida.`;
    return `${ctxG()}\n\n${GUIA}${nov}\n\n${seg}`;
  };

  // ---------- Revisión mensual de la guía ----------
  let revisando = false;
  async function revisarGuia() {
    if (revisando || !window.SAMPLE_REAL || P.entrevista !== "hecha") return;
    const ult = P.guia.revisada ? parseIso(P.guia.revisada) : null;
    if (ult && hoy - ult < 30 * 864e5) return;
    revisando = true;
    P.guia.revisada = iso(hoy); // aunque falle, no se reintenta hasta el mes que viene
    saveP();
    try {
      const antes = P.guia.novedades.length;
      const r = await SAMPLE([{ role: "user", content: contexto() + `\n\nREVISIÓN MENSUAL DE LA GUÍA. Busca en internet, solo en fuentes fiables (revistas científicas revisadas por pares, consensos del COI, ACSM, ISSN, BJSM, IJSPP, Sports Medicine, y entrenadores de élite con método publicado), si en los últimos meses se ha publicado algo que cambie o matice alguna regla de la guía científica de arriba, sobre todo en lo que más afecta a este atleta (sus deportes y su próxima carrera). Guarda como mucho 3 cambios con actualizar_guia, cada uno con su fuente y su nivel de evidencia. Nada de blogs ni marcas comerciales. Si no hay nada sólido, llama a actualizar_guia con tema "sin cambios". Después escribe en 1-3 frases qué has cambiado y por qué, o "Guía revisada: sin cambios".` }], { pro: true });
      if (r.text && P.guia.novedades.length > antes) { CHAT.push({ role: "assistant", content: r.text }); CHAT = CHAT.slice(-30); store.set("chat", CHAT); renderAll(); }
    } catch (_) {}
    revisando = false;
  }
  // La revisión ahora es por disciplina y compartida entre atletas (saber.js).
}
// Para revisar desde la consola (y en las pruebas) lo que de verdad usa la app.
window._app = { plan: () => planSemana(), contexto: () => contexto(), perfil: () => P };
