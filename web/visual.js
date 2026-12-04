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
