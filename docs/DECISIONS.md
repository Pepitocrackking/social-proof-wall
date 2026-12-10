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

## Fases 1-3 (2026-12-08) — ronda única de preguntas
- **Rate limit:** 10 envíos / 10 min por IP; contador en tabla Postgres `rate_limits` (sin Redis). La 11ª petición se rechaza.
- **Expiración de enlaces:** 30 días por defecto, configurable por enlace (o sin expiración) desde el panel.
- **Auth:** Supabase Auth con email + contraseña.
- **Subidas:** avatar ≤ 2 MB, imágenes ≤ 5 MB c/u (máx. 3), jpg/png/webp.
- **Seed de demo:** 1 organización + 1 space + 6 reseñas aprobadas.
- **Roles:** se mantienen owner/admin/member.
- **Git (3 fases seguidas):** ramas apiladas `fase-1-db` → `fase-2-auth-panel` → `fase-3-formulario`; cada PR apunta a la rama anterior (la primera a main) para que el usuario mergee en orden.

## Fase 1 (2026-12-08)
- `get_review_request`, `submit_testimonial` y `check_rate_limit` son **solo `service_role`**: la anon key ya no puede saltarse el rate limit ni la validación de archivos de la ruta Next.js. La ruta pública debe usar `SUPABASE_SERVICE_ROLE_KEY` (solo servidor).
- Rate limit: ventana deslizante con `pg_advisory_xact_lock`; los intentos rechazados no se registran. `check_rate_limit(bucket, key, limit, window)` devuelve `(allowed, remaining, retry_after_seconds)`.
- `submit_testimonial` en v1 solo acepta `image` (máx. 3); `video` se rechaza con SQLSTATE 22023.
- Errores para la ruta server-side: `P0001 invalid_or_used_token`, `22023 too_many_media | invalid_media | invalid_answers`, `23514` (check: rating/longitudes).

## Fase 2 (2026-12-08)
- **Next.js 16 + Cache Components:** `middleware` se llama `proxy.ts`; todo lo que lee cookies va dentro de `<Suspense>` (el layout del dashboard envuelve a `children`). `PageProps<"/ruta">` requiere `next typegen`.
- **Organización activa:** la primera membresía del usuario (sin selector multi-org por ahora).
- **Logo del space:** se sube por Server Action con `service_role` DESPUÉS de que el usuario escribe en el space (RLS admin) → bucket `avatars/logos/<space_id>/`. `serverActions.bodySizeLimit = 3mb`.
- **Acceso a space ajeno:** `notFound()` dentro de Suspense devuelve HTTP 200 con la UI de 404 (streaming); los datos no se filtran (RLS). 
- **Aviso conocido:** en logs de `next start` aparece "unstable Date.now() while prerendering" originado en `_emitInitialSession` de supabase-js (promesa desacoplada); no afecta al render ni a la funcionalidad.
- **Confirmación de email:** desactivada en local (`enable_confirmations=false`); en producción (Fase 7) activar y configurar SMTP.

## Fase 3 (2026-12-08)
- **Ruta de envío = Route Handler** `POST /api/r/[token]` (multipart), no Server Action: permite códigos HTTP (429 + `Retry-After`, 410, 404, 413) y no depende del límite de body de las actions. Orden: rate limit → forma del token → campos → estado del enlace → validar archivos → subir → RPC atómica (limpia lo subido si falla).
- **Rate limit cuenta todos los intentos** de la IP (incluidos los inválidos): 10 / 10 min → 429.
- **IP del cliente:** primer valor de `x-forwarded-for` (o `x-real-ip`); sin cabeceras → bucket compartido `unknown`. **En producción la app debe estar detrás de un proxy/CDN que sobrescriba `x-forwarded-for`** (Vercel, Cloudflare, nginx) o la cabecera sería falsificable. Revisar en Fase 7.
- **Archivos:** se valida el tipo real por magic bytes (jpg/png/webp), no `file.type`. Rutas `avatars/submissions/<uuid>.ext` y `evidence/submissions/<uuid>.ext`.
- **Preguntas guía:** se muestran como ayuda sobre un único campo "Tu reseña" (para que sea <30 s); `answers` queda `[]` en v1.
- **Migración 0003:** `get_review_request_status(token)` (solo service_role) para distinguir used/expired/revoked/not_found en la página.
- **E2E:** el script de Fase 3 usa IPs falsas distintas por petición (vía `x-forwarded-for`) para no chocar con el rate limit, salvo en la prueba del límite.

## Fases 4-6 (2026-12-08) — ronda única de preguntas
- **Bandeja:** por space (`/dashboard/spaces/[id]/inbox`), tabs pending/approved/archived.
- **Tags:** lista libre por space (el admin escribe; se reutilizan); el widget filtra por tag.
- **widget-api (Go):** lee la vista pública `widget_testimonials` vía PostgREST de Supabase con la anon key (sin credenciales de BD en Go).
- **Personalizador:** básico — tema claro/oscuro/auto, radio de bordes, color; vista previa en vivo + copiar `<script>`; embed <15 KB.
- **Git:** ramas apiladas `fase-4-moderacion` → `fase-5-widget-api` → `fase-6-embed`; cada PR apunta a la anterior (decisión por defecto, igual que fases 1-3).

## Fase 4 (2026-12-08)
- **Server Actions con el cliente del usuario:** toda la moderación usa RLS (`t_write` = admin+). Un `member` ve la bandeja pero no los botones; si forzara la petición, RLS no afecta filas.
- **Tags:** normalizados en minúsculas, sin duplicados, máx. 10 de 30 caracteres; reforzado por constraint `testimonials_tags_valid` (migración 0004).
- **Archivar/volver a pendiente quita `is_featured`;** destacar solo se ofrece en aprobadas.
- **Muro público `/wall/[slug]`:** lee solo `widget_testimonials` con la anon key (misma fuente que usará el widget-api). Destacadas primero.
- **E2E:** el miembro de prueba se crea por SQL en `auth.users` (se borra al terminar).

## Fase 5 (2026-12-08)
- **Solo stdlib de Go** (sin dependencias, sin go.sum): `net/http` con patrones de ruta de 1.22+, genéricos para la caché.
- **Caché por space** (todas las aprobadas, máx. 200), no por URL: los filtros `tag/limit/featured` se aplican en memoria. TTL 30 s (`CACHE_TTL`); si Supabase cae se sirve lo último bueno hasta 10 min extra. Una moderación tarda en verse ≤30 s en el servicio + `max-age=60` en navegador/CDN (`HTTP_MAX_AGE`).
- **Space inexistente o sin aprobadas → 200 con lista vacía** (la vista pública no permite distinguirlos); slug con formato inválido → 404. `limit` 1-100 (def. 50); parámetros inválidos → 400.
- `stats.total`/`average_rating` se calculan sobre todas las aprobadas del space, no sobre el filtro.
- **docker-compose:** `SUPABASE_ANON_KEY` es obligatoria (se exporta o va en `.env`); `DATABASE_URL` se eliminó. Imagen distroless con `-healthcheck` propio.

## Fase 6 (2026-12-08)
- **Shadow DOM abierto + CSS propio:** el widget no hereda ni contamina estilos de la web anfitriona. Masonry con `column-width: 260px` (sin JS de layout; el orden fluye por columnas).
- **Seguridad del embed:** todo el contenido de usuario se inserta con `textContent`/atributos DOM, nunca `innerHTML`; avatar y evidencias solo si la URL es `http(s)` (descarta `javascript:`/`data:`). `data-api` solo acepta `http(s)`.
- **API por defecto del embed:** se fija en build con `EMBED_API_URL` (def. `http://localhost:8080`). El snippet del personalizador siempre incluye `data-api` explícito.
- **`embed.js` se sirve desde Next** (`apps/web/public/embed.js`, ignorado en git, generado por `pnpm build:embed`; `build:web` lo ejecuta antes). ESLint ignora ese archivo.
- **Personalizador = widget real:** el panel carga `/embed.js` y usa `SocialProofWall.mount()/update()`, así la vista previa es idéntica a lo que verá el visitante.
- **Alcance básico elegido:** tema, radio, color, límite, etiqueta, solo destacadas. Fuente/columnas = futuro.
- **Caché:** los cambios de moderación tardan ≤30 s (widget-api) + `max-age=60` en navegador en reflejarse en los widgets (el muro `/wall/[slug]` es inmediato).

## Fase 7 (2026-12-08) — ronda única de preguntas
- **Despliegue elegido:** web en **Vercel**, widget-api en **Fly.io**, base de datos en **Supabase cloud** (el usuario ya tiene cuenta). Demo = página `/demo` guiada + README de portafolio con capturas.
- **/demo:** botón que crea un enlace NUEVO en el space `aurora` (service_role, caduca en 1 día, límite 5 enlaces / 10 min por IP, bucket `demo_link`); credenciales de la cuenta demo visibles en la página (`NEXT_PUBLIC_DEMO_EMAIL/PASSWORD`, defaults del seed). El widget de la página es el `embed.js` real.
- **Docker:** `apps/web/Dockerfile` (contexto = raíz, `NEXT_OUTPUT=standalone`) y servicio `web` en docker-compose. `NEXT_PUBLIC_*` se incrustan al compilar, así que en compose Supabase local se usa como `host.docker.internal:54421` tanto para navegador como servidor (Docker Desktop).
- **pnpm 12:** exige aprobar scripts de build; `allowBuilds: esbuild: true` en `pnpm-workspace.yaml` (sin esto falla `pnpm install` en Docker/CI).
- Capturas de fallo de E2E (`fail-*.png`) ignoradas en git.
- **Despliegue real (2026-12-08):** el único proyecto Supabase existente era `erp-web-bridge-pruebas` (otro sistema); por decisión del usuario se creó uno nuevo `social-proof-wall` (us-east-2). Fly `dfw` (mia deprecada), 1 máquina. Vercel desplegado por CLI (el repo no se conectó a Git: "vercel git connect" necesita permisos del usuario en la app de Vercel).

## Disponibilidad (2026-12-10)
- **Supabase gratis** pausa proyectos con poca actividad en 7 días: cron diario de Vercel (`/api/keepalive`, 12:00 UTC) que lee la vista pública. Reduce el riesgo, no es garantía; si se pausa, se restaura desde el panel.
- **Fly.io sin tarjeta** es de prueba: cada máquina se detiene a los 5 min y el crédito de $1 caduca a los 7 días. Para que la widget-api siga activa hay que añadir tarjeta (https://fly.io/trial) o moverla a otro alojamiento. Pendiente del usuario.

## Interfaz (2026-12-10) — pedido del usuario: color, movimiento y alertas
- **Alertas:** `sonner` (toasts). Avisos tras un redirect con cookie `flash` que solo lleva una clave. Eliminar reseña y revocar enlace piden confirmación con `<dialog>` nativo.
- **Animación:** `motion` para el texto; el resto es CSS (fondo, entrada de tarjetas, botones con rebote y onda). Todo se apaga con `prefers-reduced-motion`.
- **Hover:** el bug era `hover:bg-*-50` sin variante oscura. Los botones usan `.btn-primary` / `.btn-soft` (+ `tone-*`), que solo tiñen el fondo. Verificar con `node scripts/e2e/hover-contrast.mjs`; alertas con `node scripts/e2e/alerts.mjs`.
- El widget embebible (`embed-script`) no cambia: va en webs de terceros.
