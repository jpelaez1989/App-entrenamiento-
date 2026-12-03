"""Convierte el prototipo (un único HTML con datos simulados) en la app real.

Uso: python3 -I herramientas/portar-prototipo.py RUTA_PROTOTIPO.html web/index.html

Cambios que aplica (falla si alguno no encaja, para no romper nada en silencio):
1. El script principal pasa a esperar a que lleguen los datos reales.
2. Carga config.js y datos-reales.js antes.
3. Si hay datos reales, sustituye entrenos, sueño, VFC y pulso en reposo simulados.
4. La barra de sincronización muestra la sincronización real.
"""
import sys


def reemplazar(texto: str, viejo: str, nuevo: str, nombre: str) -> str:
    n = texto.count(viejo)
    if n != 1:
        sys.exit(f"No se pudo aplicar '{nombre}': el texto aparece {n} veces (se esperaba 1). ¿Ha cambiado el prototipo?")
    return texto.replace(viejo, nuevo)


def main(origen: str, destino: str) -> None:
    with open(origen, encoding="utf-8") as f:
        t = f.read()

    t = reemplazar(
        t,
        "<script>\n{\nconst $=id=>",
        '<script src="config.js"></script>\n<script type="module" src="datos-reales.js"></script>\n'
        '<script type="text/plain" id="app-principal">\n{\nconst $=id=>',
        "script principal diferido",
    )

    t = reemplazar(
        t,
        "const IMPORT=store.get('importados',[])",
        "if(window.DATOS_REALES&&DATOS_REALES.acts.length){ACTS.length=0;DATOS_REALES.acts.forEach(a=>ACTS.push({...a,f:parseIso(a.f)}))}\n"
        "const IMPORT=store.get('importados',[])",
        "entrenos reales",
    )

    t = reemplazar(
        t,
        "const SUENO=SUENO60.slice(-14)",
        "if(window.DATOS_REALES&&DATOS_REALES.w){const W=DATOS_REALES.w;[[SUENO60,'s'],[HRV60,'h'],[RHR60,'r']].forEach(([arr,k])=>{if(W[k]){arr.length=0;arr.push(...W[k])}})}\n"
        "const SUENO=SUENO60.slice(-14)",
        "sueño, VFC y pulso reales",
    )

    t = reemplazar(
        t,
        "function sincronizar(){if(!conectado())return renderSync();",
        "function sincronizar(){if(window.DATOS_REALES){SYNC.last=DATOS_REALES.sincronizado;SYNC.log=DATOS_REALES.log;renderSync();return}if(!conectado())return renderSync();",
        "sincronización real",
    )

    # Entrenador real: usa la función "entrenador" de Supabase si está disponible.
    t = reemplazar(
        t,
        "try{if(window.claude&&claude.use)SAMPLE=",
        "try{if(window.SAMPLE_REAL)SAMPLE=window.SAMPLE_REAL;else if(window.claude&&claude.use)SAMPLE=",
        "entrenador real",
    )
    # El entrenador no pierde sus propias preguntas: el contexto va delante de la conversación.
    t = reemplazar(
        t,
        "while(h[0].role!=='user')h.shift();h[0]={role:'user',content:contexto()+'\\n\\nMensaje del atleta:\\n'+h[0].content};",
        "h.unshift({role:'user',content:contexto()+'\\n\\nConversación reciente con el atleta a continuación.'});",
        "historial del chat",
    )
    # Herramienta para guardar lo que responde el atleta.
    t = reemplazar(
        t,
        "tools:[{...TOOL,execute:",
        "tools:[...(window.registrarRespuestas?[{...TOOL_RESP,execute:i=>window.registrarRespuestas(i)}]:[]),{...TOOL,execute:",
        "herramienta de respuestas",
    )
    t = reemplazar(
        t,
        "const TOOL={name:'cambiar_sesion',",
        "const TOOL_RESP={name:'registrar_respuestas',description:'Guarda lo que el atleta responde a tus preguntas de la mañana (momento manana) o de después de entrenar (momento post). Rellena solo lo que haya dicho.',inputSchema:{type:'object',properties:{momento:{type:'string',enum:['manana','post']},energia:{type:'integer',minimum:1,maximum:5},agujetas:{type:'integer',minimum:1,maximum:5},estres:{type:'integer',minimum:1,maximum:5},motivacion:{type:'integer',minimum:1,maximum:5},sintomas_ciclo:{type:'integer',minimum:0,maximum:5},rpe:{type:'integer',minimum:1,maximum:10},sensaciones:{type:'string'},molestia:{type:'string'},nota:{type:'string'}},required:['momento']}};\n"
        "async function chequeoEntrenador(){if(!window.SAMPLE_REAL||SAMPLE!==window.SAMPLE_REAL)return;const k=iso(hoy),E=store.get('chequeos',{});let tipo=null,detalle='',clave='';\n"
        " if(E.manana!==k)tipo='manana';else{const ult=allActs().filter(a=>a.f>=addD(hoy,-1)).pop();if(ult){clave=iso(ult.f)+'|'+Math.round(ult.min);if(E.post!==clave){tipo='post';detalle=`${SPORTN[ult.sp]} de ${fmtMin(ult.min)}, ${dec(ult.km)} km y ${ult.up} m de desnivel${ult.nombre?' (\"'+ult.nombre+'\")':''}`}}}\n"
        " if(!tipo)return;const pedido=tipo==='manana'?'INICIO DEL DÍA. Escribe tú primero, como su entrenador: saluda por su nombre, comenta en una frase cómo ha dormido y cómo está su recuperación con los datos de esta noche, recuérdale el entreno de hoy y hazle 2 o 3 preguntas cortas (energía de 1 a 5, agujetas o molestias, estrés'+(P.sexo==='m'?', y si registra el ciclo, síntomas de 0 a 5':'')+'). No cambies el plan todavía.':'DESPUÉS DEL ENTRENO. Acaba de terminar: '+detalle+'. Escribe tú primero: comenta en una frase algo concreto de lo que ha hecho y hazle 2 o 3 preguntas (esfuerzo percibido de 1 a 10, sensaciones y si ha notado alguna molestia).';\n"
        " try{const r=await SAMPLE([{role:'user',content:contexto()+'\\n\\n'+pedido}],{});if(!r.text)return;CHAT.push({role:'assistant',content:r.text});CHAT=CHAT.slice(-30);store.set('chat',CHAT);if(tipo==='manana')E.manana=k;else E.post=clave;store.set('chequeos',E);renderAll()}catch(e){}}\n"
        "const TOOL={name:'cambiar_sesion',",
        "pregunta de la mañana y tras entrenar",
    )
    t = reemplazar(
        t,
        "'Sin IA ahora mismo: respondo con reglas básicas'})();",
        "'Sin IA ahora mismo: respondo con reglas básicas';chequeoEntrenador()})();",
        "lanzar el chequeo",
    )

    t = reemplazar(t, "<title>Fondo · prototipo</title>", "<title>Fondo</title>", "título")
    t = reemplazar(t, ' <span class="pill" style="margin-left:6px">Prototipo</span>', "", "etiqueta Prototipo")
    t = reemplazar(t, "Últimos 90 días · atleta de ejemplo", "Últimos 90 días", "subtítulo de datos")

    with open(destino, "w", encoding="utf-8") as f:
        f.write(t)
    print(f"App generada en {destino}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
