// Análisis completo de un recorrido (GPX) en Rutas › Analizar una carrera.
// - Recorrido de una carrera que vas a hacer: subidas y bajadas clave, pendientes, altitud, km esfuerzo,
//   tu tiempo estimado con TUS ritmos reales, comparación con lo que has entrenado y análisis de Noa.
// - Track de una carrera que ya has hecho (con hora y pulso): tiempos reales por subida, parciales, paradas,
//   VAM, pulso por zonas, desacoplamiento y análisis de Noa.
{
  const r1 = (x, d = 1) => dec(x, d);
  let MODO = "proxima"; // "proxima" (carrera que vas a hacer) o "hecha" (carrera que ya has hecho)
  const SLOT = { proxima: null, hecha: null };
  // La actividad del reloj de ese día (intervals.icu) para cruzar TSS, pulso y tu valoración.
  function actDelDia(ini, seg) {
    const d = new Date(ini.getFullYear(), ini.getMonth(), ini.getDate());
    const L = allActs().filter((a) => +a.f === +d);
    if (!L.length) return null;
    const a = L.reduce((m, x) => (Math.abs(x.min * 60 - seg) < Math.abs(m.min * 60 - seg) ? x : m), L[0]);
    const v = (window.VALORACIONES || []).filter((x) => (a.uid ? x.actividad === a.uid : x.fecha === iso(d))).pop();
    return { a, v };
  }
  const pctTxt = (x) => Math.round(x) + " %";

  // ---------- Lectura del GPX con hora, pulso y cadencia ----------
  function extraer(txt) {
    const doc = new DOMParser().parseFromString(txt, "application/xml");
    let pts = [...doc.getElementsByTagName("trkpt")];
    if (!pts.length) pts = [...doc.getElementsByTagName("rtept")];
    const hijo = (p, n) => { for (const c of p.getElementsByTagName("*")) if (c.localName === n) return c.textContent; return null; };
    let d = 0, prev = null;
    const P = [];
    for (const p of pts) {
      const la = +p.getAttribute("lat"), lo = +p.getAttribute("lon");
      if (!isFinite(la) || !isFinite(lo)) continue;
      const q = { la, lo, e: +hijo(p, "ele"), t: Date.parse(hijo(p, "time") || ""), hr: +hijo(p, "hr") || null, cad: +hijo(p, "cad") || null };
      if (prev) d += hav([prev.la, prev.lo], [la, lo]);
      q.d = d;
      P.push(q);
      prev = q;
    }
    const conT = P.filter((q) => isFinite(q.t)).length > P.length * 0.8;
    const conFC = P.filter((q) => q.hr > 40).length > P.length * 0.5;
    return { P, conT: conT && P.length > 1 && P.at(-1).t - P[0].t > 600e3, conFC };
  }

  // ---------- Subidas y bajadas (picos y valles con 40 m de margen) ----------
  function tramosClave(R) {
    const ext = [{ i: 0 }];
    let hiI = 0, loI = 0, dir = 0;
    for (let i = 1; i < R.length; i++) {
      const e = R[i].e;
      if (e > R[hiI].e) hiI = i;
      if (e < R[loI].e) loI = i;
      const ult = ext[ext.length - 1].i;
      if (dir >= 0 && R[hiI].e - e >= 40 && hiI > ult) { ext.push({ i: hiI, tipo: "pico" }); dir = -1; loI = i; hiI = i; }
      else if (dir <= 0 && e - R[loI].e >= 40 && loI > ult) { ext.push({ i: loI, tipo: "valle" }); dir = 1; hiI = i; loI = i; }
    }
    ext.push({ i: R.length - 1 });
    const T = [];
    for (let k = 1; k < ext.length; k++) {
      const a = ext[k - 1].i, b = ext[k].i;
      if (b <= a) continue;
      const de = R[b].e - R[a].e, len = R[b].d - R[a].d;
      if (Math.abs(de) < 80 || len < 400) continue;
      let maxG = 0;
      for (let i = a; i + 4 <= b; i++) { const g = ((R[i + 4].e - R[i].e) / (R[i + 4].d - R[i].d)) * 100; if (de > 0 ? g > maxG : g < maxG) maxG = g; }
      T.push({ tipo: de > 0 ? "Subida" : "Bajada", a, b, d0: R[a].d, d1: R[b].d, len, de, g: (de / len) * 100, maxG, e0: R[a].e, e1: R[b].e });
    }
    return T;
  }
  const categoria = (s) => { const x = s.de * (s.g / 100) * 10; return s.de >= 800 || x >= 800 ? "Muy dura" : s.de >= 400 || x >= 350 ? "Dura" : s.de >= 200 ? "Media" : "Corta"; };

  // ---------- Tus ritmos reales (km esfuerzo = km + 100 m de subida por km) ----------
  function misRitmos() {
    const A = allActs().filter((a) => a.sp === "run" && a.min > 30 && a.km > 3 && a.f >= addD(hoy, -120));
    if (A.length < 3) return null;
    const v = A.map((a) => { const kmE = a.km + (a.up || 0) / 100; return { p: (a.min * 60) / kmE, kmE, a }; }).sort((x, y) => x.p - y.p);
    const med = v[Math.floor(v.length / 2)].p, rapido = v[Math.floor(v.length * 0.25)].p;
    const refKmE = v.map((x) => x.kmE).sort((x, y) => x - y)[Math.floor(v.length / 2)];
    return { med, rapido, refKmE, n: A.length };
  }
  function preparacion(dist, up) {
    const A = allActs(), d56 = addD(hoy, -56), d28 = addD(hoy, -28);
    const R = A.filter((a) => (a.sp === "run" || a.dep === "senderismo") && a.f >= d56);
    if (!R.length) return null;
    const larga = R.reduce((m, a) => (a.min > m.min ? a : m), R[0]);
    const maxUp = R.reduce((m, a) => (a.up > m.up ? a : m), R[0]);
    const r4 = A.filter((a) => a.f >= d28);
    return {
      larga, maxUp,
      semKm: r4.filter((a) => a.sp === "run").reduce((t, a) => t + a.km, 0) / 4,
      semUp: r4.reduce((t, a) => t + (a.up || 0), 0) / 4,
      semH: r4.reduce((t, a) => t + a.min, 0) / 4 / 60,
      pctLarga: (larga.km / (dist / 1000)) * 100, pctUp: (maxUp.up / up) * 100,
    };
  }

  // ---------- Track ya corrido: tiempos reales ----------
  function realizado(X, T) {
    const P = X.P.filter((q) => isFinite(q.t));
    const total = (P.at(-1).t - P[0].t) / 1000;
    let mov = 0, paradas = 0, enParada = 0, nPar = 0;
    for (let i = 1; i < P.length; i++) {
      const dt = (P[i].t - P[i - 1].t) / 1000, dd = P[i].d - P[i - 1].d;
      if (dt <= 0) continue;
      if (dd / dt > 0.4) { mov += dt; if (enParada > 60) { paradas += enParada; nPar++; } enParada = 0; } else enParada += dt;
    }
    if (enParada > 60) { paradas += enParada; nPar++; }
    // Momento en cada distancia (para cruzar con las subidas).
    const tEn = (d) => { let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].d < d) lo = m; else hi = m; } return P[hi].t; };
    const fcEntre = (d0, d1) => { const v = P.filter((q) => q.d >= d0 && q.d <= d1 && q.hr > 40).map((q) => q.hr); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
    T.forEach((s) => { s.real = (tEn(s.d1) - tEn(s.d0)) / 1000; s.fc = fcEntre(s.d0, s.d1); if (s.de > 0 && s.real > 0) s.vam = s.de / (s.real / 3600); });
    // Parciales cada 5 km (cada km si es corta).
    const paso = P.at(-1).d > 15000 ? 5000 : 1000, par = [];
    for (let d0 = 0; d0 < P.at(-1).d - paso * 0.3; d0 += paso) {
      const d1 = Math.min(d0 + paso, P.at(-1).d);
      const tr = RUTA.R.filter((q) => q.d >= d0 && q.d <= d1);
      const [u, dn] = tr.length > 1 ? desnivel(tr) : [0, 0];
      par.push({ d0, d1, t: (tEn(d1) - tEn(d0)) / 1000, up: u, dn, fc: fcEntre(d0, d1) });
    }
    // Primera mitad frente a segunda (en km esfuerzo, para comparar justo).
    const mitad = P.at(-1).d / 2;
    const kmE = (d0, d1) => { const tr = RUTA.R.filter((q) => q.d >= d0 && q.d <= d1); const [u] = tr.length > 1 ? desnivel(tr) : [0]; return (d1 - d0) / 1000 + u / 100; };
    const t1 = (tEn(mitad) - P[0].t) / 1000, t2 = (P.at(-1).t - tEn(mitad)) / 1000;
    const p1 = t1 / kmE(0, mitad), p2 = t2 / kmE(mitad, P.at(-1).d);
    const fc1 = fcEntre(0, mitad), fc2 = fcEntre(mitad, P.at(-1).d);
    // Pulso por zonas (según tu pulso máximo y umbral).
    let zonas = null;
    if (X.conFC) {
      const lim = [AUTO.lt1 - 12, AUTO.lt1, AUTO.umbralFc - 5, AUTO.umbralFc + 3], z = [0, 0, 0, 0, 0];
      for (let i = 1; i < P.length; i++) { const dt = (P[i].t - P[i - 1].t) / 1000; if (dt <= 0 || dt > 60 || !(P[i].hr > 40)) continue; z[lim.filter((l) => P[i].hr >= l).length] += dt; }
      const zt = z.reduce((t, x) => t + x, 0) || 1;
      zonas = z.map((x) => (x / zt) * 100);
    }
    const fcs = P.map((q) => q.hr).filter((x) => x > 40);
    return { total, mov, paradas, nPar, par, p1, p2, fc1, fc2, zonas, fcMed: fcs.length ? fcs.reduce((t, x) => t + x, 0) / fcs.length : null, fcMax: fcs.length ? Math.max(...fcs) : null, inicio: new Date(P[0].t) };
  }

  // ---------- Pintar ----------
  const caja = document.createElement("div");
  caja.id = "cPro";
  let ultimo = null;

  function calcula() {
    const R = RUTA.R, X = RUTA.extra || { P: [], conT: false };
    const es = R.map((p) => p.e), T = tramosClave(R);
    const km = RUTA.dist / 1000, kmE = km + RUTA.up / 100;
    // Reparto de pendientes cada 50 m (suavizado a 200 m).
    const B = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i + 4 < R.length; i += 1) { const g = ((R[i + 4].e - R[i].e) / (R[i + 4].d - R[i].d)) * 100; B[g < -15 ? 0 : g < -5 ? 1 : g < 5 ? 2 : g < 15 ? 3 : g < 25 ? 4 : 5]++; }
    const Bt = B.reduce((t, x) => t + x, 0) || 1;
    const alt = { min: Math.min(...es), max: Math.max(...es), sobre1500: (R.filter((p) => p.e > 1500).length / R.length) * 100, sobre2000: (R.filter((p) => p.e > 2000).length / R.length) * 100 };
    const M = misRitmos();
    let est = null;
    if (M) {
      const fat = 1 + 0.06 * Math.log2(Math.max(1, kmE / M.refKmE));
      const tec = RUTA.up / RUTA.dist * 1000 > 30;
      const kmEB = kmE + (tec ? RUTA.dn / 1000 * 0.6 : 0);
      est = { real: M.med * kmEB * fat, opt: Math.min(M.rapido * kmEB * fat, M.med * kmEB * fat * 0.95), cons: M.med * kmEB * fat * 1.12, M };
      T.forEach((s) => { const k = s.len / 1000 + Math.max(0, s.de) / 100 + (s.de < 0 ? (-s.de / 1000) * (tec ? 0.6 : 0.2) : 0); s.est = M.med * k * fat; });
    }
    const prep = preparacion(RUTA.dist, RUTA.up);
    const hecho = MODO === "hecha" && X.conT ? realizado(X, T) : null;
    if (hecho) hecho.reloj = actDelDia(hecho.inicio, hecho.total);
    return { T, km, kmE, B: B.map((x) => (x / Bt) * 100), alt, est, prep, hecho, X };
  }

  function resumenTexto(C) {
    const L = [`Recorrido "${RUTA.nm}": ${r1(C.km)} km, +${Math.round(RUTA.up)} m / -${Math.round(RUTA.dn)} m, ${r1(C.kmE)} km esfuerzo, altitud ${Math.round(C.alt.min)}–${Math.round(C.alt.max)} m${C.alt.sobre2000 > 5 ? ` (${Math.round(C.alt.sobre2000)} % por encima de 2000 m)` : C.alt.sobre1500 > 5 ? ` (${Math.round(C.alt.sobre1500)} % por encima de 1500 m)` : ""}.`];
    L.push(`Pendientes: ${["<-15 %", "-15 a -5 %", "-5 a 5 %", "5 a 15 %", "15 a 25 %", ">25 %"].map((n, i) => `${n}: ${Math.round(C.B[i])} %`).join(", ")}.`);
    if (C.T.length) L.push("Subidas y bajadas clave: " + C.T.map((s) => `${s.tipo} km ${r1(s.d0 / 1000)}–${r1(s.d1 / 1000)} (${r1(s.len / 1000)} km, ${s.de > 0 ? "+" : ""}${Math.round(s.de)} m, media ${r1(s.g)} %, máx ${Math.round(s.maxG)} %${s.real ? `, real ${fmtMin(s.real / 60)}${s.vam ? `, VAM ${Math.round(s.vam)} m/h` : ""}${s.fc ? `, FC ${Math.round(s.fc)}` : ""}` : s.est ? `, estimado ${fmtMin(s.est / 60)}` : ""})`).join("; ") + ".");
    if (C.est) L.push(`Tiempo estimado con sus ritmos reales (${C.est.M.n} carreras de los últimos 4 meses, ${fmtPace(C.est.M.med)} por km esfuerzo de mediana): ${fmtMin(C.est.opt / 60)} optimista, ${fmtMin(C.est.real / 60)} realista, ${fmtMin(C.est.cons / 60)} conservador.`);
    if (C.prep) L.push(`Preparación (8 semanas): tirada más larga ${r1(C.prep.larga.km)} km +${C.prep.larga.up} m en ${fmtMin(C.prep.larga.min)} (${Math.round(C.prep.pctLarga)} % de la distancia); máximo desnivel en una sesión +${C.prep.maxUp.up} m (${Math.round(C.prep.pctUp)} % del de la carrera); media semanal 4 semanas: ${r1(C.prep.semKm)} km corriendo, +${Math.round(C.prep.semUp)} m, ${r1(C.prep.semH)} h.`);
    const H = C.hecho;
    if (H) {
      L.push(`TRACK REALIZADO (${H.inicio.toLocaleDateString("es-ES")}): tiempo total ${fmtMin(H.total / 60)}, en movimiento ${fmtMin(H.mov / 60)}, ${H.nPar} paradas de más de 1 min (${fmtMin(H.paradas / 60)}). Primera mitad ${fmtPace(H.p1)}/km esfuerzo${H.fc1 ? ` a ${Math.round(H.fc1)} ppm` : ""}, segunda ${fmtPace(H.p2)}/km esfuerzo${H.fc2 ? ` a ${Math.round(H.fc2)} ppm` : ""}.${H.fcMed ? ` FC media ${Math.round(H.fcMed)}, máxima ${H.fcMax}.` : ""}`);
      if (H.reloj) { const a = H.reloj.a, v = H.reloj.v; L.push(`Actividad del reloj ese día: ${window.tipoAct ? window.tipoAct(a).n : ""} ${fmtMin(a.min)}, ${r1(a.km)} km, +${a.up} m, carga ${Math.round(a.tss)} TSS${a.fc ? `, FC media ${a.fc}` : ""}${a.det?.desacople != null ? `, desacoplamiento ${r1(a.det.desacople)} %` : ""}${v ? `. Su valoración: esfuerzo ${v.rpe ?? "?"}/10, ${v.sensaciones || ""}${v.molestia && v.molestia !== "ninguna" ? `, molestia ${v.molestia}` : ""}${v.nota ? ` ("${v.nota}")` : ""}` : ""}.`); }
      if (H.zonas) L.push(`Tiempo por zonas de pulso: ${H.zonas.map((z, i) => `Z${i + 1} ${Math.round(z)} %`).join(", ")}.`);
      L.push("Parciales: " + H.par.map((p) => `km ${r1(p.d0 / 1000, 0)}–${r1(p.d1 / 1000, 0)} ${fmtMin(p.t / 60)} (+${Math.round(p.up)}/-${Math.round(p.dn)} m${p.fc ? `, ${Math.round(p.fc)} ppm` : ""})`).join("; ") + ".");
    }
    return L.join("\n");
  }

  function pinta() {
    if (!RUTA) return;
    const out = document.getElementById("carreraOut");
    const fig = document.getElementById("svgPerfil")?.closest(".fig");
    if (!out || !fig) return;
    if (!caja.isConnected) fig.after(caja);
    const C = calcula();
    ultimo = C;
    const H = C.hecho;
    const clave = "an:" + MODO + ":" + RUTA.nm + ":" + Math.round(RUTA.dist);
    const AN = store.get("analisisRutas", {});
    const carreraObj = (() => { try { return activa(); } catch (_) { return null; } })();
    const asociada = store.get("rutaCarrera", null);
    const t = (n, v, s = "") => `<div class="rp-n"><small>${n}</small><b>${v}</b>${s ? `<span>${s}</span>` : ""}</div>`;
    const bandas = [["Bajada fuerte", "<-15 %", "#2f7ae5"], ["Bajada", "-15 a -5 %", "#7fb2f0"], ["Llano", "-5 a 5 %", "#b7bcc4"], ["Subida", "5 a 15 %", "#ffb37a"], ["Subida fuerte", "15 a 25 %", "#ff7a3d"], ["Muro", ">25 %", "#e0401c"]];
    const sinHora = MODO === "hecha" && !C.X.conT;
    const R0 = H?.reloj;
    caja.innerHTML = `
      <button type="button" class="ghost cp-quitar" id="cpQuitar">Quitar este recorrido</button>
      ${sinHora ? `<div class="card cp-card"><h2>Este GPX no trae tus tiempos</h2><p class="mut">Es solo el recorrido, sin la hora de cada punto, así que no puedo saber cómo te fue. En la app de Suunto abre la actividad, toca <b>···</b> › <b>Exportar GPX</b> y súbelo aquí.</p></div>` : ""}
      ${H ? `<div class="card cp-card"><p class="over">Tu carrera · ${esc(H.inicio.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }))}</p><h2>Cómo te fue</h2>
        <div class="rp-nums">
          ${t("Tiempo total", fmtMin(H.total / 60), `en movimiento ${fmtMin(H.mov / 60)}`)}
          ${t("Paradas", H.nPar ? `${H.nPar}` : "0", H.nPar ? `${fmtMin(H.paradas / 60)} parado` : "sin paradas largas")}
          ${t("1.ª mitad", fmtPace(H.p1) + "/kmE", H.fc1 ? Math.round(H.fc1) + " ppm" : "")}
          ${t("2.ª mitad", fmtPace(H.p2) + "/kmE", `${H.p2 > H.p1 ? "▼" : "▲"} ${Math.abs(Math.round(((H.p2 - H.p1) / H.p1) * 100))} %${H.fc2 ? " · " + Math.round(H.fc2) + " ppm" : ""}`)}
          ${H.fcMed ? t("Pulso medio", Math.round(H.fcMed) + " ppm", `máximo ${H.fcMax}`) : ""}
          ${t("Km esfuerzo", r1(C.kmE), `${fmtPace(H.mov / C.kmE)}/kmE en movimiento`)}
          ${R0 ? t("Carga", Math.round(R0.a.tss) + " TSS", R0.a.det?.desacople != null ? `desacople ${r1(R0.a.det.desacople)} %` : "según tu reloj") : ""}
          ${R0?.v ? t("Tu valoración", (R0.v.rpe ?? "?") + "/10", esc([R0.v.sensaciones, R0.v.molestia && R0.v.molestia !== "ninguna" ? "molestia " + R0.v.molestia : ""].filter(Boolean).join(" · "))) : ""}
        </div>
        ${H.zonas ? `<div class="rp-zon"><small>Pulso por zonas</small><div class="rp-bar">${H.zonas.map((z, i) => `<i style="flex:${z};background:${["#b7bcc4", "var(--swim)", "var(--ok)", "#ff9a1f", "var(--acc)"][i]}"></i>`).join("")}</div><p class="sm mut">${H.zonas.map((z, i) => `Z${i + 1} ${Math.round(z)} %`).join(" · ")}</p></div>` : ""}
        <h3 style="margin:14px 0 6px">Parciales</h3>
        <div class="scroll"><table class="cp-t"><tr><th>Km</th><th class="n">Tiempo</th><th class="n">Desnivel</th>${H.zonas ? '<th class="n">FC</th>' : ""}</tr>${H.par.map((p) => `<tr><td>${r1(p.d0 / 1000, 0)}–${r1(p.d1 / 1000, 0)}</td><td class="n">${fmtMin(p.t / 60)}</td><td class="n">+${Math.round(p.up)} / -${Math.round(p.dn)}</td>${H.zonas ? `<td class="n">${p.fc ? Math.round(p.fc) : "—"}</td>` : ""}</tr>`).join("")}</table></div>
      </div>` : ""}
      <div class="card cp-card"><p class="over">El recorrido</p><h2>Radiografía</h2>
        <div class="rp-nums">
          ${t("Km esfuerzo", r1(C.kmE), "km + 1 por cada 100 m de subida")}
          ${t("Desnivel −", Math.round(RUTA.dn) + " m", `${r1(RUTA.up / C.km, 0)} m+ por km`)}
          ${t("Altitud", `${Math.round(C.alt.min)}–${Math.round(C.alt.max)} m`, C.alt.sobre2000 > 5 ? `${Math.round(C.alt.sobre2000)} % sobre 2000 m` : C.alt.sobre1500 > 5 ? `${Math.round(C.alt.sobre1500)} % sobre 1500 m` : "sin efecto de altitud")}
          ${t("Subidas clave", String(C.T.filter((s) => s.tipo === "Subida").length), C.T.length ? `la mayor +${Math.round(Math.max(0, ...C.T.map((s) => s.de)))} m` : "")}
        </div>
        <small class="mut">Pendientes del recorrido</small>
        <div class="rp-bar" style="height:14px">${C.B.map((x, i) => `<i style="flex:${x};background:${bandas[i][2]}"></i>`).join("")}</div>
        <div class="cp-leg">${bandas.map((b, i) => (C.B[i] >= 1 ? `<span><i style="background:${b[2]}"></i>${b[0]} ${Math.round(C.B[i])} %</span>` : "")).join("")}</div>
      </div>
      ${C.T.length ? `<div class="card cp-card"><p class="over">${H ? "Tiempos reales" : "Dónde se decide la carrera"}</p><h2>Subidas y bajadas clave</h2>
        ${C.T.map((s) => `<div class="cp-tr ${s.tipo === "Subida" ? "sube" : "baja"}"><i></i><div><b>${s.tipo} · km ${r1(s.d0 / 1000)}–${r1(s.d1 / 1000)}</b><small>${r1(s.len / 1000)} km · ${s.de > 0 ? "+" : ""}${Math.round(s.de)} m · media ${r1(s.g)} % · máx ${Math.round(s.maxG)} %${s.tipo === "Subida" ? " · " + categoria(s) : ""}</small>${s.real ? `<small>Hecha en <b>${fmtMin(s.real / 60)}</b>${s.vam ? ` · VAM ${Math.round(s.vam)} m/h` : ""}${s.fc ? ` · ${Math.round(s.fc)} ppm` : ""}</small>` : s.est ? `<small>Te llevará unos <b>${fmtMin(s.est / 60)}</b>${s.tipo === "Subida" && s.g > 12 ? " · andando rápido, con bastones si los llevas" : s.tipo === "Bajada" && s.g < -12 ? " · bajada técnica: pasos cortos" : ""}</small>` : ""}</div></div>`).join("")}
      </div>` : ""}
      ${MODO === "proxima" && C.est ? `<div class="card cp-card"><p class="over">Con tus ritmos reales</p><h2>Tu tiempo estimado</h2>
        <div class="cp-est"><div><small>Optimista</small><b>${fmtMin(C.est.opt / 60)}</b></div><div class="r"><small>Realista</small><b>${fmtMin(C.est.real / 60)}</b></div><div><small>Conservador</small><b>${fmtMin(C.est.cons / 60)}</b></div></div>
        <p class="sm mut" style="margin-top:8px">Sale de tus ${C.est.M.n} carreras de los últimos 4 meses (${fmtPace(C.est.M.med)} por km esfuerzo), con el desgaste extra de ir más lejos${RUTA.up / RUTA.dist * 1000 > 30 ? " y las bajadas técnicas" : ""}.</p>
      </div>` : ""}
      ${MODO === "proxima" && C.prep ? `<div class="card cp-card"><p class="over">Lo que has entrenado (8 semanas)</p><h2>¿Estás preparado?</h2>
        <div class="rp-nums">
          ${t("Tirada más larga", r1(C.prep.larga.km) + " km", `${Math.round(C.prep.pctLarga)} % de la distancia`)}
          ${t("Más desnivel", "+" + C.prep.maxUp.up + " m", `${Math.round(C.prep.pctUp)} % del de la carrera`)}
          ${t("Media semanal", r1(C.prep.semKm) + " km", `+${Math.round(C.prep.semUp)} m · ${r1(C.prep.semH)} h`)}
          ${t("Objetivo útil", "60–75 %", "de distancia y desnivel en tu tirada más larga")}
        </div></div>` : ""}
      <div class="card cp-card"><p class="over">Noa · tu entrenador</p><h2>Análisis completo</h2>
        ${AN[clave] ? `<div class="rp-txt cp-an">${formatoNoa(AN[clave])}</div>` : `<p class="mut sm">Noa cruza todo lo de arriba con tu forma, tus zonas, tu sueño y tu plan, y te da ${H ? "qué hiciste bien, dónde perdiste tiempo y qué entrenar ahora" : "la estrategia tramo a tramo, ritmos y pulso, comida, material y qué entrenar hasta el día de la carrera"}.</p>`}
        <button class="acc" type="button" id="cpNoa" style="width:100%;margin-top:12px">${AN[clave] ? "Repetir el análisis" : "Analizar con Noa"}</button>
        ${AN[clave] ? `<button type="button" class="ghost" id="cpChat" style="width:100%;margin-top:8px">${MODO === "hecha" ? "Hablar con Noa y planificar la próxima semana" : "Hablar con Noa de esta carrera"}</button>` : ""}
        ${MODO === "proxima" && carreraObj ? `<button type="button" class="ghost" id="cpAsociar" style="width:100%;margin-top:8px">${asociada?.clave === clave ? `✓ Es el recorrido de ${esc(carreraObj.nombre)}: Noa lo usa para tu plan` : `Es el recorrido de ${esc(carreraObj.nombre)}`}</button>` : ""}
      </div>`;
    caja.querySelector("#cpNoa").onclick = (e) => analizar(clave, e.target);
    caja.querySelector("#cpQuitar").onclick = quitar;
    if (H) { const ct = document.getElementById("cTiempo"); if (ct) ct.textContent = fmtMin(H.total / 60).replace(" min", "'"); }
    const ch = caja.querySelector("#cpChat");
    if (ch) ch.onclick = () => {
      const txt = store.get("analisisRutas", {})[clave];
      CHAT.push({ role: "assistant", content: (MODO === "hecha" ? "Análisis de tu carrera (" : "Análisis del recorrido (") + RUTA.nm + "):\n\n" + txt });
      store.set("chat", CHAT);
      location.hash = "chat";
      setTimeout(() => { try { enviar(MODO === "hecha" ? "Con este análisis de mi carrera, ¿cómo planteamos los entrenos de la próxima semana? Ajusta el plan si hace falta." : "Con este análisis del recorrido, ¿qué cambiarías en mis entrenos hasta la carrera?"); } catch (_) {} }, 300);
    };
    const as = caja.querySelector("#cpAsociar");
    if (as) as.onclick = () => { store.set("rutaCarrera", { clave, nombre: carreraObj.nombre, resumen: resumenTexto(C) }); pinta(); };
  }
  const formatoNoa = (t) => "<p>" + esc(t).replace(/^#{1,4}\s*(.+)$/gm, "<b>$1</b>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^\s*[-•]\s+/gm, "• ").replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>") + "</p>";

  async function analizar(clave, btn) {
    if (!ultimo) return;
    btn.disabled = true;
    btn.textContent = "Noa está analizando… (unos segundos)";
    const H = ultimo.hecho;
    const pedido = `${H ? "ANÁLISIS DE UNA CARRERA QUE YA HA HECHO" : "ANÁLISIS DEL RECORRIDO DE UNA CARRERA"} (datos medidos del GPX y de su historial):
${resumenTexto(ultimo)}

Escribe un análisis de entrenador profesional, el más completo y útil posible (para este mensaje ignora el límite de palabras: hasta unas 600). Usa títulos cortos en negrita y listas cortas. Usa solo los números de arriba y del contexto; no inventes datos.
${H ? `1. Resumen: cómo fue la carrera en dos frases.
2. Gestión del ritmo: primera mitad frente a segunda, dónde perdió tiempo (subidas, bajadas, paradas) y si salió demasiado rápido (pulso y desacoplamiento).
3. Subidas: VAM y pulso en cada una, comparadas entre sí; qué dice de su fuerza en subida.
4. Bajadas y técnica.
5. Pulso por zonas: si el esfuerzo fue el adecuado para la distancia.
6. Lo que hizo bien y los 3 puntos a mejorar, con números.
7. Qué entrenar ahora (sesiones concretas) y cómo recuperarse estos días.` : `1. Resumen del recorrido: tipo de carrera y dónde se decide.
2. Estrategia tramo a tramo: qué hacer en cada subida y bajada clave (andar o correr, pulso objetivo con sus zonas, ritmo), y dónde guardar fuerzas.
3. Tiempo objetivo: realista con su forma actual y qué tendría que pasar para el optimista.
4. Comida y bebida: gramos de hidratos por hora, líquido y sodio, y en qué km tomar cada cosa.
5. Material: zapatillas, bastones (dónde sacarlos y guardarlos), chaleco, ropa según altitud.
6. ¿Está preparado?: compara su tirada más larga y su desnivel máximo con la carrera, y qué le falta.
7. Qué entrenar hasta la carrera: sesiones específicas para este recorrido (subidas largas, bajadas, tiradas con desnivel, fuerza), y si propones cambios en su plan, dilos.`}`;
    try {
      const r = await SAMPLE([{ role: "user", content: contexto() + "\n\n" + pedido }], { pro: true });
      if (!r.text) throw new Error("sin texto");
      const AN = store.get("analisisRutas", {});
      AN[clave] = r.text;
      const claves = Object.keys(AN);
      if (claves.length > 8) delete AN[claves[0]];
      store.set("analisisRutas", AN);
      pinta();
      document.getElementById("cpNoa")?.closest(".card")?.scrollIntoView({ block: "start", behavior: "smooth" });
    } catch (e) {
      btn.disabled = false;
      btn.textContent = "No ha salido. Toca para reintentar";
      window.anotaFallo?.("analisis-ruta", e);
    }
  }

  const cr = cargarRuta;
  cargarRuta = function (txt, fuente, guardar = true) {
    RUTA = null;
    cr(txt, fuente);
    try {
      if (RUTA) {
        RUTA.extra = extraer(txt);
        SLOT[MODO] = RUTA;
        if (guardar) { try { store.set("gpx_" + MODO, txt.length < 1.5e6 ? { txt, nm: fuente } : null); } catch (_) {} }
        if (MODO === "hecha" && document.getElementById("gpxIn")) document.getElementById("gpxIn").value = "";
        pinta();
      }
    } catch (e) { window.anotaFallo?.("carrera-pro", e); }
  };
  function quitar() {
    SLOT[MODO] = null;
    RUTA = null;
    store.set("gpx_" + MODO, null);
    const rc0 = store.get("rutaCarrera", null);
    if (MODO === "proxima" && rc0) store.set("rutaCarrera", null);
    const inp = document.getElementById("gpxIn");
    if (inp) inp.value = "";
    document.getElementById("carreraOut")?.classList.add("hide");
    document.getElementById("gpxMsg").textContent = "";
    caja.remove();
  }

  // Tres pestañas: Entreno · Próxima carrera · Carrera hecha.
  const seg = document.getElementById("rutSeg");
  if (seg && !seg.querySelector('[data-k="hecha"]')) {
    seg.querySelector('[data-k="crear"]').textContent = "Entreno";
    seg.querySelector('[data-k="carrera"]').textContent = "Próxima carrera";
    seg.insertAdjacentHTML("beforeend", '<button data-k="hecha" aria-pressed="false">Carrera hecha</button>');
  }
  const cargado = { proxima: false, hecha: false };
  const rr = renderRutas;
  renderRutas = function () {
    const real = rutTab;
    const nuevo = real === "hecha" ? "hecha" : "proxima";
    if (real === "hecha" || real === "carrera") {
      MODO = nuevo;
      if (!cargado[MODO]) { cargado[MODO] = true; const g = store.get("gpx_" + MODO, null); if (g?.txt && !SLOT[MODO]) { cargarRuta(g.txt, g.nm, false); } }
      RUTA = SLOT[MODO];
      if (real === "hecha") rutTab = "carrera";
    }
    try { rr(); } finally { rutTab = real; }
    document.querySelectorAll("#rutSeg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === real));
    if (real === "hecha" || real === "carrera") {
      const h = MODO === "hecha";
      document.getElementById("carreraOut")?.classList.toggle("hide", !RUTA);
      const lab = document.querySelector("#r-carrera label.file");
      if (lab) { const sp = lab.querySelectorAll("span"); sp[0].textContent = h ? "Subir tu carrera (GPX)" : "Subir el recorrido (GPX)"; sp[1].textContent = h ? "Exportado de Suunto, con hora y pulso: actividad › ··· › Exportar GPX" : "De la web de la carrera, Wikiloc, Strava o tu reloj"; }
      document.getElementById("gpxDemo")?.classList.toggle("hide", h);
      ["carSeg", "c-tramos", "c-nutri", "c-mat"].forEach((id) => document.getElementById(id)?.classList.toggle("cp-oculto", h));
      document.getElementById("cAjSum")?.closest("details")?.classList.toggle("cp-oculto", h);
      if (!RUTA) caja.remove();
      else if (h && RUTA) { const H = ultimo?.hecho; const ct = document.getElementById("cTiempo"); if (ct && H) ct.textContent = fmtMin(H.total / 60).replace(" min", "'"); }
    }
  };
  const rc = renderCarrera;
  renderCarrera = function () { rc(); try { pinta(); } catch (e) { window.anotaFallo?.("carrera-pro", e); } };

  // Noa conoce el recorrido de tu carrera objetivo cuando lo marcas.
  const ctxC = contexto;
  contexto = function () {
    const rc2 = store.get("rutaCarrera", null);
    return ctxC() + (rc2 ? `\n\nRECORRIDO DE SU CARRERA OBJETIVO (${rc2.nombre}), medido del GPX que subió:\n${rc2.resumen}\nUsa estos datos para que los entrenos se parezcan al terreno de la carrera.` : "");
  };
}
