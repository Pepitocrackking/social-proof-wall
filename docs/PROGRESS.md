# Progreso — Social Proof Wall

> Léelo primero tras cualquier /clear. Actualizado en cada tarea.

**Repo:** (se crea en 0.7) · **Rama:** main
**Fase actual:** 0 — Fundaciones
**Tarea actual:** 0.2 — `apps/web` (Next.js) · estado: EN CURSO

## Siguiente paso (concreto)
En `d:\proyecto social\social-proof-wall`: ejecutar `pnpm dlx create-next-app@latest apps/web --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-pnpm --skip-install --yes`, luego `pnpm install`, `pnpm build:web`. Después 0.3 (Go), 0.4 (embed-script), 0.5 (docker-compose), 0.6 (`pnpm exec supabase start` + `db reset`), 0.7 (git + gh repo create).

## Último avance
2026-12-08 — Hecho 0.1: package.json raíz, pnpm-workspace.yaml, .gitignore, .env.example, `supabase init` (config.toml), migración `0001_multitenant_schema.sql` escrita (SIN aplicar/probar). Permisos totales y skill `fases` instalados.

## Fases
| # | Fase | Estado |
|---|------|--------|
| 0 | Fundaciones | EN CURSO |
| 1 | Base de datos y seguridad | PENDIENTE |
| 2 | Auth + panel base | PENDIENTE |
| 3 | Formulario público `/r/:token` | PENDIENTE |
| 4 | Moderación | PENDIENTE |
| 5 | `widget-api` en Go | PENDIENTE |
| 6 | `embed-script` + Masonry + Personalizador | PENDIENTE |
| 7 | Demo, deploy y portafolio | PENDIENTE |

## Tareas de la fase actual
- [x] 0.1 Monorepo raíz + supabase init
- [ ] 0.2 `apps/web` Next.js compila
- [ ] 0.3 `apps/widget-api` Go compila
- [ ] 0.4 `packages/embed-script` build
- [ ] 0.5 `docker-compose.yml`
- [ ] 0.6 Supabase local + migración 0001 aplicada
- [ ] 0.7 git init + repo GitHub + push

## Cómo correr el proyecto
- Instalar: `pnpm install`
- Supabase local: `pnpm exec supabase start` / `pnpm db:reset`
- Web: `pnpm dev:web`
- (Go y embed se completan en 0.3 / 0.4)

## Bloqueos / pendientes del usuario
Ninguno. Preguntas de Fase 0 ya respondidas (ver DECISIONS.md).
