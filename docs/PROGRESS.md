# Progreso — Social Proof Wall

> Léelo primero tras cualquier /clear. Actualizado en cada tarea.

**Repo:** https://github.com/Pepitocrackking/social-proof-wall · **Rama:** fase-2-auth-panel (PR apilado sobre fase-1-db)
**Fase actual:** 3 — Formulario público `/r/:token` (Fase 2 COMPLETA)
**Tarea actual:** ninguna

## Siguiente paso (concreto)
Crear rama `fase-3-formulario` desde `fase-2-auth-panel`. Tareas: 3.1 página `/r/[token]` con branding del space; 3.2 ruta server-side `POST` (Server Action o route handler) que: rate limit por IP (`check_rate_limit('submit_testimonial', ip, 10, '10 minutes')` con service_role), valida token (`get_review_request`), sube avatar (≤2MB) e imágenes (≤3, ≤5MB, jpg/png/webp) a Storage con service_role y llama `submit_testimonial`; 3.3 estados enlace usado/inválido/expirado; 3.4 e2e (11ª petición rechazada, 2º uso falla). Supabase local + `.env.local` (ya creado, gitignored).

## Último avance
2026-12-08 — Fase 2 COMPLETA: Supabase SSR + proxy, login/registro/logout (email+contraseña), onboarding (`create_organization`), CRUD de spaces (con logo), generador/revocación de enlaces. E2E en Chrome: `scripts/e2e/phase2.mjs` (15 checks).
2026-12-08 — Fase 1 COMPLETA: migración 0002 (rate limit 10/10min por IP en Postgres, expiración 30 días, RPC públicas solo service_role, validación de media), seed demo, tests SQL (31 checks) en `supabase/tests/rls_and_tokens.sql` vía `node scripts/db-test.mjs`.
2026-12-08 — Fase 0 COMPLETA: monorepo + Next.js + Go + embed-script + docker-compose + Supabase local con migración 0001 aplicada y verificada (RLS, token de un solo uso, aislamiento entre organizaciones).

## Fases
| # | Fase | Estado |
|---|------|--------|
| 0 | Fundaciones | COMPLETA |
| 1 | Base de datos y seguridad | COMPLETA |
| 2 | Auth + panel base | COMPLETA |
| 3 | Formulario público `/r/:token` | PENDIENTE |
| 4 | Moderación | PENDIENTE |
| 5 | `widget-api` en Go | PENDIENTE |
| 6 | `embed-script` + Masonry + Personalizador | PENDIENTE |
| 7 | Demo, deploy y portafolio | PENDIENTE |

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
- E2E panel: `pnpm build:web && pnpm --filter web start` y `node scripts/e2e/phase2.mjs`
- Tests SQL: `node scripts/db-test.mjs` (requiere Supabase local arriba)
- Embed: `pnpm --filter embed-script build && pnpm --filter embed-script size`

## Bloqueos / pendientes del usuario
Ninguno.
