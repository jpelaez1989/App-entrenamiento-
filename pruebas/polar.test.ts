import { test } from "node:test";
import assert from "node:assert/strict";
import { duracionIso, filaActividad, filaRecarga, filaSueno, firmaValida, unirPorFecha } from "../supabase/functions/_compartido/polar.ts";

test("duración ISO de Polar a segundos", () => {
  assert.equal(duracionIso("PT2H44M"), 9840);
  assert.equal(duracionIso("PT45M30.5S"), 2731);
  assert.equal(duracionIso("PT"), null);
  assert.equal(duracionIso(undefined), null);
});

test("entreno de Polar a actividad de Fondo", () => {
  const f = filaActividad("u1", { id: 123, start_time: "2026-12-07T08:01:00", duration: "PT1H", distance: 10500, sport: "RUNNING", detailed_sport_info: "TRAIL_RUNNING", heart_rate: { average: 141.4, maximum: 170 }, training_load: 88 });
  assert.equal(f.origen, "polar");
  assert.equal(f.id_origen, "123");
  assert.equal(f.fecha, "2026-12-07");
  assert.equal(f.deporte, "trail");
  assert.equal(f.tiempo_mov_s, 3600);
  assert.equal(f.fc_media, 141);
  assert.equal(f.carga, 88);
});

test("noche y recarga del mismo día se juntan en una fila", () => {
  const s = filaSueno("u1", { date: "2026-12-08", light_sleep: 14000, deep_sleep: 5000, rem_sleep: 6000, sleep_score: 81, sleep_start_time: "2026-12-07T23:10:00+01:00" });
  const r = filaRecarga("u1", { date: "2026-12-08", heart_rate_avg: 47.6, heart_rate_variability_avg: 62 });
  assert.equal(s.sueno_s, 25000);
  const [d] = unirPorFecha<any>([s], [r]);
  assert.equal(d.sueno_s, 25000);
  assert.equal(d.fc_reposo, 48);
  assert.equal(d.vfc_rmssd, 62);
  assert.equal(d.sueno_puntuacion, 81);
});

test("noche sin fases no inventa horas de sueño", () => {
  assert.equal(filaSueno("u1", { date: "2026-12-08" }).sueno_s, null);
});

test("firma del webhook", async () => {
  const cuerpo = '{"event":"SLEEP","user_id":1}';
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode("secreto"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const hex = [...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(cuerpo)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  assert.equal(await firmaValida(cuerpo, hex, "secreto"), true);
  assert.equal(await firmaValida(cuerpo + " ", hex, "secreto"), false);
  assert.equal(await firmaValida(cuerpo, hex, ""), false);
});
