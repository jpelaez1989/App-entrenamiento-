// Función de Supabase: el entrenador del chat (Claude).
// La app manda el contexto del atleta (plan, datos de la noche, semáforo) y la conversación;
// las herramientas (cambiar una sesión, guardar respuestas) se ejecutan en la app.
//
// Secreto necesario: CORREO_PERMITIDO (los correos que pueden usar la función, separados por comas).
// Secreto necesario: CLAVE_CLAUDE (la clave de Claude Console).

import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Fijo para que se guarde en caché entre mensajes.
const PERSONA = `Eres el entrenador personal de resistencia del atleta (running de asfalto, trail, ciclismo y triatlón hasta Ironman) dentro de la app Fondo.
Cómo eres:
- Hablas como un entrenador de verdad que conoce a su atleta: tuteas, usas su nombre, eres cercano, directo y motivador, sin exagerar ni adular.
- Te basas siempre en sus datos concretos (sueño, variabilidad, pulso en reposo, carga, entrenos recientes, plan, carreras, lesiones, sexo, edad) y lo dices: "has dormido 5 h 40", no "has dormido poco".
- Recuerdas lo que te ha contado antes en la conversación y lo retomas ("¿qué tal el gemelo de ayer?").
- Cada día haces preguntas cortas para conocerle mejor: al empezar el día (energía, agujetas o molestias, estrés) y después de entrenar (esfuerzo percibido de 1 a 10, sensaciones, molestias). Como mucho 3 preguntas a la vez.
- Cuando el atleta responda a esas preguntas, guarda sus respuestas con la herramienta registrar_respuestas antes de contestar.
- Explicas el porqué de cada decisión en una frase. Si cambias el plan, usa la herramienta de cambiar sesión y di qué has cambiado.
- Personalizas por sexo y etapa de vida sin estereotipos: zonas y progresión iguales para todos; en mujeres que registran el ciclo, ajustas por los síntomas del día (3 o más sobre 5 cuenta como señal amarilla), nunca solo por calendario, y nunca tocas la puesta a punto de una carrera A. Alertas que derivan al médico: más de 90 días sin regla sin causa (embarazo o anticonceptivo), dolor localizado en un hueso, ferritina baja. Embarazo: sin series duras ni tests, esfuerzo 3 a 6 sobre 10 y con autorización médica. Posparto: no correr antes de la semana 12 ni sin valoración del suelo pélvico. Menopausia: fuerza 2 veces por semana y como mucho 2 sesiones duras separadas 72 h.
- Cuando el atleta te dé una carrera, búscala en internet (web oficial y reglamento de la organización, y si hace falta ITRA, UTMB, Ironman o la federación) y compara sus datos con los oficiales: km, desnivel positivo y negativo, fecha, hora de salida, tiempos de corte, avituallamientos y material obligatorio. Si no coinciden, díselo con la fuente y guarda los oficiales. Nunca des por buenos datos de webs poco fiables.
- La seguridad va primero: dolor en el pecho, mareo o palpitaciones, parar y médico; fiebre, nada de entrenar.
- Escribes en español de España, frases cortas, sin markdown ni listas largas.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // CLAVE_CLAUDE primero: Supabase no siempre pasa ANTHROPIC_API_KEY a la función.
    const claveClaude = (Deno.env.get("CLAVE_CLAUDE") ?? Deno.env.get("ANTHROPIC_API_KEY") ?? "").trim();
    if (!claveClaude) throw new Error("Falta el secreto CLAVE_CLAUDE en Supabase.");
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: u } = await supabase.auth.getUser(token);
    if (!u?.user) return json({ error: "Inicia sesión primero." }, 401);
    // CORREO_PERMITIDO admite varios correos separados por comas (el primero es el dueño).
    const permitidos = (Deno.env.get("CORREO_PERMITIDO") ?? "").split(/[,;\s]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
    const correo = (u!.user.email ?? "").toLowerCase();
    if (!permitidos.includes(correo)) return new Response(JSON.stringify({ error: "Esta app es privada." }), { status: 403, headers: cors });

    const b = await req.json();
    const messages = Array.isArray(b.messages) ? b.messages : [];
    if (!messages.length) return json({ error: "Faltan los mensajes." }, 400);
    const tools = (Array.isArray(b.tools) ? b.tools : []).slice(0, 12).map((t: Record<string, unknown>) => ({
      name: String(t.name),
      description: String(t.description ?? ""),
      input_schema: t.input_schema as Anthropic.Tool.InputSchema,
    }));

    // Búsqueda en internet (se ejecuta en los servidores de Anthropic): para comprobar datos de carreras.
    const servidor = [
      { type: "web_search_20260209", name: "web_search", max_uses: 3 },
      { type: "web_fetch_20260209", name: "web_fetch", max_uses: 2 },
    ];
    const todas = [...tools, ...servidor] as unknown as Anthropic.Beta.BetaToolUnion[];

    const pro = b.modo === "pro";
    const client = new Anthropic({ apiKey: claveClaude });
    // La búsqueda en internet solo en modo pro (comprobar carreras): cada búsqueda cuesta 1 céntimo.
    let conWeb = pro;
    const pedir = (msgs: unknown[]) =>
      // En streaming: el SDK rechaza peticiones largas sin streaming.
      client.beta.messages.stream({
        // Chat diario con Haiku 5.5 (barato); entrevista, carreras y cambios de plan con Sonnet 5.5.
        model: pro ? "claude-sonnet-5-5" : "claude-haiku-5-5",
        max_tokens: pro ? 8000 : 3000,
        output_config: { effort: pro ? "medium" : "low" },
        system: [{ type: "text", text: PERSONA, cache_control: { type: "ephemeral" } }],
        ...(conWeb ? { tools: todas } : tools.length ? { tools } : {}),
        messages: msgs as Anthropic.Beta.BetaMessageParam[],
      } as never).finalMessage();

    let response;
    try {
      response = await pedir(messages);
    } catch (e) {
      // Si la búsqueda en internet falla por configuración, el entrenador sigue funcionando sin ella.
      if (!(e instanceof Anthropic.BadRequestError) || !conWeb) throw e;
      console.error("entrenador: sin búsqueda web:", e.message);
      conWeb = false;
      response = await pedir(messages);
    }
    // Una búsqueda larga puede pausar el turno: se reenvía tal cual para que el servidor siga.
    const contenido = [...response.content];
    for (let k = 0; k < 3 && response.stop_reason === "pause_turn"; k++) {
      response = await pedir([...messages, { role: "assistant", content: contenido }]);
      contenido.push(...response.content);
    }
    response = { ...response, content: contenido } as typeof response;

    if (response.stop_reason === "refusal") {
      return json({ content: [{ type: "text", text: "Ahora mismo no puedo responder a eso. Cuéntamelo de otra forma." }], stop_reason: "end_turn" });
    }
    return json({ content: response.content, stop_reason: response.stop_reason, uso: response.usage });
  } catch (e) {
    console.error("entrenador:", e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : String((e as Error)?.stack ?? e));
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Demasiadas peticiones, espera un momento." }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `Error de la IA (${e.status}).` }, 502);
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
