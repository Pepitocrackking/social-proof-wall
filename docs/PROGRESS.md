# Progreso — Social Proof Wall

> Léelo primero tras cualquier /clear. Actualizado en cada tarea.

**Repo:** https://github.com/Pepitocrackking/social-proof-wall · **Rama:** fase-4-moderacion (PR apilado sobre fase-3-formulario)
**Fase actual:** 5 — widget-api en Go (Fase 4 COMPLETA; el usuario pidió fases 4, 5 y 6 seguidas)
**Tarea actual:** ninguna

## Siguiente paso (concreto)
Crear rama `fase-5-widget-api` desde `fase-4-moderacion`. 5.1: `apps/widget-api` (Go) `GET /v1/widgets/{space_slug}` leyendo la vista `widget_testimonials` por PostgREST con la anon key (`SUPABASE_URL`, `SUPABASE_ANON_KEY`), caché en memoria con TTL, `Cache-Control`/ETag, CORS; filtros `tag`, `limit`, `featured`. 5.2: tests + benchmark (<20 ms con caché) + Dockerfile + entrada en docker-compose.

## Último avance
2026-12-08 — Fase 4 COMPLETA: bandeja `/dashboard/spaces/[id]/inbox` (pending/approved/archived, aprobar/archivar/destacar/etiquetar/eliminar), importación manual (`imported`, `verified=false` hasta que el admin la marque), muro público `/wall/[slug]` (lee `widget_testimonials`, filtro `?tag=`), migración 0004 (validación de tags y coherencia de importadas). Tests: `node scripts/db-test.mjs supabase/tests/moderation.sql` y E2E `scripts/e2e/phase4.mjs` (22 checks).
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
| 5 | `widget-api` en Go | PENDIENTE |
| 6 | `embed-script` + Masonry + Personalizador | PENDIENTE |
| 7 | Demo, deploy y portafolio | PENDIENTE |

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
- Go: `cd apps/widget-api && go run ./cmd/server` (`/healthz` en :8080)
- E2E moderación: `node scripts/e2e/phase4.mjs` · tests SQL: `node scripts/db-test.mjs supabase/tests/moderation.sql`
- E2E formulario público: `node scripts/e2e/phase3.mjs` (con la web corriendo en :3000)
- E2E panel: `pnpm build:web && pnpm --filter web start` y `node scripts/e2e/phase2.mjs`
- Tests SQL: `node scripts/db-test.mjs` (requiere Supabase local arriba)
- Embed: `pnpm --filter embed-script build && pnpm --filter embed-script size`

## Bloqueos / pendientes del usuario
Ninguno.
