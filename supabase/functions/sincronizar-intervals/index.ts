// Función de Supabase: trae tus entrenos y tu recuperación de intervals.icu
// (que a su vez los recibe de tu Suunto y tu Hammerhead) y los guarda en la base de datos.
//
// Secretos necesarios (se configuran en Supabase, nunca en el código):
//   INTERVALS_API_KEY   la clave de intervals.icu del dueño (los demás la guardan desde la app)
//   CORREO_PERMITIDO    los correos que pueden usar la función, separados por comas (el primero es el dueño)
// Supabase añade solo SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
//
// Uso: POST con el token del usuario conectado. Cuerpo opcional: {"dias": 90}

import { createClient } from "npm:@supabase/supabase-js@2";

const BASE = "https://intervals.icu/api/v1/athlete/0";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEPORTES: Record<string, string> = {
  Run: "running",
  TrailRun: "trail",
  VirtualRun: "running",
  Ride: "ciclismo",
  GravelRide: "ciclismo",
  MountainBikeRide: "ciclismo",
  VirtualRide: "ciclismo",
  Swim: "natacion",
  OpenWaterSwim: "natacion",
  Hike: "senderismo",
  WeightTraining: "fuerza",
};

const fecha = (d: Date) => d.toISOString().slice(0, 10);
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
const entero = (x: unknown) => (num(x) == null ? null : Math.round(x as number));

async function pedir(ruta: string, clave: string) {
  const r = await fetch(`${BASE}${ruta}`, {
    headers: { Authorization: "Basic " + btoa(`API_KEY:${clave}`), Accept: "application/json" },
  });
  if (!r.ok) throw new Error(`intervals.icu respondió ${r.status} en ${ruta}`);
  return await r.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: u, error: eu } = await supabase.auth.getUser(token);
    if (eu || !u.user) return new Response(JSON.stringify({ error: "Inicia sesión primero." }), { status: 401, headers: cors });
    const usuario = u.user.id;
    // CORREO_PERMITIDO admite varios correos separados por comas (el primero es el dueño).
    const permitidos = (Deno.env.get("CORREO_PERMITIDO") ?? "").split(/[,;\s]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
    const correo = (u.user.email ?? "").toLowerCase();
    if (!permitidos.includes(correo)) return new Response(JSON.stringify({ error: "Esta app es privada." }), { status: 403, headers: cors });

    // Cada atleta usa su propia clave de intervals.icu (la guarda desde la app).
    // El dueño de la app puede seguir usando el secreto INTERVALS_API_KEY.
    const { data: pf } = await supabase.from("perfiles").select("intervals_clave").eq("id", usuario).maybeSingle();
    const clave = String(pf?.intervals_clave ?? "").trim() || (correo === permitidos[0] ? Deno.env.get("INTERVALS_API_KEY") ?? "" : "");
    if (!clave) return new Response(JSON.stringify({ sin_conexion: true, entrenos: 0, dias_bienestar: 0, dias_con_vfc: 0, dias_con_sueno: 0 }), { headers: { ...cors, "Content-Type": "application/json" } });

    const cuerpo = await req.json().catch(() => ({}));
    const dias = Math.min(Math.max(Number(cuerpo.dias) || 45, 1), 3650);
    const hasta = new Date();
    const desde = new Date(hasta.getTime() - dias * 86400000);
    const rango = `oldest=${fecha(desde)}&newest=${fecha(hasta)}`;

    // 1. Entrenos
    const actividades: Record<string, unknown>[] = await pedir(`/activities?${rango}`, clave);
    const filasAct = actividades
      .filter((a) => a.id && a.start_date_local)
      .map((a) => ({
        usuario,
        origen: "intervals",
        id_origen: String(a.id),
        inicio: a.start_date ?? null,
        fecha: String(a.start_date_local).slice(0, 10),
        deporte: DEPORTES[String(a.type)] ?? String(a.type ?? "otro").toLowerCase(),
        nombre: a.name ?? null,
        distancia_m: num(a.distance),
        tiempo_mov_s: entero(a.moving_time),
        desnivel_m: num(a.total_elevation_gain),
        fc_media: entero(a.average_heartrate),
        fc_max: entero(a.max_heartrate),
        potencia_media: entero(a.icu_average_watts),
        potencia_normalizada: entero(a.icu_weighted_avg_watts),
        carga: num(a.icu_training_load),
        intensidad: num(a.icu_intensity),
        datos: a,
      }));
    if (filasAct.length) {
      const { error } = await supabase.from("actividades").upsert(filasAct, { onConflict: "usuario,origen,id_origen" });
      if (error) throw error;
    }

    // 2. Recuperación: sueño, pulso en reposo, VFC, forma y fatiga
    const bienestar: Record<string, unknown>[] = await pedir(`/wellness?${rango}`, clave);
    const filasBien = bienestar
      .filter((w) => w.id)
      .map((w) => ({
        usuario,
        fecha: String(w.id),
        sueno_s: entero(w.sleepSecs),
        sueno_puntuacion: entero(w.sleepScore),
        sueno_calidad: entero(w.sleepQuality),
        fc_reposo: entero(w.restingHR),
        vfc_rmssd: num(w.hrv),
        peso_kg: num(w.weight),
        forma_ctl: num(w.ctl),
        fatiga_atl: num(w.atl),
        datos: w,
        actualizado: new Date().toISOString(),
      }));
    if (filasBien.length) {
      const { error } = await supabase.from("bienestar").upsert(filasBien, { onConflict: "usuario,fecha" });
      if (error) throw error;
    }

    // 3. Tus umbrales configurados en intervals.icu (FTP, pulso umbral, pulso máximo, ritmo umbral)
    let reloj: Record<string, unknown> | null = null;
    try {
      const atleta = await pedir("", clave);
      const ajustes: Record<string, any>[] = Array.isArray(atleta?.sportSettings) ? atleta.sportSettings : [];
      const de = (tipo: string) => ajustes.find((a) => Array.isArray(a.types) && a.types.includes(tipo)) ?? {};
      const run = de("Run"), ride = de("Ride"), swim = de("Swim");
      const mps = (v: unknown) => (num(v) ? v as number : null);
      reloj = {
        ftp: entero(ride.ftp),
        fc_umbral_bici: entero(ride.lthr),
        fc_umbral_carrera: entero(run.lthr),
        fc_max: entero(run.max_hr ?? ride.max_hr),
        ritmo_umbral_s_km: mps(run.threshold_pace) ? Math.round(1000 / (run.threshold_pace as number)) : null,
        ritmo_nado_s_100: mps(swim.threshold_pace) ? Math.round(100 / (swim.threshold_pace as number)) : null,
        fc_reposo: entero(atleta?.icu_resting_hr),
        peso: num(atleta?.icu_weight ?? atleta?.weight),
      };
    } catch (e) {
      console.error("umbrales:", String((e as Error)?.message ?? e)); // seguimos sin umbrales
    }

    // 4. Tu material (zapatillas, bicis…) con sus km. intervals.icu lo recibe de Strava o lo llevas allí.
    let material: Record<string, unknown>[] = [];
    try {
      const lista = await pedir("/gear", clave);
      if (Array.isArray(lista)) {
        if (lista[0]) console.log("gear campos:", Object.keys(lista[0]).join(","));
        material = lista.map((g: Record<string, any>) => {
          const m = num(g.distance ?? g.total_distance ?? g.distance_m);
          return { id: String(g.id ?? ""), nombre: String(g.name ?? g.nickname ?? "").trim(), tipo: String(g.type ?? ""), km: m == null ? null : Math.round(m / 1000), retirado: !!(g.retired ?? g.retired_date) };
        }).filter((g) => g.nombre);
      }
    } catch (e) {
      console.error("material:", String((e as Error)?.message ?? e));
    }
    if (material.length) reloj = { ...(reloj ?? {}), material };

    await supabase.from("perfiles").upsert({ id: usuario, intervals_ultima_sincronizacion: new Date().toISOString(), ...(reloj ? { reloj } : {}) });

    const conVfc = filasBien.filter((f) => f.vfc_rmssd != null).length;
    const conSueno = filasBien.filter((f) => f.sueno_s != null).length;
    return new Response(
      JSON.stringify({ entrenos: filasAct.length, dias_bienestar: filasBien.length, dias_con_vfc: conVfc, dias_con_sueno: conSueno, umbrales: reloj, material }),
      { headers: { ...cors, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("sincronizar-intervals:", String((e as Error)?.message ?? e));
    return new Response(JSON.stringify({ error: String((e as Error).message ?? e) }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});
