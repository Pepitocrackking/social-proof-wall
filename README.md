# Social Proof Wall — "Wall of Love"

Micro-SaaS de **reseñas verificadas**: un negocio envía un enlace por compra, el cliente deja su reseña en menos de 30 s (texto, estrellas, avatar y hasta 3 imágenes), el dueño la modera desde un panel y la muestra en cualquier web con un widget Masonry de una sola línea.

![Demo](docs/img/demo.png)

## Qué demuestra este proyecto

| Capa | Tecnología | Detalle |
|---|---|---|
| Panel + formulario público | Next.js 16 (App Router, Cache Components), TypeScript, Tailwind | Auth con Supabase SSR, Server Actions, Route Handler con validación por *magic bytes* |
| Base de datos y seguridad | Supabase (Postgres + RLS + Storage) | Multi-tenant `organizations → memberships → spaces → testimonials`, aislado con RLS; 31 + checks SQL |
| API de lectura | **Go** (solo stdlib) | `GET /v1/widgets/{slug}`: caché en memoria con colapso de cargas, *stale-if-error*, ETag/304, CORS; ~2 ms con caché; imagen Docker de 21 MB |
| Widget embebible | TypeScript vanilla → `embed.js` | 6,1 KB (2,9 KB gzip), Shadow DOM, Masonry CSS, tema claro/oscuro/auto, sin `innerHTML` (anti-XSS) |

### Reglas de producto que el código hace cumplir
- **1 enlace = 1 compra = 1 reseña.** Al enviar, el token queda `used`; un envío concurrente con el mismo token produce 1×201 y el resto 410 (RPC atómica, probado con 3 envíos simultáneos).
- **Rate limit por IP** en el envío público (10 / 10 min → `429` + `Retry-After`), contado en Postgres (sin Redis).
- **Aislamiento multi-tenant** con RLS: un usuario no ve nada de otra organización; `anon` no puede escribir ni llamar a las RPC de envío.

## Capturas

| Formulario público | Bandeja de moderación |
|---|---|
| ![Formulario](docs/img/formulario.png) | ![Bandeja](docs/img/bandeja.png) |

| Personalizador en vivo | Muro público |
|---|---|
| ![Personalizador](docs/img/personalizador.png) | ![Muro](docs/img/muro.png) |

## Pruébalo (demo en vivo)

- Web: https://social-proof-wall.vercel.app (Vercel) · demo: https://social-proof-wall.vercel.app/demo
- API del widget: https://social-proof-wall-api.fly.dev/v1/widgets/aurora (Fly.io, Go)
- Datos: Supabase cloud

Abre `/demo`: genera un enlace de un solo uso, envía una reseña, apruébala en el panel con la cuenta de demo y mira cómo aparece en el widget.

## Embeber el widget

```html
<script src="https://TU-WEB/embed.js"
        data-space="aurora" data-api="https://TU-API"
        data-theme="auto" data-radius="12" data-color="#6d28d9" data-limit="12" async></script>
```
Opciones: `data-theme` (`light|dark|auto`), `data-radius`, `data-color`, `data-limit`, `data-tag`, `data-featured`, `data-target` (selector donde montarlo). También `SocialProofWall.mount(el, opciones)`.

## Estructura

```text
apps/web            Panel SaaS + /r/:token + /wall/:slug + /demo   (Next.js)
apps/widget-api     API de lectura de widgets                      (Go)
packages/embed-script  embed.js                                    (TypeScript)
supabase/           migraciones 0001–0004, seed, tests SQL
scripts/            tests SQL (db-test.mjs) y E2E con Chrome (e2e/phaseN.mjs)
docs/               PLAN, PROGRESS, DECISIONS, DEPLOY, MANUAL
```

## Ejecutar en local

Requisitos: Node 20+, pnpm, Go 1.22+, Docker.

```bash
pnpm install
node_modules/.bin/supabase start          # Postgres/Auth/Storage en puertos 54421-54424
pnpm db:reset                             # migraciones + seed (usuario demo@socialproofwall.dev / demo-password-123)
cp .env.example apps/web/.env.local       # rellena las claves que imprime `supabase status`
pnpm build:web && pnpm --filter web start # http://localhost:3000
cd apps/widget-api && SUPABASE_ANON_KEY=<anon> go run ./cmd/server   # http://localhost:8080
```

### Todo en Docker (web + widget-api)
```bash
export SUPABASE_ANON_KEY=<anon> SUPABASE_SERVICE_ROLE_KEY=<service_role>   # de `supabase status`
docker compose up -d --build        # web :3000 y widget-api :8080 (Supabase sigue con su CLI)
```

## Pruebas

```bash
node scripts/db-test.mjs                                   # RLS, token de un solo uso, rate limit
node scripts/db-test.mjs supabase/tests/moderation.sql
node scripts/e2e/phase2.mjs … phase7.mjs                   # E2E en Chrome (web y widget-api arriba)
(cd apps/widget-api && go test -race ./...)                # + benchmark: go test -run xxx -bench . ./internal/api
pnpm --filter embed-script test
```

## Despliegue

Web en Vercel, `widget-api` en Fly.io, Supabase en la nube. Guía paso a paso en [docs/DEPLOY.md](docs/DEPLOY.md).

## Fuera de alcance (futuro)
Carrusel, badge de promedio, video, invitaciones de equipo.
