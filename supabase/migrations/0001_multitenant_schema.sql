-- =====================================================================
-- Social Proof Wall - Esquema multi-tenant (Supabase / PostgreSQL)
-- Modelo: organizations -> spaces -> testimonials
--   Un usuario (Supabase Auth) puede pertenecer a varias organizaciones.
--   Todo el aislamiento se hace con RLS basado en memberships.
-- =====================================================================

-- ---------- 1. TABLAS ----------------------------------------------------

create table public.organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  slug       text unique not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}$'),
  created_at timestamptz not null default now()
);

create table public.memberships (
  org_id     uuid not null references public.organizations(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null default 'member' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index idx_memberships_user on public.memberships(user_id);

create table public.spaces (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  name        text not null,
  slug        text unique not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}$'),
  logo_url    text,
  headline    text not null default 'Cuéntanos tu experiencia trabajando con nosotros',
  questions   jsonb not null default '["¿Qué problema te ayudamos a resolver?", "¿Recomendarías nuestro servicio?"]',
  brand_color text not null default '#0f172a',
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  unique (id, org_id)  -- necesario para las FK compuestas de abajo
);
create index idx_spaces_org on public.spaces(org_id);

-- Un enlace = una compra = un comentario. Token de un solo uso.
create table public.review_requests (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null,
  space_id       uuid not null,
  token          text unique not null
                   default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  customer_name  text,
  customer_email text,
  purchase_ref   text,                       -- id de pedido / proyecto, opcional
  status         text not null default 'pending' check (status in ('pending','used','revoked')),
  expires_at     timestamptz,
  used_at        timestamptz,
  created_by     uuid references auth.users(id),
  created_at     timestamptz not null default now(),
  foreign key (space_id, org_id) references public.spaces(id, org_id) on delete cascade
);
create index idx_requests_space on public.review_requests(space_id, status);

create table public.testimonials (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null,
  space_id          uuid not null,
  request_id        uuid unique references public.review_requests(id) on delete set null, -- 1 reseña por enlace
  source            text not null default 'link' check (source in ('link','imported')),
  imported_from     text check (imported_from in ('whatsapp','google_maps','email','other')),
  verified          boolean not null default false,  -- link usado = true; importada = la marca el admin
  author_name       text not null check (char_length(author_name) between 1 and 120),
  author_role       text,
  author_company    text,
  author_avatar_url text,
  rating            int  not null default 5 check (rating between 1 and 5),
  content           text not null check (char_length(content) between 1 and 2000),
  answers           jsonb not null default '[]',     -- respuestas a las preguntas guía
  tags              text[] not null default '{}',
  status            text not null default 'pending' check (status in ('pending','approved','archived')),
  is_featured       boolean not null default false,
  created_at        timestamptz not null default now(),
  foreign key (space_id, org_id) references public.spaces(id, org_id) on delete cascade
);
create index idx_testimonials_approved on public.testimonials(space_id, status) where status = 'approved';
create index idx_testimonials_org on public.testimonials(org_id, status);
create index idx_testimonials_tags on public.testimonials using gin(tags);

-- Imágenes de evidencia / video corto (video queda listo para fase 2)
create table public.testimonial_media (
  id             uuid primary key default gen_random_uuid(),
  testimonial_id uuid not null references public.testimonials(id) on delete cascade,
  kind           text not null check (kind in ('image','video')),
  url            text not null,
  created_at     timestamptz not null default now()
);
create index idx_media_testimonial on public.testimonial_media(testimonial_id);

-- ---------- 2. FUNCIONES AUXILIARES DE RLS -------------------------------

-- SECURITY DEFINER para evitar recursión de RLS sobre memberships.
create or replace function public.has_org_role(p_org uuid, p_min text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.org_id = p_org
      and m.user_id = auth.uid()
      and (case m.role when 'owner' then 3 when 'admin' then 2 else 1 end)
        >= (case p_min when 'owner' then 3 when 'admin' then 2 else 1 end)
  );
$$;

-- ---------- 3. RLS --------------------------------------------------------

alter table public.organizations      enable row level security;
alter table public.memberships        enable row level security;
alter table public.spaces             enable row level security;
alter table public.review_requests    enable row level security;
alter table public.testimonials       enable row level security;
alter table public.testimonial_media  enable row level security;

-- organizations: cualquier miembro lee; admin+ edita; solo owner borra.
-- (INSERT se hace únicamente por create_organization())
create policy org_select on public.organizations for select to authenticated
  using (public.has_org_role(id, 'member'));
create policy org_update on public.organizations for update to authenticated
  using (public.has_org_role(id, 'admin')) with check (public.has_org_role(id, 'admin'));
create policy org_delete on public.organizations for delete to authenticated
  using (public.has_org_role(id, 'owner'));

-- memberships: ves tu propia fila y las de tu organización; solo owner gestiona.
create policy mem_select on public.memberships for select to authenticated
  using (user_id = auth.uid() or public.has_org_role(org_id, 'member'));
create policy mem_insert on public.memberships for insert to authenticated
  with check (public.has_org_role(org_id, 'owner'));
create policy mem_update on public.memberships for update to authenticated
  using (public.has_org_role(org_id, 'owner')) with check (public.has_org_role(org_id, 'owner'));
create policy mem_delete on public.memberships for delete to authenticated
  using (public.has_org_role(org_id, 'owner') or user_id = auth.uid());

-- spaces
create policy spaces_select on public.spaces for select to authenticated
  using (public.has_org_role(org_id, 'member'));
create policy spaces_write on public.spaces for all to authenticated
  using (public.has_org_role(org_id, 'admin')) with check (public.has_org_role(org_id, 'admin'));

-- review_requests: member crea y ve enlaces; admin+ modifica/revoca.
create policy req_select on public.review_requests for select to authenticated
  using (public.has_org_role(org_id, 'member'));
create policy req_insert on public.review_requests for insert to authenticated
  with check (public.has_org_role(org_id, 'member'));
create policy req_update on public.review_requests for update to authenticated
  using (public.has_org_role(org_id, 'admin')) with check (public.has_org_role(org_id, 'admin'));
create policy req_delete on public.review_requests for delete to authenticated
  using (public.has_org_role(org_id, 'admin'));

-- testimonials: member lee; admin+ modera, importa, edita, borra.
create policy t_select on public.testimonials for select to authenticated
  using (public.has_org_role(org_id, 'member'));
create policy t_write on public.testimonials for all to authenticated
  using (public.has_org_role(org_id, 'admin')) with check (public.has_org_role(org_id, 'admin'));

-- testimonial_media: hereda permisos del testimonio.
create policy media_select on public.testimonial_media for select to authenticated
  using (exists (select 1 from public.testimonials t
                 where t.id = testimonial_id and public.has_org_role(t.org_id, 'member')));
create policy media_write on public.testimonial_media for all to authenticated
  using (exists (select 1 from public.testimonials t
                 where t.id = testimonial_id and public.has_org_role(t.org_id, 'admin')))
  with check (exists (select 1 from public.testimonials t
                 where t.id = testimonial_id and public.has_org_role(t.org_id, 'admin')));

-- Sin policies para `anon`: el público NO toca las tablas, solo las RPC/vista de abajo.

-- ---------- 4. RPC: ONBOARDING DE ORGANIZACIÓN ---------------------------

create or replace function public.create_organization(p_name text, p_slug text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  insert into public.organizations(name, slug) values (p_name, p_slug) returning id into v_id;
  insert into public.memberships(org_id, user_id, role) values (v_id, auth.uid(), 'owner');
  return v_id;
end;
$$;

-- ---------- 5. RPC PÚBLICAS: FORMULARIO DE RESEÑA (token de un solo uso) --

-- Datos para pintar el formulario /r/:token  (solo si el enlace sigue vigente)
create or replace function public.get_review_request(p_token text)
returns table (space_name text, logo_url text, headline text, questions jsonb,
               brand_color text, customer_name text)
language sql stable security definer set search_path = public
as $$
  select s.name, s.logo_url, s.headline, s.questions, s.brand_color, r.customer_name
  from public.review_requests r
  join public.spaces s on s.id = r.space_id
  where r.token = p_token
    and r.status = 'pending'
    and (r.expires_at is null or r.expires_at > now());
$$;

-- Envío atómico: consume el token y crea la reseña en la misma transacción.
-- Si el INSERT falla, el UPDATE del token se revierte.
create or replace function public.submit_testimonial(
  p_token             text,
  p_author_name       text,
  p_author_role       text default null,
  p_author_company    text default null,
  p_author_avatar_url text default null,
  p_rating            int  default 5,
  p_content           text default '',
  p_answers           jsonb default '[]',
  p_media             jsonb default '[]'   -- [{"kind":"image","url":"..."}] (máx. 3)
) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_req public.review_requests%rowtype;
  v_id  uuid;
begin
  update public.review_requests
     set status = 'used', used_at = now()
   where token = p_token
     and status = 'pending'
     and (expires_at is null or expires_at > now())
  returning * into v_req;

  if not found then
    raise exception 'invalid_or_used_token' using errcode = 'P0001';
  end if;

  insert into public.testimonials
    (org_id, space_id, request_id, source, verified, author_name, author_role,
     author_company, author_avatar_url, rating, content, answers, status)
  values
    (v_req.org_id, v_req.space_id, v_req.id, 'link', true, trim(p_author_name), p_author_role,
     p_author_company, p_author_avatar_url, p_rating, trim(p_content), coalesce(p_answers,'[]'), 'pending')
  returning id into v_id;

  insert into public.testimonial_media (testimonial_id, kind, url)
  select v_id, m->>'kind', m->>'url'
  from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) with ordinality as e(m, n)
  where n <= 3;

  return v_id;
end;
$$;

revoke all on function public.get_review_request(text)       from public;
revoke all on function public.submit_testimonial(text,text,text,text,text,int,text,jsonb,jsonb) from public;
revoke all on function public.create_organization(text,text) from public;
grant execute on function public.get_review_request(text)    to anon, authenticated;
grant execute on function public.submit_testimonial(text,text,text,text,text,int,text,jsonb,jsonb) to anon, authenticated;
grant execute on function public.create_organization(text,text) to authenticated;

-- ---------- 6. VISTA PÚBLICA PARA widget-api (Go) / embed ------------------
-- Solo reseñas aprobadas. Corre con permisos del owner de la vista (bypassa RLS
-- de forma controlada) y expone únicamente columnas seguras.
create or replace view public.widget_testimonials
with (security_invoker = false) as
select
  t.id,
  s.slug        as space_slug,
  s.brand_color,
  t.author_name, t.author_role, t.author_company, t.author_avatar_url,
  t.rating, t.content, t.tags, t.is_featured, t.verified, t.created_at,
  coalesce((select jsonb_agg(jsonb_build_object('kind', m.kind, 'url', m.url))
            from public.testimonial_media m where m.testimonial_id = t.id), '[]'::jsonb) as media
from public.testimonials t
join public.spaces s on s.id = t.space_id
where t.status = 'approved';

grant select on public.widget_testimonials to anon, authenticated, service_role;

-- ---------- 7. STORAGE -----------------------------------------------------
-- Lectura pública. Las subidas del formulario público pasan por una ruta
-- server-side de Next.js que valida el token y usa service_role.
insert into storage.buckets (id, name, public) values
  ('avatars',  'avatars',  true),
  ('evidence', 'evidence', true)
on conflict (id) do nothing;
