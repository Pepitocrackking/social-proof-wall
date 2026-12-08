# Despliegue

> **Desplegado el 2026-12-08:** web https://social-proof-wall.vercel.app (Vercel, proyecto `social-proof-wall`, Root Directory `apps/web`) · API https://social-proof-wall-api.fly.dev (Fly.io, región `dfw`, 1 máquina, auto-stop) · Supabase cloud proyecto `social-proof-wall` (`uzswvimqbbmhflvccmkf`, us-east-2). Verificado con `WEB=... node scripts/e2e/prod-smoke.mjs`.
> Notas: Fly ya no admite la región `mia` (se usa `dfw`); en Vercel `NEXT_PUBLIC_SUPABASE_ANON_KEY` debe crearse con `--type config`; el seed de la nube omite el enlace fijo `demo-token-vigente-0001`; Auth con "Confirm email" activo y SMTP integrado de Supabase (limitado: para registros reales configura SMTP propio).

Tres piezas, en este orden (cada una necesita la URL de la anterior):

1. **Supabase (nube)** → URL + claves
2. **widget-api (Fly.io)** → URL pública de la API
3. **Web (Vercel)** → usa las dos anteriores; al final se ajusta CORS

Variables de cada pieza:

| Variable | Dónde | Valor |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel | anon key (pública) |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel (**secreta**, solo servidor) | service_role key |
| `NEXT_PUBLIC_SITE_URL` | Vercel | URL pública de la web |
| `NEXT_PUBLIC_WIDGET_API_URL` | Vercel | URL pública del widget-api |
| `EMBED_API_URL` | Vercel (build) | igual que `NEXT_PUBLIC_WIDGET_API_URL` (API por defecto de `embed.js`) |
| `DEMO_SPACE_SLUG`, `NEXT_PUBLIC_DEMO_EMAIL`, `NEXT_PUBLIC_DEMO_PASSWORD` | Vercel (opcionales) | space/cuenta de la demo (defaults del seed) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Fly (secretos) | los mismos de Supabase |
| `CORS_ORIGINS` | Fly | `*` (el JSON es público) o lista de dominios |

## 1. Supabase

```bash
node_modules/.bin/supabase login                       # o SUPABASE_ACCESS_TOKEN=...
node_modules/.bin/supabase link --project-ref <ref>
node_modules/.bin/supabase db push                     # migraciones 0001–0004 (incluye buckets avatars/evidence)
```

Datos de demo (opcional, una vez): ejecutar `supabase/seed.sql` en el SQL Editor del proyecto. Después **borra el enlace fijo de pruebas**:
`delete from review_requests where token = 'demo-token-vigente-0001';`

Auth → URL Configuration: `Site URL` = URL de la web; añade la URL a *Redirect URLs*.
Auth → Providers → Email: **activar "Confirm email"** y configurar SMTP propio (el SMTP integrado limita a pocos correos/hora). Si se activa la confirmación, la cuenta demo del seed ya viene confirmada.

## 2. widget-api en Fly.io

```bash
cd apps/widget-api
fly auth login
fly launch --no-deploy --copy-config --name social-proof-wall-api
fly secrets set SUPABASE_URL=https://<ref>.supabase.co SUPABASE_ANON_KEY=<anon> CORS_ORIGINS=*
fly deploy
curl https://social-proof-wall-api.fly.dev/healthz
curl https://social-proof-wall-api.fly.dev/v1/widgets/aurora
```

## 3. Web en Vercel

Proyecto con **Root Directory = `apps/web`** (el `vercel.json` ya instala y construye desde la raíz del monorepo; activa "Include source files outside of the Root Directory").

```bash
cd apps/web
vercel link
# variables (production): ver tabla
vercel env add NEXT_PUBLIC_SUPABASE_URL production      # …y el resto
vercel --prod
```

Notas de producción:
- **Rate limit por IP:** Vercel sobrescribe `x-forwarded-for`, así que la IP es fiable. Si se pusiera otro proxy delante, debe hacer lo mismo.
- `EMBED_API_URL` se fija **en el build** (`pnpm build:embed`): si cambia la URL de la API hay que redeplegar.
- La cuenta demo es pública y compartida: las reseñas de prueba se acumulan; límpialas de vez en cuando
  (`delete from testimonials where source='link' and author_name not in (<seed>)` o `supabase db reset` en un proyecto de demo aparte).

## Verificación posterior
1. `/demo` → generar enlace → enviar → entrar con la cuenta demo → aprobar → ver la reseña en el widget (≤ ~1 min por la caché).
2. `curl -I https://<api>/v1/widgets/aurora` → `Cache-Control` y `ETag`; `If-None-Match` devuelve `304`.
3. Pegar el `<script>` en una página de otro dominio.
