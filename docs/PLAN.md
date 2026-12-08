# Plan — Social Proof Wall ("Wall of Love")

Micro-SaaS: un negocio manda un enlace por compra; el cliente deja una reseña verificada (texto, estrellas, avatar, hasta 3 imágenes) en <30 s; el dueño la modera y la embebe en cualquier web con un widget Masonry.

Stack: Next.js (apps/web) · Go (apps/widget-api) · TS vanilla (packages/embed-script) · Supabase local→nube (Postgres + RLS + Storage).

Cada fase termina con algo que corre. Preguntas al inicio de cada fase (todas juntas).

## Fase 0 — Fundaciones
Criterio de terminado: monorepo creado, `pnpm install` ok, Next.js compila, Go compila, repo en GitHub con commit inicial, Supabase local arriba con la migración 0001 aplicada.
- 0.1 Monorepo (pnpm workspace, .gitignore, .env.example, supabase init)
- 0.2 `apps/web` (Next.js + TS + Tailwind) compila
- 0.3 `apps/widget-api` (Go módulo + /healthz) compila
- 0.4 `packages/embed-script` (TS + build a embed.js)
- 0.5 `docker-compose.yml`
- 0.6 Supabase local arriba + migración 0001 aplicada
- 0.7 git init + repo GitHub + commit/push inicial

## Fase 1 — Base de datos y seguridad
Criterio: tests SQL demuestran aislamiento entre organizaciones y token de un solo uso.
- Revisar migración 0001; añadir rate limit por IP (tabla/estrategia)
- Tests de RLS (usuario A no ve datos de org B; anon no toca tablas)
- Tests de `submit_testimonial`: segundo uso del token falla; token expirado falla
- Seed de demo

## Fase 2 — Auth + panel base (`apps/web`)
Criterio: puedo registrarme, crear organización y space, y generar un enlace por compra.
- Cliente Supabase SSR, login/registro, middleware
- Onboarding: `create_organization`
- CRUD de spaces (nombre, slug, logo, headline, preguntas, color)
- Generador de enlaces `/r/:token` (con nombre de cliente / ref de compra)

## Fase 3 — Formulario público `/r/:token`
Criterio: con un enlace válido envío una reseña; el mismo enlace ya no sirve; la 11ª petición desde la misma IP es rechazada.
- Página con branding del space, 2 preguntas guía, rating, avatar
- Ruta server-side: subida de avatar + hasta 3 imágenes (valida token, service_role)
- Rate limit por IP
- Estado "enlace usado / inválido"

## Fase 4 — Moderación
Criterio: aprobar/archivar/destacar/etiquetar desde el panel y ver el efecto en la vista pública.
- Bandeja (pending/approved/archived), acciones de un clic
- Tags por categoría, destacar
- Importación manual (origen + marcar verificada)

## Fase 5 — `widget-api` en Go
Criterio: `GET /v1/widgets/:space_slug` devuelve JSON <20 ms con caché; tests y Dockerfile.
- Lectura desde `widget_testimonials`, caché en memoria, `Cache-Control`/ETag, CORS
- Filtro por tag, límite, destacadas
- Tests + benchmark + Dockerfile

## Fase 6 — `embed-script` + Masonry + Personalizador
Criterio: pego `<script>` en una página externa y aparece el muro, claro/oscuro, <15 KB.
- Shadow DOM, layout Masonry, tema claro/oscuro, radio de bordes
- Personalizador en tiempo real en el panel + copiar código

## Fase 7 — Demo, deploy y portafolio
Criterio: demo pública completa (enviar → aprobar → ver en el muro).
- Demo interactiva, deploy (Supabase cloud + web + widget-api), README de portafolio, docker-compose final

## Futuro (no incluido)
Carrusel, Badge de promedio, video, invitaciones de equipo.
