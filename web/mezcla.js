// Diseño "mezcla": cabecera estilo iOS, tarjeta oscura con cuenta atrás a la carrera,
// tira semanal con puntos de color y lista de la semana con círculos por deporte (hoy en naranja).
{
  const vPlan = document.getElementById("v-plan");
  const head = vPlan?.querySelector(".head");
  const carta = document.createElement("div");
  carta.id = "plCarrera";
  head?.after(carta);

  function pintaCabecera() {
    if (!head) return;
    const tit = document.getElementById("planTit"), obj = document.getElementById("planObj");
    if (tit && obj) {
      const original = tit.textContent;
      tit.textContent = "Plan";
      obj.textContent = original;
      head.classList.add("cabIOS");
    }
    const c = typeof activa === "function" ? activa() : null;
    if (!c) { carta.innerHTML = ""; return; }
    const d = Math.max(0, Math.round((parseIso(c.fecha) - hoy) / 864e5));
    const prog = Math.max(0.04, Math.min(1, 1 - d / 182));
    carta.innerHTML = `<button type="button" class="plc" onclick="document.querySelector('#planSeg [data-k=temp]')?.click()">
      <span class="plc-l">${esc((c.prio || "A"))}</span>
      <span class="plc-t"><b>${esc(c.nombre)}</b><small>${esc((DEP[c.dep]?.n || "Carrera") + " · " + (c.prio === "A" ? "objetivo principal" : "próxima carrera"))}</small></span>
      <span class="plc-d"><b>${d}</b><small>días</small></span>
      <span class="plc-bar"><i style="width:${(prog * 100).toFixed(0)}%"></i></span></button>`;
  }

  function ordena() {
    const sem = document.getElementById("pl-sem");
    if (!sem) return;
    const caja = (id) => { const e = document.getElementById(id); if (!e) return null; let n = e; while (n.parentElement && n.parentElement !== sem) n = n.parentElement; return n.parentElement === sem ? n : null; };
    const orden = [caja("semAlt"), caja("planStrip"), caja("semana"), caja("diaDet"), caja("repaso"), caja("fases")].filter(Boolean);
    orden.reverse().forEach((n) => sem.prepend(n));
    caja("semana")?.classList.add("plSemana");
    const h2 = caja("semana")?.querySelector("h2");
    if (h2 && !h2.dataset.m) { h2.dataset.m = 1; h2.innerHTML = `Calendario <span class="plRango"></span>`; }
    const r = caja("semana")?.querySelector(".plRango");
    if (r) r.textContent = `${lunes.getDate()} – ${addD(lunes, 6).getDate()} ${MESES[addD(lunes, 6).getMonth()]}`;
  }

  function circulos() {
    document.querySelectorAll("#semana .row.dia").forEach((row) => {
      if (row.querySelector(":scope > .circ")) return;
      const ic = row.querySelector(".tit .ico");
      const c = document.createElement("span");
      c.className = "circ";
      c.innerHTML = ic ? ic.innerHTML : "";
      ic?.remove();
      row.querySelector(".d")?.after(c);
    });
  }

  const rpM = renderPlan;
  renderPlan = function () {
    rpM();
    try { pintaCabecera(); ordena(); circulos(); const sr = document.getElementById("semResumen"), se = document.getElementById("semana"); if (sr && se && se.nextElementSibling !== sr) se.after(sr); } catch (e) { window.anotaFallo?.("mezcla", e); }
  };
  document.querySelector('nav.tabs a[data-v="chat"]')?.lastChild?.replaceWith("Noa");
}
