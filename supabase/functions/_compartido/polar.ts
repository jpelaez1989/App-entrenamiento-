// Traducción de los datos de Polar AccessLink al formato de Fondo.
// Sin dependencias, para poder probarlo con `npm test`.

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
const entero = (x: unknown) => (num(x) == null ? null : Math.round(x as number));

// "PT1H2M3.5S" -> 3724 segundos
export function duracionIso(d: unknown): number | null {
  const m = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/.exec(String(d ?? ""));
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  return Math.round(Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0));
}

const DEPORTES: Record<string, string> = {
  RUNNING: "running",
  ROAD_RUNNING: "running",
  TREADMILL_RUNNING: "running",
  TRACK_AND_FIELD_RUNNING: "running",
  TRAIL_RUNNING: "trail",
  MOUNTAIN_RUNNING: "trail",
  ULTRARUNNING_OUTDOOR: "trail",
  CYCLING: "ciclismo",
  ROAD_BIKING: "ciclismo",
  MOUNTAIN_BIKING: "ciclismo",
  GRAVEL_BIKING: "ciclismo",
  INDOOR_CYCLING: "ciclismo",
  SWIMMING: "natacion",
  POOL_SWIMMING: "natacion",
  OPEN_WATER_SWIMMING: "natacion",
  HIKING: "senderismo",
  WALKING: "senderismo",
  STRENGTH_TRAINING: "fuerza",
};

export function deportePolar(e: Record<string, unknown>): string {
  const det = String(e["detailed-sport-info"] ?? e.detailed_sport_info ?? "").toUpperCase();
  const sport = String(e.sport ?? "").toUpperCase();
  return DEPORTES[det] ?? DEPORTES[sport] ?? (sport ? sport.toLowerCase() : "otro");
}

export function filaActividad(usuario: string, e: Record<string, any>) {
  const inicio = String(e.start_time ?? e["start-time"] ?? "");
  const hr = e.heart_rate ?? e["heart-rate"] ?? {};
  return {
    usuario,
    origen: "polar",
    id_origen: String(e.id),
    inicio: inicio || null,
    fecha: inicio.slice(0, 10),
    deporte: deportePolar(e),
    nombre: null,
    distancia_m: num(e.distance),
    tiempo_mov_s: duracionIso(e.duration),
    desnivel_m: null,
    fc_media: entero(hr.average),
    fc_max: entero(hr.maximum),
    potencia_media: null,
    potencia_normalizada: null,
    carga: num(e.training_load),
    intensidad: null,
    datos: e,
  };
}

// Una noche de /v3/users/sleep (duraciones en segundos).
export function filaSueno(usuario: string, n: Record<string, any>) {
  const fases = ["light_sleep", "deep_sleep", "rem_sleep"].map((k) => num(n[k]));
  const total = fases.every((f) => f == null) ? null : fases.reduce((a: number, f) => a + (f ?? 0), 0);
  return {
    usuario,
    fecha: String(n.date),
    origen: "polar",
    sueno_s: total,
    sueno_puntuacion: entero(n.sleep_score),
    sueno_inicio: n.sleep_start_time ?? null,
    sueno_fin: n.sleep_end_time ?? null,
    ligero_s: entero(n.light_sleep),
    profundo_s: entero(n.deep_sleep),
    rem_s: entero(n.rem_sleep),
    actualizado: new Date().toISOString(),
  };
}

// Un Nightly Recharge: pulso medio y VFC (RMSSD, ms) de la noche.
export function filaRecarga(usuario: string, r: Record<string, any>) {
  return {
    usuario,
    fecha: String(r.date),
    origen: "polar",
    fc_reposo: entero(r.heart_rate_avg),
    vfc_rmssd: num(r.heart_rate_variability_avg),
    actualizado: new Date().toISOString(),
  };
}

// Junta sueño y recarga del mismo día en una sola fila (las dos tienen la misma clave).
export function unirPorFecha<T extends { fecha: string }>(...listas: T[][]): T[] {
  const m = new Map<string, T>();
  for (const l of listas) for (const f of l) if (f.fecha && f.fecha !== "undefined") m.set(f.fecha, { ...(m.get(f.fecha) ?? {}), ...f } as T);
  return [...m.values()];
}

// Firma de los webhooks de Polar: HMAC-SHA256 del cuerpo con la clave secreta, en hexadecimal.
export async function firmaValida(cuerpo: string, firma: string, clave: string): Promise<boolean> {
  if (!firma || !clave) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(cuerpo)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  const a = hex, b = firma.trim().toLowerCase();
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
