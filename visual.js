// Mejoras visuales al estilo de las mejores apps de entrenamiento (Runna, TrainingPeaks…):
// semana en tarjetas por día con deporte, duración, distancia y estado; resumen semanal por deporte;
// chat con cabecera del entrenador y texto con formato (negritas y listas).
{
  const SPI = { run: "🏃", bike: "🚴", swim: "🏊", str: "🏋️", brick: "🔁", rest: "😴" };

  // ---------- Plan: resumen de la semana + tarjetas por día ----------
  const semEl = document.getElementById("semana");
  const resumen = document.createElement("div");
  resumen.id = "semResumen";
  semEl?.before(resumen);

  function pintaSemanaPlan() {
    if (!semEl || window.sinPlan?.()) { resumen.innerHTML = ""; return; }
    const { out } = planSemana(), di = dow(hoy);
    let totMin = 0, totKm = 0, nSes = 0;
    const porSp = {};
    semEl.innerHTML = out.map((s, i) => {
      const d = addD(lunes, i), pas = i < di, esHoy = i === di;
      const desc = s.sp === "rest";
      let km = 0;
      if (!desc && s.min) {
        try { const r = window.resumenSesion ? window.resumenSesion(s) : null; km = r && r.km > 0.2 && s.sp !== "swim" ? r.km : 0; } catch (_) {}
        totMin += s.min; totKm += km; nSes++;
        porSp[s.sp] = (porSp[s.sp] || 0) + s.min;
      }
      const hecho = (typeof hechoDia === "function" ? hechoDia(i, s) : "") || "";
      const meta = desc ? (s.previo ? "" : "Día libre para asimilar") : [fmtMin(s.min), km ? dec(km) + " km" : "", s.z && s.z !== "—" ? s.z : ""].filter(Boolean).join(" · ");
      const estado = hecho || (s.mod ? '<span class="tag chg">Cambiado</span>' : s.motivo && !pas ? '<span class="tag">Ajustado</span>' : "");
      return `<div class="row dia ${desc ? "libre" : ""} ${esHoy ? "hoy" : ""} ${pas ? "pasado" : ""}" style="--c:${SPC[s.sp] || "#b7bcc4"}">
        <div class="d">${DIAS[i]}<small>${d.getDate()}</small></div>
        <div class="cuerpo"><span class="tit"><span class="ico" aria-hidden="true">${SPI[s.sp] || "•"}</span>${esc(desc && !s.previo ? "Descanso" : s.n)}</span>${meta ? `<span class="meta">${esc(meta)}</span>` : ""}${s.dos ? `<span class="meta">+ ${esc(s.dos.n)} · ${fmtMin(s.dos.min)}</span>` : ""}</div>
        <div class="n">${estado}</div></div>`;
    }).join("");
    const orden = ["run", "brick", "bike", "swim", "str"].filter((k) => porSp[k]);
    resumen.innerHTML = nSes ? `<div class="semRes">
      <div><small>Tiempo</small><b>${fmtMin(totMin)}</b></div>
      <div><small>Distancia</small><b>${totKm ? dec(totKm) + " km" : "—"}</b></div>
      <div><small>Sesiones</small><b>${nSes}</b></div></div>
      <div class="semBar">${orden.map((k) => `<i style="flex:${porSp[k]};background:${SPC[k]}" title="${esc(SPORTN[k])}"></i>`).join("")}</div>
      <div class="semLeg">${orden.map((k) => `<span><i style="background:${SPC[k]}"></i>${esc(SPORTN[k])} ${fmtMin(porSp[k])}</span>`).join("")}</div>` : "";
  }
  const rpV = renderPlan;
  renderPlan = function () { rpV(); try { pintaSemanaPlan(); } catch (e) { window.anotaFallo?.("visual-plan", e); } };

  // ---------- Chat: cabecera del entrenador y texto con formato ----------
  const head = document.querySelector("#v-chat .head");
  if (head && !document.getElementById("chatCab")) {
    head.insertAdjacentHTML("afterbegin", `<div id="chatCab"><span class="av">F</span><span><b>Tu entrenador</b><small>Conoce tus entrenos, tu sueño y tus carreras</small></span></div>`);
  }
  const formato = (html) => {
    const i = html.indexOf('<span class="chg">');
    const txt = i >= 0 ? html.slice(0, i) : html, resto = i >= 0 ? html.slice(i) : "";
    return txt
      .replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>")
      .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/^\s*[-*]\s+/gm, "• ")
      .replace(/^\s*---+\s*$/gm, "") + resto;
  };
  const rcV = renderChat;
  renderChat = function () {
    rcV();
    try { document.querySelectorAll("#chatLog .msg.a").forEach((m) => { m.innerHTML = formato(m.innerHTML); }); } catch (e) { window.anotaFallo?.("visual-chat", e); }
  };
}

// ---------- Datos: tarjetas, lista de entrenos y seguridad legible ----------
{
  const SPI = { run: "🏃", bike: "🚴", swim: "🏊", str: "🏋️" };
  const dEnt = document.getElementById("d-entrenos");
  const lista = document.createElement("div");
  lista.id = "actLista";
  dEnt?.prepend(lista);

  function pintaEntrenos() {
    const A = allActs().slice().reverse().slice(0, 60);
    if (!A.length) { lista.innerHTML = `<div class="card" style="text-align:center"><p class="mut">Aún no hay entrenos. Conecta tu reloj a intervals.icu y aparecerán aquí.</p></div>`; return; }
    let html = "", semAct = "";
    A.forEach((a) => {
      const ini = addD(a.f, -dow(a.f)), k = iso(ini);
      if (k !== semAct) {
        semAct = k;
        const S = allActs().filter((x) => x.f >= ini && x.f < addD(ini, 7));
        html += `<div class="actSem"><b>${+ini === +lunes ? "Esta semana" : "Semana del " + ini.getDate() + " " + MESES[ini.getMonth()]}</b><span>${fmtMin(S.reduce((s, x) => s + x.min, 0))} · ${S.length} ${S.length === 1 ? "entreno" : "entrenos"}</span></div>`;
      }
      const datos = [fmtMin(a.min), a.km > 0.1 ? dec(a.km) + " km" : "", a.up > 0 ? "+" + Math.round(a.up) + " m" : "", a.fc ? a.fc + " ppm" : ""].filter(Boolean);
      html += `<div class="act" style="--c:${SPC[a.sp] || "#b7bcc4"}"><span class="ai">${SPI[a.sp] || "•"}</span><span class="ac"><b>${esc(a.nombre || SPORTN[a.sp] || "Entreno")}</b><small>${DIASL[dow(a.f)]} ${a.f.getDate()} ${MESES[a.f.getMonth()]}${a.src ? " · " + esc(a.src) : ""}</small><span class="ad">${datos.map((x) => `<span>${esc(x)}</span>`).join("")}</span></span></div>`;
    });
    lista.innerHTML = html;
  }

  function pintaSeguridad() {
    const el = document.getElementById("segLista");
    if (!el) return;
    const sinSueno = window.SUPABASE && (!window.SIN_SALUD || window.SIN_SALUD.includes("sueño"));
    const filas = seguridad().filter((f) => !(sinSueno && /Sueño/.test(f[0])));
    const E = window.estadoCarga ? estadoCarga() : null;
    if (E && E.tope) filas.unshift(["Tope semanal", `${fmtMin(E.hecho)} hechos esta semana · tope ${fmtMin(E.tope)}`, "ok", "Como mucho un 10 % más que tus semanas recientes"]);
    const R = window.riesgoLesion ? riesgoLesion() : [];
    if (R.length) filas.unshift(["Riesgo de lesión", R.join(", "), R.length >= 2 ? "mal" : "aviso", "Aviso cuando se juntan dos señales"]);
    el.innerHTML = filas.map(([n, v, e, l]) => `<div class="segF ${e}"><div class="sf1"><b>${esc(n)}</b><span class="tag ${e === "ok" ? "ok" : "chg"}">${e === "ok" ? "Bien" : e === "aviso" ? "Aviso" : "Corregido"}</span></div><div class="sf2">${esc(v)}</div><div class="sf3">${esc(l)}</div></div>`).join("");
  }

  const bDesc = document.querySelector('#datSeg [data-k="sueno"]');
  if (bDesc) bDesc.textContent = "Sueño";
  const rdV = renderDatos;
  renderDatos = function () {
    rdV();
    try {
      if (datTab === "entrenos") pintaEntrenos();
      if (datTab === "seg") pintaSeguridad();
      const sem = document.getElementById("semanas");
      if (datTab === "volumen" && sem && sem.lastElementChild) sem.lastElementChild.classList.add("actual");
    } catch (e) { window.anotaFallo?.("visual-datos", e); }
  };
}
