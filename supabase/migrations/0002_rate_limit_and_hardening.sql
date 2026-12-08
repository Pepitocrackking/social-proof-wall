-- =====================================================================
-- 0002 - Rate limit por IP, expiración por defecto y endurecimiento
--
-- Decisiones (docs/DECISIONS.md):
--   * 10 envíos / 10 min por IP, contador en Postgres.
--   * Enlaces expiran a los 30 días por defecto (configurable por enlace).
--   * El envío público pasa SIEMPRE por la ruta server-side de Next.js
--     (service_role): `anon` ya no puede llamar a las RPC públicas.
-- =====================================================================

-- ---------- 1. EXPIRACIÓN POR DEFECTO ------------------------------------
alter table public.review_requests
  alter column expires_at set default (now() + interval '30 days');

-- ---------- 2. RATE LIMIT -------------------------------------------------
create table public.rate_limit_hits (
  id         bigint generated always as identity primary key,
  bucket     text        not null,   -- p.ej. 'submit_testimonial'
  key        text        not null,   -- p.ej. la IP del cliente
  created_at timestamptz not null default now()
);
create index idx_rate_limit_lookup on public.rate_limit_hits(bucket, key, created_at desc);

-- RLS activo y SIN policies: nadie salvo service_role / funciones definer lo toca.
alter table public.rate_limit_hits enable row level security;
revoke all on public.rate_limit_hits from anon, authenticated;

-- Registra un intento y dice si está permitido.
-- Atómico por (bucket,key) con advisory lock transaccional; ventana deslizante.
-- Los intentos rechazados NO se registran (un atacante no se prolonga el bloqueo
-- a sí mismo, pero tampoco puede inflar la tabla).
create or replace function public.check_rate_limit(
  p_bucket text,
  p_key    text,
  p_limit  int      default 10,
  p_window interval default interval '10 minutes'
) returns table (allowed boolean, remaining int, retry_after_seconds int)
language plpgsql security definer set search_path = public
as $$
declare
  v_count  int;
  v_oldest timestamptz;
begin
  if p_bucket is null or p_key is null or p_limit < 1 then
    raise exception 'invalid_rate_limit_args' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_bucket || '|' || p_key, 0));

  -- Limpieza oportunista de esta clave (ventana vencida).
  delete from public.rate_limit_hits
   where bucket = p_bucket and key = p_key and created_at <= now() - p_window;

  select count(*), min(created_at) into v_count, v_oldest
    from public.rate_limit_hits
   where bucket = p_bucket and key = p_key;

  if v_count >= p_limit then
    return query select false, 0,
      greatest(1, ceil(extract(epoch from (v_oldest + p_window - now())))::int);
    return;
  end if;

  insert into public.rate_limit_hits(bucket, key) values (p_bucket, p_key);
  return query select true, p_limit - v_count - 1, 0;
end;
$$;

-- Limpieza global (para un cron / pg_cron en producción).
create or replace function public.purge_rate_limit_hits(p_older_than interval default interval '1 day')
returns bigint
language sql security definer set search_path = public
as $$
  with d as (delete from public.rate_limit_hits where created_at < now() - p_older_than returning 1)
  select count(*) from d;
$$;

revoke all on function public.check_rate_limit(text,text,int,interval) from public, anon, authenticated;
revoke all on function public.purge_rate_limit_hits(interval)          from public, anon, authenticated;
grant execute on function public.check_rate_limit(text,text,int,interval) to service_role;
grant execute on function public.purge_rate_limit_hits(interval)          to service_role;

-- ---------- 3. RPC PÚBLICAS SOLO PARA service_role -------------------------
-- Así el rate limit y la validación de archivos de la ruta Next.js no se pueden
-- esquivar llamando a PostgREST directamente con la anon key.
revoke execute on function public.get_review_request(text) from anon, authenticated;
revoke execute on function public.submit_testimonial(text,text,text,text,text,int,text,jsonb,jsonb)
  from anon, authenticated;
grant execute on function public.get_review_request(text) to service_role;
grant execute on function public.submit_testimonial(text,text,text,text,text,int,text,jsonb,jsonb)
  to service_role;

-- ---------- 4. submit_testimonial: validaciones extra ----------------------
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
  -- Validar ANTES de consumir el token (aunque todo es transaccional, falla rápido
  -- y con errores distinguibles para la ruta server-side).
  if p_media is not null and jsonb_typeof(p_media) <> 'array' then
    raise exception 'invalid_media' using errcode = '22023';
  end if;
  if jsonb_array_length(coalesce(p_media, '[]'::jsonb)) > 3 then
    raise exception 'too_many_media' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) m
             where m->>'kind' is distinct from 'image' or coalesce(m->>'url','') = '') then
    raise exception 'invalid_media' using errcode = '22023';  -- v1: solo imágenes
  end if;
  if p_answers is not null and jsonb_typeof(p_answers) <> 'array' then
    raise exception 'invalid_answers' using errcode = '22023';
  end if;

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
  from jsonb_array_elements(coalesce(p_media, '[]'::jsonb)) as e(m);

  return v_id;
end;
$$;

-- ---------- 5. Índice útil para el panel ------------------------------------
create index if not exists idx_requests_expiry on public.review_requests(expires_at)
  where status = 'pending';
