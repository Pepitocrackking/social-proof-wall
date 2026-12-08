# Decisiones — Social Proof Wall

> Solo se agrega. Respuestas del usuario y decisiones técnicas (el "por qué").

## Producto (2026-12-08)
- **Go widget-api:** SÍ, dentro del monorepo (`apps/widget-api`) para destacar experiencia en Go.
- **Evidencia:** hasta 3 imágenes por reseña en v1. El tipo `video` existe en BD; la subida de video es fase futura.
- **Widget v1:** Muro **Masonry** (el más usado). Carrusel y Badge de promedio = fase futura.
- **Importación manual** (WhatsApp / Google Maps / email / otro): SÍ. Queda `verified=false` hasta que el admin la marque.
- **Auth:** Supabase Auth.
- **Verificación:** basta con que la persona use su enlace (es un comentario público).
- **Enlace:** 1 enlace = 1 compra = 1 comentario. Al enviar, el token pasa a `used` y nadie más puede usarlo aunque lo tenga.
- **Anti-spam:** límite de envíos **por IP** en la ruta server-side de Next.js.
- **Multi-tenant:** `organizations` → `memberships(owner|admin|member)` → `spaces` → `testimonials`; RLS con `has_org_role()`. Gestión de equipo solo por tabla `memberships` por ahora (sin `invitations`).
- **Subida de imágenes del formulario público:** ruta server-side de Next.js (valida token, usa service_role). `anon` no escribe en Storage.

## Infraestructura (2026-12-08)
- **Supabase:** local con Docker durante el desarrollo; proyecto en la nube en la Fase 7.
- **GitHub:** repo **público** `social-proof-wall` (cuenta Pepitocrackking).
- **Git flow:** Fase 0 directo a `main` (commit inicial). Desde la Fase 1: **una rama por fase** (`fase-N-<tema>`) + **PR a main** abierto con `gh`. El usuario decide cuándo mergear.
- **Frontend:** Next.js App Router + TS + Tailwind + pnpm (decisión del agente, alineada con el manual).
- **Permisos:** el usuario autorizó acceso total (terminales, Docker, gh, instalaciones). Configurado en `.claude/settings.local.json`.
- **Skill de proceso:** `fases` (en `.claude/skills/fases/SKILL.md`), progreso en `docs/PROGRESS.md`.

## Fase 0 (2026-12-08)
- **Puertos de Supabase local desplazados +100** (API 54421, DB 54422, Studio 54423, Inbucket 54424...): en la máquina del usuario ya corre otro stack Supabase (`erp-web-bridge`) en 54321/54322. No se toca ese proyecto.
- **Prueba de humo SQL** guardada en `supabase/tests/smoke_multitenant.sql`. Ejecutar: `docker cp supabase/tests/smoke_multitenant.sql supabase_db_social-proof-wall:/tmp/smoke.sql && docker exec supabase_db_social-proof-wall psql -U postgres -d postgres -f /tmp/smoke.sql`. Nota: `anon` SÍ tiene SELECT por defecto en Supabase; el RLS lo deja en 0 filas (no da error de permisos).
- En esta máquina `pnpm exec supabase` re-instala; usar `node_modules/.bin/supabase.cmd` o los scripts de package.json.
- `create-next-app` crea `.git`, `pnpm-workspace.yaml` y lockfile propios dentro de `apps/web`: se eliminaron; `next.config.ts` fija `turbopack.root` a la raíz del monorepo.
