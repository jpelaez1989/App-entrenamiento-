// Función de Supabase: crea una ruta a medida del entreno usando GraphHopper.
//
// Secreto necesario: CORREO_PERMITIDO (los correos que pueden usar la función, separados por comas).
// Secreto necesario: GRAPHHOPPER_API_KEY (plan gratuito, uso personal no comercial).
//
// Cuerpo de la petición:
// {
//   "salida":  {"lat": 40.41, "lon": -3.70},
//   "llegada": {"lat": 40.45, "lon": -3.68},   // opcional: sin llegada = ruta circular
//   "distancia_km": 15,
//   "desnivel_m": 800,                          // opcional; 0 = lo más llano posible
//   "terreno": "sendero",                       // asfalto | sendero | carretera | gravel | btt
//   "nombre": "Tirada larga de montaña",
//   "sesion": "uuid de la sesión del plan",      // opcional
//   "variante": 0                                // opcional: 1, 2… para pedir otras rutas
// }

import { createClient } from "npm:@supabase/supabase-js@2";
import { aGpx, type Candidata, mejorRuta, PERFILES, puntuar } from "./rutas.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

type Punto = { lat: number; lon: number };

async function graphhopper(clave: string, cuerpo: Record<string, unknown>): Promise<Candidata[]> {
  const r = await fetch(`https://graphhopper.com/api/1/route?key=${encodeURIComponent(clave)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ elevation: true, points_encoded: false, instructions: false, ...cuerpo }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d.message ?? `GraphHopper respondió ${r.status}`);
  return (d.paths ?? []).map((p: Record<string, any>) => ({
    distancia_m: p.distance,
    desnivel_pos_m: p.ascend ?? 0,
    puntos: p.points.coordinates,
    desnivel_neg_m: p.descend ?? 0,
  }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const clave = Deno.env.get("GRAPHHOPPER_API_KEY");
    if (!clave) throw new Error("Falta el secreto GRAPHHOPPER_API_KEY en Supabase.");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: u } = await supabase.auth.getUser(token);
    if (!u?.user) return json({ error: "Inicia sesión primero." }, 401);
    // CORREO_PERMITIDO admite varios correos separados por comas (el primero es el dueño).
    const permitidos = (Deno.env.get("CORREO_PERMITIDO") ?? "").split(/[,;\s]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
    const correo = (u!.user.email ?? "").toLowerCase();
    if (!permitidos.includes(correo)) return new Response(JSON.stringify({ error: "Esta app es privada." }), { status: 403, headers: cors });

    const b = await req.json();
    const salida: Punto = b.salida;
    const llegada: Punto | undefined = b.llegada;
    const distancia_m = Number(b.distancia_km) * 1000;
    if (!salida?.lat || !salida?.lon || !(distancia_m > 0)) return json({ error: "Faltan la salida o la distancia." }, 400);
    const terreno = PERFILES[b.terreno] ? b.terreno : "asfalto";
    const perfil = PERFILES[terreno];
    const objetivo = { distancia_m, desnivel_m: b.desnivel_m ?? null };

    const v = Math.max(0, Math.min(50, Number(b.variante) || 0)); // "Otra ruta" pide la variante 1, 2…
    let candidatas: Candidata[] = [];
    if (llegada) {
      // De A a B: pedimos rutas alternativas y elegimos la que mejor encaja.
      candidatas = await graphhopper(clave, {
        profile: perfil,
        points: [[salida.lon, salida.lat], [llegada.lon, llegada.lat]],
        algorithm: "alternative_route",
        "alternative_route.max_paths": 3,
      });
    } else {
      // Circular: probamos varias variantes y nos quedamos con la mejor.
      // "variante" cambia las semillas para que "Otra ruta" dé recorridos distintos.
      const semillas = [1, 2, 3, 4].map((x) => x + v * 4);
      const res = await Promise.allSettled(
        semillas.map((s) =>
          graphhopper(clave, {
            profile: perfil,
            points: [[salida.lon, salida.lat]],
            algorithm: "round_trip",
            "round_trip.distance": Math.round(distancia_m),
            "round_trip.seed": s,
          })
        ),
      );
      candidatas = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      if (!candidatas.length) {
        const fallo = res.find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
        throw new Error(fallo?.reason?.message ?? "No se pudo calcular la ruta.");
      }
    }

    if (!candidatas.length) throw new Error("No encuentro un camino de ese tipo entre esos puntos. Prueba otros puntos.");
    // De A a B hay pocas alternativas: "Otra ruta" va pasando a la siguiente mejor.
    const orden = [...candidatas].sort((x, y) => puntuar(x, objetivo) - puntuar(y, objetivo));
    const mejor = llegada ? orden[v % orden.length] : mejorRuta(candidatas, objetivo)!;
    const nombre = String(b.nombre ?? "Ruta de entrenamiento").slice(0, 120);
    const { data: guardada, error } = await supabase
      .from("rutas")
      .insert({
        usuario: u.user.id,
        sesion: b.sesion ?? null,
        nombre,
        perfil,
        salida,
        llegada: llegada ?? null,
        distancia_m: mejor.distancia_m,
        desnivel_pos_m: mejor.desnivel_pos_m,
        desnivel_neg_m: (mejor as any).desnivel_neg_m ?? null,
        geometria: mejor.puntos,
      })
      .select("id")
      .single();
    if (error) throw error;

    return json({
      id: guardada.id,
      distancia_km: Math.round(mejor.distancia_m / 100) / 10,
      desnivel_m: Math.round(mejor.desnivel_pos_m),
      encaje: Math.max(0, Math.round((1 - puntuar(mejor, objetivo)) * 100)), // % de parecido con lo pedido
      aviso: objetivo.desnivel_m && mejor.desnivel_pos_m < objetivo.desnivel_m * 0.6
        ? "No hay tanto desnivel cerca de la salida. Prueba otro punto de salida o haz repeticiones en la subida más dura."
        : null,
      puntos: mejor.puntos,
      gpx: aGpx(nombre, mejor.puntos),
    });
  } catch (e) {
    console.error("crear-ruta:", String((e as Error)?.message ?? e));
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
