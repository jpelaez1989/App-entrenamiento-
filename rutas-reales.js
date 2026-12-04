// Pantalla Rutas con mapa real (OpenStreetMap) y rutas calculadas por GraphHopper
// a través de la función crear-ruta de Supabase. Sustituye al mapa inventado del prototipo.
// datos-reales.js lo mete al final del bloque principal, así que usa sus funciones ($, esc, dec, cargarRuta…).
(function () {
  if (!window.SUPABASE) return;

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
  document.head.appendChild(css);
  const js = document.createElement("script");
  js.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
  js.onload = iniciar;
  document.head.appendChild(js);

  const TERRENO = { road: "asfalto", trail: "sendero", bike: "carretera", gravel: "gravel" };
  const R = { a: null, b: null, rutas: [], sel: 0, cargando: false, error: "" };
  let mapa, capa, mkA, mkB;

  const circular = () => $("zCirc").checked;
  const icono = (txt, color) =>
    L.divIcon({
      className: "",
      html: `<div style="width:26px;height:26px;border-radius:50%;background:${color};border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);color:#fff;font:700 11px/20px system-ui;text-align:center">${txt}</div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

  function limpiar() {
    R.rutas = [];
    R.sel = 0;
    R.error = "";
    $("zOut").innerHTML = "";
  }

  function iniciar() {
    // Cambiar el mapa inventado por uno real.
    const svg = $("svgMapa");
    const fig = svg.parentElement;
    fig.innerHTML = '<div id="mapaReal" style="width:100%;height:100%"></div>';
    const nota = fig.nextElementSibling;
    if (nota) nota.innerHTML = 'Mapa de OpenStreetMap. <a href="#" id="zYo">Ir a mi ubicación</a>';

    mapa = L.map("mapaReal", { zoomControl: true }).setView([36.72, -4.42], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "© OpenStreetMap",
    }).addTo(mapa);
    capa = L.layerGroup().addTo(mapa);

    const irAMi = () =>
      navigator.geolocation?.getCurrentPosition(
        (p) => mapa.setView([p.coords.latitude, p.coords.longitude], 14),
        () => {},
        { enableHighAccuracy: true, timeout: 8000 },
      );
    irAMi();
    $("zYo")?.addEventListener("click", (e) => {
      e.preventDefault();
      irAMi();
    });

    mapa.on("click", (e) => {
      const p = { lat: +e.latlng.lat.toFixed(6), lon: +e.latlng.lng.toFixed(6) };
      if (R.a == null || circular() || R.b != null) {
        R.a = p;
        R.b = null;
      } else R.b = p;
      limpiar();
      renderRutas();
    });

    $("zReset").onclick = () => {
      R.a = R.b = null;
      limpiar();
      renderRutas();
    };
    ["zSes", "zTipo", "zCirc", "zKm", "zUp"].forEach((id) =>
      $(id).addEventListener("change", () => {
        if (id === "zCirc") R.b = null;
        limpiar();
        renderRutas();
      }),
    );
    renderRutas();
  }

  generar = async function () {
    if (!R.a || (!circular() && !R.b) || R.cargando) return;
    R.cargando = true;
    R.error = "";
    renderRutas();
    const ses = $("zSes").selectedOptions[0];
    const cuerpo = {
      salida: R.a,
      ...(circular() ? {} : { llegada: R.b }),
      distancia_km: +$("zKm").value || 10,
      desnivel_m: +$("zUp").value || 0,
      terreno: TERRENO[$("zTipo").value] || "asfalto",
      nombre: ses ? ses.textContent.split(" · ").slice(1, 2).join("") || "Ruta" : "Ruta",
      variante: R.rutas.length,
    };
    try {
      const { data, error } = await window.SUPABASE.functions.invoke("crear-ruta", { body: cuerpo });
      if (error) {
        let msg = error.message;
        try {
          msg = (await error.context.json()).error || msg;
        } catch (_) {}
        throw new Error(msg);
      }
      R.rutas.push(data);
      R.sel = R.rutas.length - 1;
    } catch (e) {
      R.error = String(e.message || e);
    }
    R.cargando = false;
    renderRutas();
  };

  renderRutas = function () {
    ["crear", "carrera"].forEach((k) => $("r-" + k).classList.toggle("hide", k !== rutTab));
    document.querySelectorAll("#rutSeg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === rutTab));
    if (rutTab === "carrera") {
      renderCarrera();
      return;
    }
    const o = $("zSes").selectedOptions[0];
    $("zSum").innerHTML = `<span>${esc(o ? o.textContent.split(" · ").slice(0, 2).join(" · ") : "Ruta")}<br><span class="sm mut">${dec(+$("zKm").value || 0)} km · +${+$("zUp").value || 0} m · ${esc($("zTipo").selectedOptions[0].textContent)}${circular() ? " · circular" : ""}</span></span>`;
    if (!mapa) return;
    setTimeout(() => mapa.invalidateSize(), 0);

    capa.clearLayers();
    const r = R.rutas[R.sel];
    if (r) {
      const linea = L.polyline(r.puntos.map((p) => [p[1], p[0]]), { color: "#ff5a1f", weight: 5 }).addTo(capa);
      mapa.fitBounds(linea.getBounds(), { padding: [20, 20] });
    }
    if (R.a) L.marker([R.a.lat, R.a.lon], { icon: icono("S", "#141518") }).addTo(capa);
    if (R.b && !circular()) L.marker([R.b.lat, R.b.lon], { icon: icono("L", "#1a8cff") }).addTo(capa);

    $("zPaso").textContent = R.cargando
      ? "Calculando la ruta…"
      : R.a == null
        ? "Toca el mapa donde quieres salir"
        : !circular() && R.b == null
          ? "Ahora toca dónde quieres terminar"
          : R.rutas.length
            ? 'Toca "Otra ruta" para ver más opciones'
            : "Listo: pulsa Crear ruta";
    $("zGen").disabled = R.cargando || R.a == null || (!circular() && R.b == null);
    $("zGen").textContent = R.cargando ? "Buscando…" : R.rutas.length ? "Otra ruta" : "Crear ruta";

    if (R.error) {
      $("zOut").innerHTML = `<p class="alert calm sm">No he podido crear la ruta: ${esc(R.error)}</p>`;
      return;
    }
    if (!r) return;
    $("zOut").innerHTML = `${R.rutas.length > 1 ? `<div class="seg" id="zAlt">${R.rutas.map((_, i) => `<button data-i="${i}" aria-pressed="${i === R.sel}">Opción ${i + 1}</button>`).join("")}</div>` : ""}
  <div class="g3" style="margin-top:16px"><div class="stat"><span class="sm mut">Distancia</span><div class="num">${dec(r.distancia_km)}</div><span class="sm mut">de ${$("zKm").value} km</span></div><div class="stat"><span class="sm mut">Desnivel +</span><div class="num">${r.desnivel_m}</div><span class="sm mut">de ${$("zUp").value} m</span></div><div class="stat"><span class="sm mut">Encaje</span><div class="num">${r.encaje}%</div><span class="sm mut">con el entreno</span></div></div>
  ${r.aviso ? `<p class="alert calm sm" style="margin-top:12px">${esc(r.aviso)}</p>` : ""}
  <div style="display:flex;gap:10px;margin-top:16px"><button id="zPerfil" style="flex:1">Ver perfil y ritmos</button><button class="ghost" id="zGpx" style="flex:1">Descargar GPX</button></div>
  <p class="sm mut" style="margin-top:8px">Para llevarla al reloj: descarga el GPX e impórtalo en la app de Suunto (Mapa › Rutas › Importar).</p>`;
    const alt = $("zAlt");
    if (alt)
      alt.onclick = (e) => {
        const b = e.target.closest("button");
        if (b) {
          R.sel = +b.dataset.i;
          renderRutas();
        }
      };
    $("zPerfil").onclick = () => {
      cargarRuta(r.gpx, "Ruta creada");
      rutTab = "carrera";
      renderRutas();
      window.scrollTo(0, 0);
    };
    $("zGpx").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([r.gpx], { type: "application/gpx+xml" }));
      a.download = "ruta-fondo.gpx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
  };
})();
