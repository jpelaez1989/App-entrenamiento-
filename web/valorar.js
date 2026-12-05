// Valorar un entreno: "¿Cómo ha ido?" (esfuerzo de 1 a 10, sensaciones, molestias y una nota).
// Se abre desde el aviso al móvil (#valorar=<id de intervals>) o desde "Entrenamientos completados" en Hoy.
// Lo guarda en valoraciones, lo manda a intervals.icu (esfuerzo y sensación) y se lo cuenta a Noa para ajustar el plan.
{
  const SB = window.SUPABASE;
  window.VALORACIONES = [];
  const RPE_TXT = ["", "Muy muy suave", "Muy suave", "Suave", "Cómodo", "Algo exigente", "Exigente", "Duro", "Muy duro", "Casi al máximo", "Al máximo"];
  const SENS = [["genial", "Genial", 1], ["bien", "Bien", 2], ["normal", "Normal", 3], ["mal", "Mal", 4], ["muy mal", "Muy mal", 5]];
  const ZONAS_M = ["Ninguna", "Pie / tobillo", "Gemelo / Aquiles", "Rodilla", "Cadera", "Isquios", "Cuádriceps", "Espalda", "Otra"];

  async function cargarVal() {
    try {
      const { data } = await SB.from("valoraciones").select("fecha,actividad,rpe,sensaciones,molestia,nota,creado").gte("fecha", iso(addD(hoy, -21))).order("creado");
      window.VALORACIONES = data || [];
    } catch (_) {}
  }
  const valDe = (a) => window.VALORACIONES.filter((v) => (a.uid ? v.actividad === a.uid : !v.actividad && v.fecha === iso(a.f))).pop();

  const el = document.createElement("div");
  el.id = "fichaVal";
  document.body.appendChild(el);
  const cerrarV = () => { el.classList.remove("on"); document.body.style.overflow = ""; };
  el.addEventListener("click", (e) => { if (e.target === el || e.target.closest("[data-cerrar]")) cerrarV(); });

  function abrirVal(a) {
    if (!a) return;
    const t = window.tipoAct(a), prev = valDe(a) || {};
    const sel = { rpe: prev.rpe || null, sens: prev.sensaciones || null, mol: new Set(String(prev.molestia || "").split(", ").filter(Boolean)) };
    const fecha = a.f.getDate() + " " + MESES[a.f.getMonth()];
    el.innerHTML = `<div class="fhoja" role="dialog" aria-modal="true" aria-label="¿Cómo ha ido?">
      <div class="fcab" style="background:var(--ink)">
        <button class="fx" data-cerrar aria-label="Cerrar">✕</button>
        <small style="opacity:.75">${esc(fecha)}</small>
        <h2 style="margin:4px 0 6px">¿Cómo ha ido?</h2>
        <div class="val-act">${ICOB(t.ic)}<span><b>${esc(t.n)}</b><small>${esc(window.datosAct(a))}${a.fc ? " · " + a.fc + " ppm" : ""}</small></span></div>
      </div>
      <div class="fcuerpo">
        <div class="fbloque"><h3>Esfuerzo percibido</h3>
          <div class="val-rpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button type="button" data-rpe="${n}" style="--h:${130 - n * 13}">${n}</button>`).join("")}</div>
          <p class="val-rpet mut" id="valRpeT">${sel.rpe ? esc(sel.rpe + "/10 · " + RPE_TXT[sel.rpe]) : "1 = paseo · 10 = a tope"}</p>
        </div>
        <div class="fbloque"><h3>Sensaciones</h3>
          <div class="val-chips" data-grupo="sens">${SENS.map(([k, n]) => `<button type="button" data-sens="${k}">${n}</button>`).join("")}</div>
        </div>
        <div class="fbloque"><h3>¿Alguna molestia?</h3>
          <div class="val-chips" data-grupo="mol">${ZONAS_M.map((n) => `<button type="button" data-mol="${n}">${n}</button>`).join("")}</div>
          <textarea id="valNota" rows="2" placeholder="Algo más para Noa (opcional)">${esc(prev.nota || "")}</textarea>
        </div>
        <div class="facc"><button class="acc" type="button" id="valOk" disabled>Guardar y que Noa ajuste el plan</button></div>
        <p class="sm mut" style="margin-top:10px">Se guarda también en intervals.icu (esfuerzo y sensación).</p>
      </div></div>`;
    const pinta = () => {
      el.querySelectorAll("[data-rpe]").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.rpe === sel.rpe));
      el.querySelectorAll("[data-sens]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.sens === sel.sens));
      el.querySelectorAll("[data-mol]").forEach((b) => b.setAttribute("aria-pressed", sel.mol.has(b.dataset.mol)));
      el.querySelector("#valRpeT").textContent = sel.rpe ? sel.rpe + "/10 · " + RPE_TXT[sel.rpe] : "1 = paseo · 10 = a tope";
      el.querySelector("#valOk").disabled = !(sel.rpe && sel.sens);
    };
    el.querySelector(".fcuerpo").onclick = async (e) => {
      const r = e.target.closest("[data-rpe]"), s = e.target.closest("[data-sens]"), m = e.target.closest("[data-mol]");
      if (r) sel.rpe = +r.dataset.rpe;
      if (s) sel.sens = s.dataset.sens;
      if (m) {
        const k = m.dataset.mol;
        if (k === "Ninguna") sel.mol = new Set(sel.mol.has(k) ? [] : [k]);
        else { sel.mol.delete("Ninguna"); sel.mol.has(k) ? sel.mol.delete(k) : sel.mol.add(k); }
      }
      if (r || s || m) return pinta();
      if (e.target.id === "valOk") guardar(a, sel, e.target);
    };
    pinta();
    el.classList.add("on");
    document.body.style.overflow = "hidden";
    el.querySelector(".fhoja").scrollTop = 0;
  }
  window.abrirValoracion = abrirVal;

  async function guardar(a, sel, btn) {
    btn.disabled = true;
    btn.textContent = "Guardando…";
    const nota = (el.querySelector("#valNota").value || "").trim();
    const mol = [...sel.mol].filter((x) => x !== "Ninguna").join(", ");
    try {
      const fila = { usuario: window.USUARIO, fecha: iso(a.f), actividad: a.uid || null, rpe: sel.rpe, sensaciones: sel.sens, molestia: mol || (sel.mol.has("Ninguna") ? "ninguna" : null), nota: nota || null };
      const { error } = await SB.from("valoraciones").insert(fila);
      if (error) throw error;
      window.VALORACIONES.push(fila);
      const feel = (SENS.find((x) => x[0] === sel.sens) || [])[2];
      if (a.ido) SB.functions.invoke("avisos", { body: { valorar: { id: a.ido, rpe: sel.rpe, feel } } }).catch(() => {});
    } catch (e) {
      btn.disabled = false;
      btn.textContent = "No se ha podido guardar. Toca para reintentar";
      return;
    }
    cerrarV();
    renderAll();
    // Noa lo recibe en el chat y ajusta lo que viene.
    const t = window.tipoAct(a);
    const msg = `Valoración de mi ${t.n.toLowerCase()} (${window.datosAct(a)}): esfuerzo ${sel.rpe}/10, sensaciones ${sel.sens}${mol ? `, molestia en ${mol.toLowerCase()}` : ", sin molestias"}.${nota ? " " + nota.replace(/([^.!?])$/, "$1.") : ""} Ajusta lo que viene si hace falta.`;
    location.hash = "chat";
    setTimeout(() => { try { enviar(msg); } catch (_) {} }, 250);
  }

  // Hoy: botón "Valorar" (o lo ya valorado) debajo de cada entreno completado.
  const rhV = renderHoy;
  renderHoy = function () {
    rhV();
    try {
      const caja = document.getElementById("hechosHoy");
      if (!caja) return;
      const del = window.realesDia(hoy);
      caja.querySelectorAll(".hh-act").forEach((fila, i) => {
        const a = del[i];
        if (!a || fila.querySelector(".hh-val")) return;
        const v = valDe(a);
        const b = document.createElement("button");
        b.type = "button";
        b.className = "hh-val" + (v ? " hecho" : "");
        b.textContent = v ? `Esfuerzo ${v.rpe}/10 · ${v.sensaciones}` : "¿Cómo ha ido? Valorar";
        b.onclick = (e) => { e.stopPropagation(); abrirVal(a); };
        fila.after(b);
      });
    } catch (e) { window.anotaFallo?.("valorar-hoy", e); }
  };

  // Noa conoce tus valoraciones recientes para ajustar el plan.
  const ctxV = contexto;
  contexto = function () {
    const vs = window.VALORACIONES.slice(-8);
    if (!vs.length) return ctxV();
    return ctxV() + `\n\nVALORACIONES DEL ATLETA DESPUÉS DE ENTRENAR (lo que sintió de verdad; úsalas para ajustar intensidad y volumen, y si hay molestias repetidas en la misma zona, protégela): ${vs.map((v) => `${v.fecha}: esfuerzo ${v.rpe}/10, sensaciones ${v.sensaciones}${v.molestia && v.molestia !== "ninguna" ? `, molestia ${v.molestia}` : ""}${v.nota ? ` ("${v.nota}")` : ""}`).join("; ")}. Si ya tienes la valoración de un entreno, no vuelvas a preguntar esfuerzo ni sensaciones de ese entreno.`;
  };

  // Abrir desde el aviso: #valorar=<id de intervals>.
  function mirarHash() {
    const m = location.hash.match(/^#valorar=([\w-]+)/);
    if (!m) return;
    history.replaceState(null, "", location.pathname + location.search + "#hoy");
    const a = allActs().find((x) => x.ido === m[1]) || window.realesDia(hoy).at(-1) || allActs().at(-1);
    abrirVal(a);
  }
  window.addEventListener("hashchange", mirarHash);
  cargarVal().then(() => { renderAll?.(); mirarHash(); });
}
