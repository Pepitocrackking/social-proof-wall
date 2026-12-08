# Progreso — Social Proof Wall

> Léelo primero tras cualquier /clear. Actualizado en cada tarea.

**Repo:** https://github.com/Pepitocrackking/social-proof-wall · **Rama:** fase-6-embed (PR apilado sobre fase-5-widget-api)
**Fase actual:** 7 — Demo, deploy y portafolio (Fases 4, 5 y 6 COMPLETAS)
**Tarea actual:** ninguna

## Siguiente paso (concreto)
Hacer la ronda de preguntas de la Fase 7 (AskUserQuestion, todas juntas: dónde desplegar web / widget-api / Supabase cloud, dominio, si hay cuenta en Vercel/Fly/Railway/Render, tipo de demo pública). Crear rama `fase-7-demo-deploy` desde `fase-6-embed`. Pendientes técnicos ya anotados: confirmar email + SMTP en producción, `x-forwarded-for` detrás de proxy, `EMBED_API_URL` en el build del embed (`pnpm build:embed`), `CORS_ORIGINS` y `NEXT_PUBLIC_*` en producción, README de portafolio con capturas.

## Último avance
2026-12-08 — Fase 6 COMPLETA: `packages/embed-script` (TS vanilla, 6,1 KB / 2,9 KB gzip) con Shadow DOM, Masonry por columnas CSS, tema claro/oscuro/auto (reacciona al sistema), radio, color, límite, tag, featured, `data-target` y API `SocialProofWall.mount()`; contenido pintado solo con `textContent` y URLs http(s). Personalizador en `/dashboard/spaces/[id]/widget` con vista previa en vivo (monta el widget real) y botón Copiar código. E2E `scripts/e2e/phase6.mjs` (32 checks, web externa en otro origen, XSS, errores) + `node --test` (5 tests).
2026-12-08 — Fase 5 COMPLETA: `apps/widget-api` (Go, solo stdlib): `GET /v1/widgets/{slug}?tag=&limit=&featured=` leyendo `widget_testimonials` vía PostgREST (anon key), caché en memoria (TTL 30 s, colapso de cargas, stale-if-error, máx. 1000 entradas), ETag/304, `Cache-Control`, CORS configurable. ~2 ms con caché (curl), 0,25 ms/op en benchmark. Tests con `-race`, Dockerfile (21 MB, healthcheck) y docker-compose verificado (`healthy`).
2026-12-08 — Fase 4 COMPLETA: bandeja `/dashboard/spaces/[id]/inbox` (pending/approved/archived, aprobar/archivar/destacar/etiquetar/eliminar), importación manual (`imported`, `verified=false` hasta que el admin la marque), muro público `/wall/[slug]` (lee `widget_testimonials`, filtro `?tag=`), migración 0004 (validación de tags y coherencia de importadas). Tests: `node scripts/db-test.mjs supabase/tests/moderation.sql` y E2E `scripts/e2e/phase4.mjs` (21 checks).
2026-12-08 — Fase 3 COMPLETA: página `/r/[token]` con branding, `POST /api/r/[token]` (rate limit 10/10min por IP → 429, validación por magic bytes, avatar ≤2MB + ≤3 imágenes ≤5MB, subida con service_role, RPC atómica, limpieza de huérfanos), estados usado/expirado/revocado/inexistente (migración 0003). E2E `scripts/e2e/phase3.mjs` (33 checks).
2026-12-08 — Fase 2 COMPLETA: Supabase SSR + proxy, login/registro/logout (email+contraseña), onboarding (`create_organization`), CRUD de spaces (con logo), generador/revocación de enlaces. E2E en Chrome: `scripts/e2e/phase2.mjs` (15 checks).
2026-12-08 — Fase 1 COMPLETA: migración 0002 (rate limit 10/10min por IP en Postgres, expiración 30 días, RPC públicas solo service_role, validación de media), seed demo, tests SQL (31 checks) en `supabase/tests/rls_and_tokens.sql` vía `node scripts/db-test.mjs`.
2026-12-08 — Fase 0 COMPLETA: monorepo + Next.js + Go + embed-script + docker-compose + Supabase local con migración 0001 aplicada y verificada (RLS, token de un solo uso, aislamiento entre organizaciones).

## Fases
| # | Fase | Estado |
|---|------|--------|
| 0 | Fundaciones | COMPLETA |
| 1 | Base de datos y seguridad | COMPLETA |
| 2 | Auth + panel base | COMPLETA |
| 3 | Formulario público `/r/:token` | COMPLETA |
| 4 | Moderación | COMPLETA |
| 5 | `widget-api` en Go | COMPLETA |
| 6 | `embed-script` + Masonry + Personalizador | COMPLETA |
| 7 | Demo, deploy y portafolio | PENDIENTE |

## Tareas de la fase 6 (todas hechas)
- [x] 6.1 embed-script: Shadow DOM, Masonry, tema claro/oscuro/auto, radio, color, filtros (<15 KB)
- [x] 6.2 Personalizador en vivo en el panel + copiar código
- [x] 6.3 E2E en Chrome con web externa de otro origen

## Tareas de la fase 5 (todas hechas)
- [x] 5.1 Endpoint `/v1/widgets/{slug}` con caché, ETag, CORS, filtros tag/limit/featured
- [x] 5.2 Tests (`go test -race ./...`), benchmark, Dockerfile y docker-compose

## Tareas de la fase 4 (todas hechas)
- [x] 4.1 Bandeja pending/approved/archived con acciones de un clic (RLS admin+)
- [x] 4.2 Tags por categoría (lista libre por space) y destacar
- [x] 4.3 Importación manual (origen + marcar verificada) y vista pública `/wall/[slug]`

## Tareas de la fase 3 (todas hechas)
- [x] 3.1 Página `/r/[token]` con branding, rating, avatar, imágenes
- [x] 3.2 Ruta server-side: validación, subida (service_role), RPC atómica
- [x] 3.3 Rate limit por IP (11ª petición → 429)
- [x] 3.4 Estados enlace usado / expirado / revocado / inválido

## Tareas de la fase 2 (todas hechas)
- [x] 2.1 Cliente Supabase SSR, proxy, login/registro/logout
- [x] 2.2 Onboarding `create_organization`
- [x] 2.3 CRUD de spaces (nombre, slug, logo, headline, preguntas, color)
- [x] 2.4 Generador/revocación de enlaces `/r/:token`

## Tareas de la fase 1 (todas hechas)
- [x] 1.1 Migración 0002: rate limit, expiración, hardening
- [x] 1.2 Tests RLS + token + rate limit (`node scripts/db-test.mjs`)
- [x] 1.3 Seed de demo (`supabase/seed.sql`, se aplica con `pnpm db:reset`)

## Tareas de la fase 0 (todas hechas)
- [x] 0.1 Monorepo raíz + supabase init
- [x] 0.2 `apps/web` Next.js compila y lint ok
- [x] 0.3 `apps/widget-api` Go compila (`/healthz`)
- [x] 0.4 `packages/embed-script` build (0.21 KB)
- [x] 0.5 `docker-compose.yml` válido
- [x] 0.6 Supabase local + migración 0001 aplicada y probada
- [x] 0.7 git + repo GitHub público + push

## Cómo correr el proyecto
- Instalar: `pnpm install`
- Supabase local: `node_modules/.bin/supabase.cmd start` (Studio http://127.0.0.1:54423)
- Web: `pnpm dev:web` · build: `pnpm build:web`
- Go: `cd apps/widget-api && SUPABASE_ANON_KEY=<anon> go run ./cmd/server` (`/healthz` en :8080) · tests: `go test -race ./...` · bench: `go test -run xxx -bench . ./internal/api`
- Docker: `SUPABASE_ANON_KEY=<anon> docker compose up -d --build widget-api`
- E2E moderación: `node scripts/e2e/phase4.mjs` · tests SQL: `node scripts/db-test.mjs supabase/tests/moderation.sql`
- E2E formulario público: `node scripts/e2e/phase3.mjs` (con la web corriendo en :3000)
- E2E panel: `pnpm build:web && pnpm --filter web start` y `node scripts/e2e/phase2.mjs`
- Tests SQL: `node scripts/db-test.mjs` (requiere Supabase local arriba)
- Embed: `pnpm build:embed` (build + copia a `apps/web/public/embed.js`; `EMBED_API_URL=https://api... ` fija la API por defecto) · `pnpm --filter embed-script size|test|typecheck`
- E2E widget (requiere web :3000 + widget-api :8080): `node scripts/e2e/phase6.mjs`
- Regresión completa: phase2/3/4/6 E2E + `node scripts/db-test.mjs` (+ `supabase/tests/moderation.sql`) + `go test -race ./...` + `pnpm --filter embed-script test`

## Bloqueos / pendientes del usuario
Ninguno.
