// Noa no escribe dos veces el mismo parte si se llama a la vez al abrir y al refrescar.
{
  const chq = chequeoEntrenador;
  chequeoEntrenador = async function () { if (window.__chq) return; window.__chq = true; try { await chq(); } finally { window.__chq = false; } };
}
// Cuando la sincronización con intervals.icu termina por detrás, la app se actualiza sin recargar.
{
  window.refrescarApp = () => {
    try {
      const antes = ACTS.length;
      if (window.DATOS_REALES?.acts) { ACTS.length = 0; DATOS_REALES.acts.forEach((a) => ACTS.push({ ...a, f: parseIso(a.f) })); }
      renderAll();
      // Si con esto ha llegado la noche o un entreno nuevo, Noa escribe el parte o el análisis.
      if (typeof chequeoEntrenador === "function") chequeoEntrenador();
      console.log("refrescado", antes, "→", ACTS.length);
    } catch (e) { window.anotaFallo?.("refresco", e); }
  };

  // Barra de abajo: se esconde mientras escribes (en iPhone se subía encima del teclado y tapaba el texto).
  const nav = document.querySelector("nav.tabs");
  const esCampo = (el) => el && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && !/^(checkbox|radio|button|submit|range|file)$/.test(el.type)));
  document.addEventListener("focusin", (e) => { if (esCampo(e.target)) document.documentElement.classList.add("escribiendo"); });
  document.addEventListener("focusout", () => setTimeout(() => { if (!esCampo(document.activeElement)) document.documentElement.classList.remove("escribiendo"); }, 120));
  if (window.visualViewport && nav) {
    const mira = () => document.documentElement.classList.toggle("teclado", window.innerHeight - window.visualViewport.height > 150);
    visualViewport.addEventListener("resize", mira);
  }
}
