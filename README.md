# App de entrenamiento (versión personal de Jose)

Datos: Suunto Race S y Hammerhead Karoo 2 → intervals.icu → esta app.

## Qué hay hecho

| Pieza | Archivo | Qué hace |
| --- | --- | --- |
| Base de datos | `supabase/migrations/0001_esquema.sql` | Perfil, carreras, entrenos, sueño/pulso/VFC, sensaciones, plan, rutas y material. Cada usuario solo ve lo suyo. |
| Sincronizar datos | `supabase/functions/sincronizar-intervals` | Trae entrenos y recuperación (sueño, pulso en reposo, VFC, forma y fatiga) desde intervals.icu. |
| Recuperación del día | `supabase/functions/_compartido/recuperacion.ts` | Semáforo verde/ámbar/rojo con VFC, pulso en reposo, sueño y sensaciones, y ajuste del entreno del día. |
| Rutas a medida | `supabase/functions/crear-ruta` | Pide rutas a GraphHopper (circulares o de A a B), elige la que mejor encaja en distancia y desnivel y devuelve el GPX. |
| Interfaz | `web/` | El diseño del prototipo "Fondo" conectado a tus datos reales (`web/datos-reales.js`). Sin configurar, arranca en modo demostración. Se regenera con `python3 -I herramientas/portar-prototipo.py <prototipo.html> web/index.html`. |
| Entrenador (chat) | `supabase/functions/entrenador` | Claude como entrenador personal: pregunta cada mañana y después de cada entreno, guarda las respuestas y puede cambiar sesiones. Necesita el secreto `CLAVE_CLAUDE`. |
| Polar directo | `supabase/functions/polar` + `0012_conexiones.sql` | Conecta la cuenta de Polar de cada usuario (OAuth) y trae noches, Nightly Recharge (pulso y VFC) y entrenos sin pasar por intervals.icu. Polar avisa por webhook y el dato llega en minutos. Los tokens se guardan en una tabla que la app no puede leer. Desplegar con verificación de JWT desactivada (Polar llama sin sesión). |
| Pruebas | `pruebas/logica.test.ts` | `npm test` |

## Secretos (se guardan en Supabase, nunca en el código ni en el chat)

- `INTERVALS_API_KEY`: intervals.icu → Settings → Developer Settings → API key
- `GRAPHHOPPER_API_KEY`: graphhopper.com → API Keys
- `CLAVE_CLAUDE`: platform.claude.com → API Keys (pago por uso)

- `POLAR_CLIENT_ID` y `POLAR_CLIENT_SECRET`: admin.polaraccesslink.com → crear cliente. Como URL de vuelta, `https://<proyecto>.supabase.co/functions/v1/polar`.
- `POLAR_WEBHOOK_SECRET`: la `signature_secret_key` que devuelve Polar al crear el webhook (`POST /v3/webhooks` con la misma URL y los eventos `SLEEP`, `NIGHTLY_RECHARGE`, `EXERCISE`).
- `URL_APP`: dirección de la web de Fondo, a la que se vuelve tras conectar Polar.

## Pendiente

- Mapa real en la pantalla de Rutas conectado a `crear-ruta`.
- Guardar el perfil y el plan en Supabase (ahora quedan en el móvil).
- Generador del plan semanal.
- Análisis de recorridos de carrera, material y nutrición.
