// El chat con Noa se guarda también en la nube: no se pierde si el iPhone limpia la app,
// y "Empezar conversación nueva" pide confirmación y deja recuperar la conversación anterior.
{
  const SB = window.SUPABASE;
  let espera = null;
  const subir = (extra = {}) => {
    clearTimeout(espera);
    espera = setTimeout(async () => {
      try {
        const t = Date.now();
        localStorage.setItem("fondo3.chatT", String(t));
        await SB.from("perfiles").upsert({ id: window.USUARIO, chat: CHAT.slice(-40), chat_actualizado: t, ...extra });
      } catch (e) { window.anotaFallo?.("chat-nube", e); }
    }, extra.chat_previo ? 0 : 1500);
  };
  const setBase = store.set.bind(store);
  store.set = function (k, v) {
    if (k === "chat") {
      const antes = store.get("chat", []);
      // Nunca se tira una conversación sin guardarla antes como "anterior".
      if (Array.isArray(v) && !v.length && antes.length > 1) {
        setBase("chatPrevio", antes);
        setBase(k, v);
        localStorage.setItem("fondo3.chatT", String(Date.now()));
        if (window.FICHA_OK && window.USUARIO) subir({ chat_previo: antes.slice(-40) });
        return;
      }
      setBase(k, v);
      localStorage.setItem("fondo3.chatT", String(Date.now()));
      if (window.FICHA_OK && window.USUARIO) subir();
      return;
    }
    return setBase(k, v);
  };

  // "Empezar conversación nueva": dos toques para no borrarla sin querer, y opción de recuperar la anterior.
  const btn = document.getElementById("chatClear");
  if (btn) {
    let armado = 0;
    btn.onclick = () => {
      if (Date.now() - armado > 4000) { armado = Date.now(); btn.textContent = "¿Seguro? Toca otra vez para empezar de cero"; setTimeout(() => { if (Date.now() - armado >= 3900) btn.textContent = "Empezar conversación nueva"; }, 4000); return; }
      armado = 0;
      btn.textContent = "Empezar conversación nueva";
      CHAT = [];
      store.set("chat", CHAT);
      renderChat();
    };
    const rec = document.createElement("button");
    rec.className = "link";
    rec.id = "chatRecuperar";
    rec.type = "button";
    rec.textContent = "Recuperar la conversación anterior";
    rec.style.cssText = "display:block;margin:6px auto 0";
    btn.after(rec);
    const ver = () => { const p = store.get("chatPrevio", []); rec.style.display = p.length && CHAT.length <= 2 ? "block" : "none"; };
    rec.onclick = () => {
      const p = store.get("chatPrevio", []);
      if (!p.length) return;
      CHAT = [...p, ...CHAT].slice(-30);
      store.set("chat", CHAT);
      renderChat();
      ver();
    };
    const rc = renderChat;
    renderChat = function () { rc(); try { ver(); } catch (_) {} };
    ver();
  }
}
