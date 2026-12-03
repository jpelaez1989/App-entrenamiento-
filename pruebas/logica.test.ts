import { test } from "node:test";
import assert from "node:assert/strict";
import { ajustarSesion, calcularRecuperacion, type DiaBienestar } from "../supabase/functions/_compartido/recuperacion.ts";
import { aGpx, mejorRuta } from "../supabase/functions/_compartido/rutas.ts";

function historial(dias: number, vfc: number, fc: number): DiaBienestar[] {
  return Array.from({ length: dias }, (_, i) => {
    const d = new Date(Date.UTC(2026, 10, 30) - i * 86400000).toISOString().slice(0, 10);
    // pequeña variación diaria
    return { fecha: d, vfc_rmssd: vfc + ((i % 5) - 2) * 3, fc_reposo: fc + ((i % 3) - 1), sueno_s: 7.5 * 3600 };
  });
}
const hoy = (vfc: number, fc: number, h: number): DiaBienestar => ({ fecha: "2026-12-01", vfc_rmssd: vfc, fc_reposo: fc, sueno_s: h * 3600 });

test("día normal = verde", () => {
  const r = calcularRecuperacion(hoy(60, 48, 7.5), historial(30, 60, 48));
  assert.equal(r.semaforo, "verde");
  assert.equal(r.faltan_datos, false);
});

test("VFC hundida, pulso alto y poco sueño = rojo", () => {
  const r = calcularRecuperacion(hoy(35, 57, 4.5), historial(30, 60, 48));
  assert.equal(r.semaforo, "rojo");
  assert.ok(r.motivos.length >= 3);
});

test("solo dormir poco = ámbar con molestia", () => {
  const r = calcularRecuperacion(hoy(60, 48, 6), historial(30, 60, 48), { molestia: "gemelo derecho" });
  assert.equal(r.semaforo, "ambar");
});

test("sin historial no inventa la VFC", () => {
  const r = calcularRecuperacion(hoy(40, 48, 8), historial(3, 60, 48));
  assert.equal(r.datos.vfc_rango, undefined);
  assert.equal(r.semaforo, "verde");
});

test("sin ningún dato avisa de que faltan", () => {
  const r = calcularRecuperacion({ fecha: "2026-12-01" }, []);
  assert.equal(r.faltan_datos, true);
});

test("series en día ámbar pasan a rodaje Z2", () => {
  const r = calcularRecuperacion(hoy(60, 48, 6), historial(30, 60, 48), { agujetas: 4 });
  const a = ajustarSesion({ deporte: "running", tipo: "series", titulo: "6x1000", duracion_min: 60 }, r);
  assert.equal(a.ajustada, true);
  assert.equal(a.sesion.tipo, "rodaje");
  assert.equal(a.sesion.duracion_min, 48);
});

test("día rojo con fondo largo pasa a recuperación", () => {
  const r = calcularRecuperacion(hoy(35, 57, 4.5), historial(30, 60, 48));
  const a = ajustarSesion({ deporte: "ciclismo", tipo: "fondo_bici", titulo: "Fondo 4h", duracion_min: 240 }, r);
  assert.equal(a.sesion.tipo, "recuperacion");
  assert.ok((a.sesion.duracion_min ?? 0) <= 40);
});

test("verde no toca nada", () => {
  const r = calcularRecuperacion(hoy(60, 48, 8), historial(30, 60, 48));
  const s = { deporte: "trail", tipo: "subidas", titulo: "Cuestas" };
  assert.deepEqual(ajustarSesion(s, r), { sesion: s, ajustada: false });
});

test("elige la ruta que mejor encaja en distancia y desnivel", () => {
  const m = mejorRuta(
    [
      { distancia_m: 15000, desnivel_pos_m: 200, puntos: [] },
      { distancia_m: 16000, desnivel_pos_m: 780, puntos: [] },
      { distancia_m: 22000, desnivel_pos_m: 820, puntos: [] },
    ],
    { distancia_m: 15000, desnivel_m: 800 },
  );
  assert.equal(m?.distancia_m, 16000);
});

test("GPX válido y con caracteres escapados", () => {
  const g = aGpx("Ruta <dura> & bonita", [[-3.7, 40.4, 650], [-3.71, 40.41, 660]]);
  assert.match(g, /<trkpt lat="40.400000" lon="-3.700000"><ele>650.0<\/ele><\/trkpt>/);
  assert.match(g, /Ruta &lt;dura&gt; &amp; bonita/);
});

test("síntomas del ciclo 3/5 = ámbar; 2/5 no cambia nada", () => {
  assert.equal(calcularRecuperacion(hoy(60, 48, 8), historial(30, 60, 48), { sintomas_ciclo: 3 }).semaforo, "ambar");
  assert.equal(calcularRecuperacion(hoy(60, 48, 8), historial(30, 60, 48), { sintomas_ciclo: 2 }).semaforo, "verde");
});
