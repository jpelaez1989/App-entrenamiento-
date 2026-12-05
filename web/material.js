// Tu material (zapatillas, bicis, neopreno…) y tu despensa (geles, barritas, bebidas…).
// El entrenador los registra desde el chat (también a partir de fotos), sabe para qué sirve
// cada cosa y los usa en la ficha de cada entreno: qué llevar y qué tomar.
// datos-reales.js mete este código al final del bloque principal de la app.
(function () {
  if (!window.SUPABASE) return;
  P.material = Array.isArray(P.material) ? P.material : [];
  P.despensa = Array.isArray(P.despensa) ? P.despensa : [];
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const guardarFicha = () => {
    P.actualizado = Date.now();
    saveP(); // se sube solo a la nube
    syncZapas();
  };
  // Las zapatillas registradas son las que usa la estrategia de carrera (Rutas).
  function syncZapas() {
    AUTO.zapas = P.material.filter((m) => /^zapatillas/.test(m.tipo)).map((m) => [m.nombre || TIPOS_MAT[m.tipo], /trail/.test(m.tipo) ? "Trail" : "Asfalto", +m.km || 0]);
  }

  // Solo el material que cambia lo que el entrenador te dice: zapatillas, bastones y bicis.
  const TIPOS_MAT = {
    zapatillas_trail: "Zapatillas de trail",
    zapatillas_asfalto: "Zapatillas de asfalto",
    bastones: "Bastones",
    bici_carretera: "Bici de carretera",
    bici_triatlon: "Bici de triatlón o cabra",
    bici_gravel_mtb: "Bici de gravel o montaña",
  };
  {
    const antes = P.material.length;
    P.material = P.material.map((m) => (m.tipo === "zapatillas_competicion" ? { ...m, tipo: "zapatillas_asfalto" } : m)).filter((m) => TIPOS_MAT[m.tipo]);
    if (P.material.length !== antes) setTimeout(() => { try { saveP(); } catch (_) {} }, 0);
  }

  const TIPOS_COMIDA = { gel: "Gel", barrita: "Barrita", bebida: "Bebida isotónica o de hidratos", sales: "Sales o electrolitos", gominola: "Gominolas o masticables", recuperador: "Recuperador o proteína", comida: "Comida", otro: "Otro" };

  // ---------- herramientas para el entrenador ----------
  const TOOL_MAT = {
    name: "guardar_material",
    description: "Añade, actualiza o quita material deportivo del atleta. Solo se registran zapatillas, bastones y bicis; el resto (aletas, palas, neopreno, banda elástica…) no se guarda: se indica en cada entreno como material recomendado o a elegir. Cuando lo añadas, explica en 'uso' para qué sirve y en qué entrenos o carreras conviene usarlo. Si te manda una foto, identifica marca y modelo.",
    inputSchema: {
      type: "object",
      properties: {
        accion: { type: "string", enum: ["añadir", "actualizar", "quitar"] },
        id: { type: "string", description: "Para actualizar o quitar: el id que aparece en la lista de material" },
        tipo: { type: "string", enum: Object.keys(TIPOS_MAT) },
        nombre: { type: "string", description: "Marca y modelo" },
        uso: { type: "string", description: "Para qué sirve y cuándo usarlo (terreno, distancia, ritmo, clima)" },
        km: { type: "number", description: "Kilómetros que lleva, si lo sabe" },
        vida_km: { type: "number", description: "Kilómetros de vida útil aproximados (zapatillas)" },
        notas: { type: "string" },
      },
      required: ["accion"],
    },
  };
  const TOOL_COMIDA = {
    name: "guardar_producto",
    description: "Añade, actualiza o quita un producto de nutrición deportiva de la despensa del atleta. Si te manda una foto, lee la etiqueta: hidratos, sodio, cafeína y proteína por unidad. Si no se ven, usa los valores típicos de ese producto y dilo.",
    inputSchema: {
      type: "object",
      properties: {
        accion: { type: "string", enum: ["añadir", "actualizar", "quitar"] },
        id: { type: "string" },
        tipo: { type: "string", enum: Object.keys(TIPOS_COMIDA) },
        nombre: { type: "string", description: "Marca y producto, con sabor si importa" },
        unidad: { type: "string", description: "Por ejemplo: 1 gel de 40 g, 1 sobre en 500 ml, 1 barrita" },
        hidratos_g: { type: "number" },
        sodio_mg: { type: "number" },
        cafeina_mg: { type: "number" },
        proteina_g: { type: "number" },
        cantidad: { type: "integer", description: "Cuántas unidades tiene" },
        notas: { type: "string", description: "Cómo le sienta, cuándo tomarlo" },
      },
      required: ["accion"],
    },
  };
  // Lo que el atleta quita no vuelve: se recuerda para que el reloj o Strava no lo repongan.
  const nomQ = (t) => String(t || "").toLowerCase().trim();
  function recordarQuitado(m) {
    if (!m) return;
    P.materialQuitado = Array.isArray(P.materialQuitado) ? P.materialQuitado : [];
    P.materialQuitado.push(m.origenId ? "id:" + m.origenId : "n:" + nomQ(m.nombre));
    if (m.origenId && m.nombre) P.materialQuitado.push("n:" + nomQ(m.nombre));
    P.materialQuitado = [...new Set(P.materialQuitado)].slice(-60);
  }
  function aplicar(lista, i, etiqueta) {
    if (i.accion === "quitar") {
      if (lista === P.material) recordarQuitado(lista.find((x) => x.id === i.id));
      const n = lista.length;
      const quedan = lista.filter((x) => x.id !== i.id);
      lista.splice(0, lista.length, ...quedan);
      return n !== lista.length ? `${etiqueta} quitado.` : "No encuentro ese id.";
    }
    const campos = Object.fromEntries(Object.entries(i).filter(([k, v]) => k !== "accion" && v !== undefined && v !== null && v !== ""));
    if (i.accion === "actualizar") {
      const x = lista.find((y) => y.id === i.id);
      if (!x) return "No encuentro ese id.";
      Object.assign(x, campos);
      return `${etiqueta} actualizado.`;
    }
    const x = { ...campos, id: nuevoId(), alta: iso(hoy) };
    lista.push(x);
    return `${etiqueta} añadido con id ${x.id}.`;
  }
  const ejecutar = (lista, etiqueta) => (i) => {
    const r = aplicar(lista, i, etiqueta);
    guardarFicha();
    setTimeout(() => { try { renderAll(); pintaListas(); } catch (_) {} }, 0);
    return r;
  };
  if (SAMPLE) {
    const base = SAMPLE;
    SAMPLE = (h, o = {}) => base(h, { ...o, tools: [...(o.tools || []), { ...TOOL_MAT, execute: ejecutar(P.material, "Material") }, { ...TOOL_COMIDA, execute: ejecutar(P.despensa, "Producto") }] });
  }

  // El entrenador siempre ve tu material y tu despensa.
  const listaMat = () => P.material.map((m) => `[${m.id}] ${TIPOS_MAT[m.tipo] || m.tipo}: ${m.nombre || "?"}${m.km != null ? ` (${m.km} km)` : ""}${m.uso ? ` — ${m.uso}` : ""}`).join("\n") || "nada registrado";
  const listaCom = () => P.despensa.map((c) => `[${c.id}] ${TIPOS_COMIDA[c.tipo] || c.tipo}: ${c.nombre || "?"}${c.unidad ? `, ${c.unidad}` : ""}: ${c.hidratos_g ?? "?"} g hidratos, ${c.sodio_mg ?? "?"} mg sodio${c.cafeina_mg ? `, ${c.cafeina_mg} mg cafeína` : ""}${c.notas ? ` (${c.notas})` : ""}`).join("\n") || "nada registrado";
  const ctxBase = contexto;
  contexto = () => ctxBase() + `

Material del atleta:
${listaMat()}
Despensa de nutrición deportiva:
${listaCom()}
Material de la sesión de hoy: ${(() => { try { const t = planSemana().out[dow(hoy)]; return t && t.sp !== "rest" ? t.n + ": " + (window.materialTxt(t) || "nada especial") : "descanso"; } catch (_) { return "?"; } })()}
Solo registra zapatillas, bastones y bicis. Aletas, palas, pull buoy, neopreno o banda elástica no se registran: dilos en cada entreno como recomendación de material (recomendado o si le apetece), nunca como obligatorio.
Cuando hables de un entreno o carrera, recomienda qué material usar de su lista y qué tomar de su despensa (cantidades y minutos). Si le falta algo importante, díselo. Si te manda fotos de material o de comida, regístralo con guardar_material o guardar_producto.`;

  // ---------- fotos en el chat ----------
  function reducir(file) {
    return new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1280 / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL("image/jpeg", 0.82).split(",")[1]);
        URL.revokeObjectURL(img.src);
      };
      img.onerror = mal;
      img.src = URL.createObjectURL(file);
    });
  }
  const form = $("chatForm");
  if (form && !$("chatFoto")) {
    const lbl = document.createElement("label");
    lbl.className = "fotoBtn";
    lbl.title = "Mandar una foto";
    lbl.innerHTML = '<input type="file" accept="image/*" id="chatFoto" hidden><span aria-hidden="true">' + ICO("camara", { color: "currentColor" }) + '</span><span class="vh">Mandar una foto</span>';
    form.prepend(lbl);
    $("chatFoto").addEventListener("change", async (e) => {
      const files = [...e.target.files].slice(0, 4);
      e.target.value = "";
      if (!files.length || !SAMPLE || busy) return;
      const texto = $("chatIn").value.trim() || "Te mando esta foto. Regístralo y dime para qué sirve y cómo lo usarías en mis entrenos.";
      $("chatIn").value = "";
      busy = true;
      $("chatBtn").disabled = true;
      CHAT.push({ role: "user", content: `${files.length > 1 ? files.length + " fotos" : "Foto"}. ${texto}` });
      renderChat();
      const div = document.createElement("div");
      div.className = "msg a";
      div.textContent = "Mirando la foto…";
      $("chatLog").appendChild(div);
      div.scrollIntoView({ block: "end" });
      let resp = "";
      try {
        const imgs = await Promise.all(files.map(reducir));
        const h = CHAT.slice(-10, -1).map((m) => ({ role: m.role, content: m.content }));
        h.unshift({ role: "user", content: contexto() + "\n\nConversación reciente con el atleta a continuación." });
        if (h.length > 1 && h[1].role === "user") h.splice(1, 0, { role: "assistant", content: "De acuerdo." });
        if (h[h.length - 1].role === "user") h.push({ role: "assistant", content: "Vale." });
        h.push({ role: "user", content: [...imgs.map((d) => ({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: d } })), { type: "text", text: texto }] });
        const r = await SAMPLE(h, { onText: ({ text }) => { div.textContent = text; } });
        resp = r.text || "Hecho.";
      } catch (err) {
        resp = "No he podido ver la foto ahora mismo. Prueba otra vez en un momento.";
      }
      CHAT.push({ role: "assistant", content: resp });
      CHAT = CHAT.slice(-30);
      store.set("chat", CHAT);
      busy = false;
      $("chatBtn").disabled = false;
      renderAll();
    });
  }

  // ---------- pestaña Material en Perfil ----------
  const seg = $("perSeg");
  if (seg && !seg.querySelector('[data-k="mat"]')) {
    const b = document.createElement("button");
    b.dataset.k = "mat";
    b.setAttribute("aria-pressed", "false");
    b.textContent = "Material";
    seg.appendChild(b);
    const cont = document.createElement("div");
    cont.id = "p-mat";
    cont.className = "hide";
    $("p-reloj").after(cont);
  }
  function pintaListas() {
    const c = $("p-mat");
    if (!c) return;
    const filaMat = (m) => `<div class="fila"><span class="ic">${ICOB(/zapat/.test(m.tipo) ? "zapatilla" : /bici|rodillo/.test(m.tipo) ? "bici" : /neopreno|gafas/.test(m.tipo) ? "natacion" : "mochila")}</span><span><b>${esc(m.nombre || TIPOS_MAT[m.tipo] || "Material")}</b><br><span class="sm mut">${esc(TIPOS_MAT[m.tipo] || "")}${m.km != null ? ` · ${m.km} km${m.vida_km ? ` de ~${m.vida_km}` : ""}` : ""}</span>${m.uso ? `<br><span class="sm">${esc(m.uso)}</span>` : ""}</span><span></span><button class="link" data-quitar-mat="${m.id}" aria-label="Quitar">✕</button></div>`;
    const filaCom = (x) => `<div class="fila"><span class="ic">${ICOB(["gel", "barrita", "bebida", "sales"].includes(x.tipo) ? x.tipo : "comida")}</span><span><b>${esc(x.nombre || "Producto")}</b><br><span class="sm mut">${esc(x.unidad || TIPOS_COMIDA[x.tipo] || "")}</span><br><span class="sm">${x.hidratos_g ?? "?"} g hidratos · ${x.sodio_mg ?? "?"} mg sodio${x.cafeina_mg ? ` · ${x.cafeina_mg} mg cafeína` : ""}</span></span><span class="sm mut">${x.cantidad != null ? "×" + x.cantidad : ""}</span><button class="link" data-quitar-com="${x.id}" aria-label="Quitar">✕</button></div>`;
    c.innerHTML = `
      <div class="alert calm"><p class="sm"><b>Lo más fácil:</b> en el chat pulsa el botón de la cámara y hazle una foto a tus zapatillas, tu bici o a los geles y barritas que compras. El entrenador lo reconoce, lo guarda aquí y lo tiene en cuenta en cada entreno.</p></div>
      <h2 class="titulo-seccion">Mi material</h2>
      <div class="lista">${P.material.map(filaMat).join("") || '<div class="fila"><span></span><span class="mut">Aún no hay material.</span><span></span><span></span></div>'}</div>
      <details class="card" id="addMat" style="margin-top:12px"><summary class="sumrow"><b>+ Añadir material a mano</b></summary>
        <label class="f" for="mTipo">Qué es</label><select id="mTipo">${Object.entries(TIPOS_MAT).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
        <label class="f" for="mNom">Marca y modelo</label><input id="mNom" placeholder="Ej.: Hoka Speedgoat 6">
        <label class="f" for="mUso">Para qué lo usas (opcional)</label><input id="mUso" placeholder="Ej.: tiradas largas en montaña técnica">
        <div class="g2"><div><label class="f" for="mKm">Km que lleva</label><input id="mKm" type="number" inputmode="numeric" min="0" placeholder="0"></div><div><label class="f" for="mVida">Vida útil (km)</label><input id="mVida" type="number" inputmode="numeric" min="0" placeholder="Ej.: 800"></div></div>
        <p class="sm" id="mMsg" style="color:var(--bad);margin-top:6px"></p>
        <button type="button" class="acc" id="mOk" style="width:100%;margin-top:8px">Guardar material</button>
      </details>
      <h2 class="titulo-seccion">Mi despensa</h2>
      <div class="lista">${P.despensa.map(filaCom).join("") || '<div class="fila"><span></span><span class="mut">Aún no hay productos.</span><span></span><span></span></div>'}</div>
      <details class="card" id="addCom" style="margin-top:12px"><summary class="sumrow"><b>+ Añadir producto a mano</b></summary>
        <label class="f" for="cTipo">Qué es</label><select id="cTipo">${Object.entries(TIPOS_COMIDA).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
        <label class="f" for="cNom">Marca y producto</label><input id="cNom" placeholder="Ej.: Maurten Gel 100">
        <div class="g2"><div><label class="f" for="cHc">Hidratos por unidad (g)</label><input id="cHc" type="number" inputmode="decimal" min="0"></div><div><label class="f" for="cNa">Sodio (mg)</label><input id="cNa" type="number" inputmode="numeric" min="0"></div><div><label class="f" for="cCaf">Cafeína (mg)</label><input id="cCaf" type="number" inputmode="numeric" min="0"></div><div><label class="f" for="cCant">Cuántos tienes</label><input id="cCant" type="number" inputmode="numeric" min="0"></div></div>
        <p class="sm" id="cMsg" style="color:var(--bad);margin-top:6px"></p>
        <button type="button" class="acc" id="cOk" style="width:100%;margin-top:8px">Guardar producto</button>
      </details>`;
  }
  $("p-mat")?.addEventListener("click", (e) => {
    const a = e.target.closest("[data-quitar-mat]"), b = e.target.closest("[data-quitar-com]"), v = (id) => (document.getElementById(id)?.value || "").trim();
    if (e.target.id === "mOk") {
      if (!v("mNom")) { document.getElementById("mMsg").textContent = "Pon la marca y el modelo."; return; }
      P.material.push({ id: nuevoId(), alta: iso(hoy), tipo: v("mTipo"), nombre: v("mNom"), uso: v("mUso") || undefined, km: +v("mKm") || 0, vida_km: +v("mVida") || undefined });
    } else if (e.target.id === "cOk") {
      if (!v("cNom")) { document.getElementById("cMsg").textContent = "Pon la marca y el producto."; return; }
      P.despensa.push({ id: nuevoId(), alta: iso(hoy), tipo: v("cTipo"), nombre: v("cNom"), hidratos_g: v("cHc") === "" ? undefined : +v("cHc"), sodio_mg: v("cNa") === "" ? undefined : +v("cNa"), cafeina_mg: +v("cCaf") || 0, cantidad: v("cCant") === "" ? undefined : +v("cCant") });
    } else if (a) { recordarQuitado(P.material.find((m) => m.id === a.dataset.quitarMat)); P.material = P.material.filter((m) => m.id !== a.dataset.quitarMat); }
    else if (b) { P.despensa = P.despensa.filter((m) => m.id !== b.dataset.quitarCom); }
    else return;
    guardarFicha();
    pintaListas();
  });
  const rpBase = renderPerfil;
  renderPerfil = function () {
    rpBase();
    const mat = perTab === "mat";
    ["tu", "obj", "salud", "reloj"].forEach((k) => mat && $("p-" + k).classList.add("hide"));
    $("p-mat")?.classList.toggle("hide", !mat);
    document.querySelectorAll("#perSeg button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === perTab));
    if (mat) pintaListas();
  };

  // ---------- para la ficha del entreno ----------
  // Material de cada entreno: obligatorio u opcional, con el nombre del tuyo si lo tienes registrado.
  window.materialPara = function (s) {
    if (!s || s.sp === "rest") return [];
    const L = [], n = s.n || "", act = typeof activa === "function" ? activa() : null;
    const o = (m, ob, x) => { if (!L.some((y) => y.m === m)) L.push({ m, ob: !!ob, x: x || "" }); };
    const de = (re) => P.material.filter((m) => re.test(m.tipo) && !m.retirado);
    const menosKm = (arr) => arr.slice().sort((a, b) => (a.km || 0) - (b.km || 0))[0];
    const zap = (tr) => {
      const z = menosKm(de(tr ? /zapatillas_trail/ : /zapatillas_asfalto/)) || menosKm(de(/^zapatillas/));
      o(z ? z.nombre : tr ? "Zapatillas de trail" : "Zapatillas de asfalto", 1, z && z.km > 600 ? `Llevan ${Math.round(z.km)} km: vigila el desgaste y la amortiguación.` : tr ? "Con buen agarre para el terreno de montaña." : "Las más cómodas para rodar suave.");
    };
    if (s.sp === "run") {
      const tr = P.dep === "trail" || /monta|desnivel|bajada|trail|cuestas|subidas/i.test(n);
      zap(tr);
      if (/larga en monta|Rodaje con desnivel|Rodaje largo con desnivel|Subidas andando/i.test(n) && s.min >= 75) {
        const obl = act && act.dep === "trail" && /larga en monta|Subidas andando/i.test(n);
        const b = de(/bastones/)[0];
        o(b ? b.nombre : "Bastones", obl, obl ? "Úsalos en las subidas largas para practicar la técnica tal y como los llevarás en carrera." : "Útiles en las subidas largas si piensas llevarlos en carrera.");
      }
    }
    if (s.sp === "bike" || s.sp === "brick") {
      const tri = act && act.dep === "tri" && /umbral|sweet|intervalos|combinado|ritmo/i.test(n) ? de(/bici_triatlon/)[0] : null;
      const mod = act && act.mod === "gravel" || act && act.mod === "mtb" || /pista|sendero|tierra|gravel|mtb/i.test(n) ? de(/bici_gravel_mtb/)[0] : null;
      const b = tri || mod || de(/^bici_carretera/)[0] || de(/^bici/)[0];
      o(b ? b.nombre : "Bici", 1, /intervalos|sweet|vo2|umbral|Z2|fondo/i.test(n) ? "o rodillo" : "");
      if (s.sp === "brick") zap(false);
    }
    if (s.sp === "swim") {
      if (/aguas abiertas/i.test(n)) o("Neopreno y boya de seguridad", 1, "Imprescindibles por seguridad en aguas abiertas.");
      if (/técnica/i.test(n)) { o("Aletas cortas", 0, "Para los ejercicios de patada."); o("Pull buoy", 0); }
      if (/series|umbral|css/i.test(n)) { o("Palas", 0, "Solo si ya estás acostumbrado a usarlas."); o("Pull buoy", 0); }
    }
    if (s.sp === "str") {
      if (/tobillo/i.test(n)) o("Banda elástica", 0);
      else if (/fuerza/i.test(n)) o("Mancuernas o kettlebell", 0, "O con tu propio peso.");
    }
    return L;
  };
  window.materialTxt = (s) => (window.materialPara(s) || []).map((x) => `${x.m} (${x.ob ? "recomendado" : "si le apetece"}${x.x ? ", " + x.x : ""})`).join("; ");
  window.nutricionPara = function (min, s) {
    const h = min / 60;
    const objetivo = window.hcHora ? window.hcHora(min, s).g : h < 2 ? 0 : 60; // g de hidratos por hora (duración e intensidad)
    if (!objetivo) return null;
    const conHC = P.despensa.filter((c) => c.hidratos_g > 0 && c.tipo !== "recuperador" && (c.cantidad == null || c.cantidad > 0));
    if (!conHC.length) return { objetivo, plan: [], total: 0 };
    const bebida = conHC.find((c) => c.tipo === "bebida");
    const solidos = conHC.filter((c) => c !== bebida).sort((a, b) => (a.cafeina_mg || 0) - (b.cafeina_mg || 0));
    const plan = [];
    let total = 0;
    const horas = Math.max(1, Math.round(h * 2) / 2);
    if (bebida) {
      const n = Math.ceil(horas * 0.75);
      plan.push({ min: 0, txt: `${bebida.nombre}: ${n} ${n > 1 ? "bidones" : "bidón"} repartidos (${bebida.hidratos_g} g cada uno)` });
      total += n * bebida.hidratos_g;
    }
    const resto = Math.max(0, objetivo * h - total);
    if (solidos.length && resto > 0) {
      const g = solidos.reduce((a, c) => a + c.hidratos_g, 0) / solidos.length;
      const tomas = Math.max(1, Math.round(resto / g));
      const cada = Math.max(15, Math.floor((min - 30) / tomas));
      for (let k = 0; k < tomas; k++) {
        // cafeína solo en la segunda mitad
        const enSegunda = 30 + k * cada > min / 2;
        const op = solidos.filter((c) => enSegunda || !c.cafeina_mg);
        const c = (op.length ? op : solidos)[k % (op.length || solidos.length)];
        plan.push({ min: 30 + k * cada, txt: `${c.nombre} (${c.hidratos_g} g${c.cafeina_mg ? `, ${c.cafeina_mg} mg cafeína` : ""})` });
        total += c.hidratos_g;
      }
    }
    return { objetivo, plan, total: Math.round(total) };
  };

  // Material que llega de intervals.icu (y, a través de él, de Strava): se suman sus km a tu ficha.
  {
  const gear = (window.RELOJ && window.RELOJ.material) || [];
  if (gear.length && Array.isArray(P.material)) {
    const norm = (t) => String(t || "").toLowerCase().trim();
    let cambio = false;
    gear.forEach((g) => {
      const t = norm(g.tipo);
      let m = P.material.find((x) => (x.origenId && x.origenId === g.id) || norm(x.nombre) === norm(g.nombre));
      const Q = Array.isArray(P.materialQuitado) ? P.materialQuitado : [];
      if (Q.includes("id:" + g.id) || Q.includes("n:" + norm(g.nombre))) return;
      if (!m) {
        if (g.retirado) return;
        const tipo = /shoe/.test(t) ? (P.dep === "trail" || /trail|speedgoat|mafate|cascadia|ultra/i.test(g.nombre) ? "zapatillas_trail" : "zapatillas_asfalto")
          : /bike/.test(t) ? (/gravel|mtb|mountain|epic|spark|grizl|grail|topstone|aspero|diverge|checkpoint|exploro/i.test(g.nombre) ? "bici_gravel_mtb" : "bici_carretera") : null;
        if (!tipo) return;
        m = { id: "g" + g.id, alta: iso(hoy), tipo, nombre: g.nombre, km: 0, vida_km: /^zapatillas/.test(tipo) ? 800 : null };
        P.material.push(m);
        cambio = true;
      }
      if (!m.origenId) { m.origenId = g.id; cambio = true; }
      if (g.km != null && +m.km !== g.km) { m.km = g.km; cambio = true; }
      if (g.retirado && !m.retirado) { m.retirado = true; cambio = true; }
    });
    if (cambio) { saveP(); }
  }
}

  syncZapas();
  pintaListas();
})();
