# Registro anónimo de partidas

Una función de Cloudflare (`worker.ts`) con una base de datos D1. El juego envía cada semana de partida y al
terminar; el panel docente está en `/panel`, protegido con clave.

## Qué se guarda

Planta, día alcanzado, decisiones, avisos contestados, resultado y los fallos que señala el informe, con un
código al azar por partida y la fecha (sin hora). No se guardan nombre, correo, IP, semilla ni cookies.
Cloudflare trata la IP para entregar la petición, como cualquier alojamiento.

Los envíos no van autenticados: alguien con conocimientos podría mandar partidas falsas. Sirve para docencia,
no para evaluar ni calificar a nadie.

## Activarlo (una sola vez), desde esta carpeta

    npx wrangler login
    npx wrangler d1 create brote-stats --jurisdiction eu

Copia el `database_id` que aparece en `wrangler.toml`. Después:

    npx wrangler deploy
    npx wrangler secret put PANEL_KEY

Por último, en GitHub: Settings → Secrets and variables → Actions → Variables → `STATS_URL`, con la
dirección que ha mostrado `deploy` (sin barra final), y vuelve a lanzar el despliegue. Sin esa variable el
juego no envía nada.

El panel se abre en `<dirección>/panel`: el usuario puede ser cualquiera y la contraseña es `PANEL_KEY`.
