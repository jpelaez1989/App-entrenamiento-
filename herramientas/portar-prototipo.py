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
