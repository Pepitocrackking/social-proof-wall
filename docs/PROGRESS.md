# Progreso — Social Proof Wall

> Léelo primero tras cualquier /clear. Actualizado en cada tarea.

**Repo:** https://github.com/Pepitocrackking/social-proof-wall · **Rama:** main
**Fase actual:** 1 — Base de datos y seguridad (NO iniciada; falta ronda de preguntas)
**Tarea actual:** ninguna

## Siguiente paso (concreto)
Al recibir "continúa": crear rama `fase-1-db`, hacer la ronda única de preguntas de la Fase 1 (ver abajo), y ejecutar. Supabase local debe estar arriba: `node_modules/.bin/supabase.cmd start` (puertos 54421/54422/54423). Base: `supabase/tests/smoke_multitenant.sql` ya valida RLS + token de un solo uso.

### Preguntas a hacer al abrir la Fase 1
1. Rate limit por IP: ¿límite concreto (ej. 5 envíos / 10 min por IP) y dónde vive el contador? (tabla Postgres `rate_limits` — recomendado, sin infra extra — vs. Redis/Upstash).
2. ¿Expiración por defecto de los enlaces (ej. 30 días, sin expiración, configurable por enlace)?
3. ¿Seed de demo con datos de ejemplo (organización + space + 6 reseñas) para el portafolio?
4. ¿Mantener `memberships` solo con roles owner/admin/member o simplificar?

## Último avance
2026-12-08 — Fase 0 COMPLETA: monorepo + Next.js + Go + embed-script + docker-compose + Supabase local con migración 0001 aplicada y verificada (RLS, token de un solo uso, aislamiento entre organizaciones).

## Fases
| # | Fase | Estado |
|---|------|--------|
| 0 | Fundaciones | COMPLETA |
| 1 | Base de datos y seguridad | PENDIENTE |
| 2 | Auth + panel base | PENDIENTE |
| 3 | Formulario público `/r/:token` | PENDIENTE |
| 4 | Moderación | PENDIENTE |
| 5 | `widget-api` en Go | PENDIENTE |
| 6 | `embed-script` + Masonry + Personalizador | PENDIENTE |
| 7 | Demo, deploy y portafolio | PENDIENTE |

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
- Embed: `pnpm --filter embed-script build && pnpm --filter embed-script size`

## Bloqueos / pendientes del usuario
Ninguno.
