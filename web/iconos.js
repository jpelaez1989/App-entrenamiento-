// Iconos propios de Fondo: trazo fino, redondeado y del color de cada tema. Sustituyen a los emojis.
// Uso: ICO("corazon") devuelve un <svg> listo para meter en el HTML.
{
  const P = {
    carrera: '<circle cx="14" cy="4.5" r="1.8"/><path d="M8.5 21l2.5-5 2.8 2.2V22"/><path d="M6 12.5l2.6-3.8 4 .8 2.2 3 3 .8"/><path d="M11 16l1.6-7.3"/>',
    bici: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5l4-7h5l4 7"/><path d="M9.5 9.5l3 7h-7"/><path d="M14.5 9.5L13 6h-2.5"/>',
    natacion: '<path d="M2 16c1.7 0 1.7 1.2 3.4 1.2S7.1 16 8.8 16s1.7 1.2 3.4 1.2S13.9 16 15.6 16s1.7 1.2 3.4 1.2S20.7 16 22 16"/><path d="M2 20c1.7 0 1.7 1.2 3.4 1.2S7.1 20 8.8 20s1.7 1.2 3.4 1.2S13.9 20 15.6 20s1.7 1.2 3.4 1.2S20.7 20 22 20"/><circle cx="17" cy="7" r="1.8"/><path d="M6 13l4-4.5 3 2.5 3.5-1.5"/>',
    fuerza: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    combinado: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    descanso: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    luna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    corazon: '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/>',
    vfc: '<path d="M2 12h4l2-5 4 10 2.5-7 1.5 2H22"/>',
    forma: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    fatiga: '<rect x="2.5" y="7" width="17" height="10" rx="2.5"/><path d="M22 11v2"/><path d="M6 10.5v3"/>',
    reloj: '<rect x="6" y="6" width="12" height="12" rx="3.5"/><path d="M9 6l.7-3.5h4.6L15 6M9 18l.7 3.5h4.6L15 18"/><path d="M12 9.5V12l1.6 1.2"/>',
    camara: '<path d="M4 8h3l1.6-2.5h6.8L17 8h3a1.5 1.5 0 0 1 1.5 1.5V18a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9.5A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="13.5" r="3.5"/>',
    zapatilla: '<path d="M2.5 16.5V10l3-3 3.5 4 3.5-1 3 3.5 5 1.5a2 2 0 0 1 1.5 2v.5H2.5z"/><path d="M2.5 19.5h19"/><path d="M8 11l1.5-1.5M10.5 12.5L12 11"/>',
    mochila: '<path d="M6 9a6 6 0 0 1 12 0v10.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5z"/><path d="M9.5 4.5V3h5v1.5"/><path d="M9 14h6v3.5H9z"/>',
    gel: '<path d="M9 3h6v3l2 3v11a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20V9l2-3z"/><path d="M7 13h10"/>',
    barrita: '<rect x="3" y="8" width="18" height="8" rx="2"/><path d="M8 8v8M16 8v8"/>',
    bebida: '<path d="M8 2.5h8l-1 3H9z"/><path d="M8.5 5.5h7l1 15a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1z"/><path d="M7.8 11h8.4"/>',
    sales: '<path d="M8 8h8l1 12.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1z"/><path d="M8.5 8l1-5h5l1 5"/><path d="M11 5h.01M13 5h.01"/>',
    comida: '<path d="M12 7c-2-2-6-1.5-6.5 2.5C5 14 8 20 12 20s7-6 6.5-10.5C18 5.5 14 5 12 7z"/><path d="M12 7c0-2 1-3.5 3-4"/>',
    hora: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cama: '<path d="M3 18V7"/><path d="M3 12h18v6"/><path d="M3 15h18"/><path d="M7 12V9.5h5.5a2.5 2.5 0 0 1 2.5 2.5"/>',
    estrella: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    dormido: '<path d="M4 6h6l-6 7h6"/><path d="M14 12h5l-5 6h5"/>',
    oxigeno: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M10 14.5a2 2 0 1 0 4 0"/>',
    altavoz: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    ajustes: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.5h6V4"/><path d="M8.5 10h7M8.5 13.5h7M8.5 17h4"/>',
    senderismo: '<circle cx="12" cy="4.5" r="1.8"/><path d="M9 21l2-6 2.5 2.5V21"/><path d="M11 15l1-6.5-3 1.5-1 3"/><path d="M12 8.5l2.5 3 2 .5"/><path d="M17.5 10.5L19 21"/>',
    meta: '<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  };
  const COLOR = {
    carrera: "var(--run, #ff5a1f)", bici: "var(--bike, #7c5cff)", natacion: "var(--swim, #1e88e5)", fuerza: "#6b7280", combinado: "#ff8a3d", descanso: "#9aa0aa",
    luna: "#5b6cf0", corazon: "#e0401c", vfc: "#8b5cf6", forma: "#1e88e5", fatiga: "#f2a900", reloj: "#6b7280", zapatilla: "var(--run, #ff5a1f)", mochila: "#6b7280",
    gel: "#ff8a3d", barrita: "#b7791f", bebida: "#1e88e5", sales: "#6b7280", comida: "#2ea865", hora: "#1e88e5", cama: "#5b6cf0", estrella: "#f2a900",
    dormido: "#8b5cf6", oxigeno: "#e0401c", sol: "#f2a900", senderismo: "#2ea865", plan: "#6b7280", meta: "#2ea865",
  };
  window.ICO = (n, o = {}) => {
    const c = o.color || COLOR[n] || "currentColor";
    return `<svg class="ico ico-${n}" viewBox="0 0 24 24" width="${o.t || 22}" height="${o.t || 22}" fill="none" stroke="${c}" stroke-width="${o.g || 1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;
  };
  // Icono "en burbuja": fondo suave del color del icono, como en las apps buenas.
  window.ICOB = (n, o = {}) => `<span class="icob" style="--ic:${o.color || COLOR[n] || "#6b7280"}">${window.ICO(n, o)}</span>`;
  window.ICO_SP = { run: "carrera", bike: "bici", swim: "natacion", str: "fuerza", brick: "combinado", rest: "descanso" };
}
