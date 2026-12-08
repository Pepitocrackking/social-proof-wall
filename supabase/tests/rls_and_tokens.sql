-- Tests de la Fase 1: RLS, token de un solo uso, expiración, rate limit.
-- Cada bloque lanza EXCEPTION si algo falla; ON_ERROR_STOP corta en el primer fallo.
-- Ejecutar: node scripts/db-test.mjs   (o ver docs/DECISIONS.md)
\set ON_ERROR_STOP on
\set QUIET on

-- ---------- Preparación (superusuario) ------------------------------------
delete from public.organizations where slug in ('t-org-a','t-org-b');
delete from auth.users where email in ('ta@test.dev','tb@test.dev','tm@test.dev');
delete from public.rate_limit_hits where bucket like 't_%';

insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','ta@test.dev','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b1','tb@test.dev','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000c1','tm@test.dev','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
insert into public.organizations(id,name,slug) values
 ('10000000-0000-0000-0000-00000000000a','Org A','t-org-a'),
 ('10000000-0000-0000-0000-00000000000b','Org B','t-org-b');
insert into public.memberships(org_id,user_id,role) values
 ('10000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','owner'),
 ('10000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000b1','owner'),
 ('10000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000c1','member');
insert into public.spaces(id,org_id,name,slug) values
 ('20000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-00000000000a','Space A','t-space-a'),
 ('20000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Space B','t-space-b');
insert into public.review_requests(org_id,space_id,token,customer_name) values
 ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a','t-tok-ok','Cliente 1'),
 ('10000000-0000-0000-0000-00000000000b','20000000-0000-0000-0000-00000000000b','t-tok-b','Cliente B');
insert into public.review_requests(org_id,space_id,token,expires_at) values
 ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a','t-tok-expired', now() - interval '1 day');
insert into public.review_requests(org_id,space_id,token,status) values
 ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a','t-tok-revoked','revoked');
insert into public.review_requests(org_id,space_id,token) values
 ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a','t-tok-media');
insert into public.testimonials(id,org_id,space_id,author_name,content,status) values
 ('30000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','20000000-0000-0000-0000-00000000000b','Autor B','Hola B','approved');

-- ---------- RLS: anon ------------------------------------------------------
set role anon;
do $$ begin
  if (select count(*) from public.spaces) <> 0 then raise exception 'FALLO: anon ve spaces'; end if;
  if (select count(*) from public.testimonials) <> 0 then raise exception 'FALLO: anon ve testimonials'; end if;
  if (select count(*) from public.review_requests) <> 0 then raise exception 'FALLO: anon ve review_requests (tokens!)'; end if;
  if (select count(*) from public.memberships) <> 0 then raise exception 'FALLO: anon ve memberships'; end if;
  raise notice 'OK  anon no lee ninguna tabla';
end $$;
do $$ begin
  begin
    insert into public.testimonials(org_id,space_id,author_name,content)
    values ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a','x','y');
    raise exception 'FALLO: anon pudo insertar testimonial';
  exception when insufficient_privilege then raise notice 'OK  anon no inserta en testimonials'; end;
  begin
    update public.review_requests set status = 'pending';
    -- RLS sin policy => 0 filas afectadas; verificamos abajo con superusuario
  exception when insufficient_privilege then null; end;
end $$;
-- anon no puede llamar a las RPC públicas ni al rate limit
do $$ begin
  begin perform public.submit_testimonial('t-tok-ok','x'); raise exception 'FALLO: anon ejecuta submit_testimonial';
  exception when insufficient_privilege then raise notice 'OK  anon no ejecuta submit_testimonial'; end;
  begin perform * from public.get_review_request('t-tok-ok'); raise exception 'FALLO: anon ejecuta get_review_request';
  exception when insufficient_privilege then raise notice 'OK  anon no ejecuta get_review_request'; end;
  begin perform * from public.check_rate_limit('t_x','1.1.1.1'); raise exception 'FALLO: anon ejecuta check_rate_limit';
  exception when insufficient_privilege then raise notice 'OK  anon no ejecuta check_rate_limit'; end;
  begin perform * from public.rate_limit_hits; raise exception 'FALLO: anon lee rate_limit_hits';
  exception when insufficient_privilege then raise notice 'OK  anon no lee rate_limit_hits'; end;
end $$;
reset role;
do $$ begin
  if exists (select 1 from public.review_requests where token='t-tok-ok' and status <> 'pending')
  then raise exception 'FALLO: anon modificó un enlace'; end if;
end $$;

-- ---------- RLS: aislamiento entre organizaciones (usuario A) --------------
set role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',false);
do $$ begin
  if (select count(*) from public.spaces where slug like 't-space-%') <> 1 then raise exception 'FALLO: A debe ver solo su space'; end if;
  if exists (select 1 from public.spaces where slug = 't-space-b') then raise exception 'FALLO: A ve space de B'; end if;
  if exists (select 1 from public.testimonials where author_name = 'Autor B') then raise exception 'FALLO: A ve testimonios de B'; end if;
  if exists (select 1 from public.review_requests where token = 't-tok-b') then raise exception 'FALLO: A ve tokens de B'; end if;
  if exists (select 1 from public.organizations where slug = 't-org-b') then raise exception 'FALLO: A ve org B'; end if;
  if exists (select 1 from public.memberships where org_id = '10000000-0000-0000-0000-00000000000b') then raise exception 'FALLO: A ve memberships de B'; end if;
  raise notice 'OK  A no ve datos de la org B';
end $$;
do $$ begin
  begin
    insert into public.spaces(org_id,name,slug) values ('10000000-0000-0000-0000-00000000000b','hack','t-hack');
    raise exception 'FALLO: A escribió en org B';
  exception when insufficient_privilege then raise notice 'OK  A no crea spaces en org B'; end;
  begin
    insert into public.review_requests(org_id,space_id) values
      ('10000000-0000-0000-0000-00000000000b','20000000-0000-0000-0000-00000000000b');
    raise exception 'FALLO: A creó enlace en org B';
  exception when insufficient_privilege then raise notice 'OK  A no crea enlaces en org B'; end;
  begin
    -- space de B con org de A: la FK compuesta lo impide
    insert into public.review_requests(org_id,space_id) values
      ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000b');
    raise exception 'FALLO: FK compuesta no protegió';
  exception when foreign_key_violation then raise notice 'OK  FK compuesta impide mezclar org y space'; end;
  begin
    insert into public.memberships(org_id,user_id,role) values
      ('10000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000a1','owner');
    raise exception 'FALLO: A se autoañadió como owner de B';
  exception when insufficient_privilege then raise notice 'OK  A no se añade a la org B'; end;
end $$;
-- updates/deletes cruzados afectan 0 filas
do $$ declare n int; begin
  update public.testimonials set status = 'archived' where author_name = 'Autor B'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLO: A modificó testimonio de B'; end if;
  delete from public.spaces where slug = 't-space-b'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLO: A borró space de B'; end if;
  raise notice 'OK  update/delete cruzados afectan 0 filas';
end $$;
-- create_organization requiere sesión y no es llamable por anon
reset role;

-- ---------- RLS: roles dentro de una org (member vs owner) -----------------
set role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}',false);
do $$ declare n int; begin
  if (select count(*) from public.spaces where slug = 't-space-a') <> 1 then raise exception 'FALLO: member no ve space de su org'; end if;
  insert into public.review_requests(org_id,space_id,purchase_ref) values
    ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a','t-member-link');
  raise notice 'OK  member crea enlaces';
  begin
    insert into public.spaces(org_id,name,slug) values ('10000000-0000-0000-0000-00000000000a','m','t-m');
    raise exception 'FALLO: member creó space';
  exception when insufficient_privilege then raise notice 'OK  member no crea spaces'; end;
  update public.testimonials set status='approved'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLO: member moderó testimonios'; end if;
  raise notice 'OK  member no modera';
end $$;
reset role;

-- ---------- Enlace: expiración por defecto ---------------------------------
do $$ declare e timestamptz; begin
  select expires_at into e from public.review_requests where token = 't-tok-ok';
  if e is null or e < now() + interval '29 days' or e > now() + interval '31 days'
    then raise exception 'FALLO: expiración por defecto no es ~30 días (%)', e; end if;
  raise notice 'OK  expiración por defecto = 30 días';
end $$;

-- ---------- Token de un solo uso (como service_role) -----------------------
set role service_role;
do $$ declare v uuid; begin
  if (select count(*) from public.get_review_request('t-tok-ok')) <> 1 then raise exception 'FALLO: get_review_request no devuelve enlace vigente'; end if;
  v := public.submit_testimonial('t-tok-ok','  Ana Prueba ',null,null,null,5,' Excelente ');
  if v is null then raise exception 'FALLO: no creó reseña'; end if;
  raise notice 'OK  primer uso del token crea la reseña';
end $$;
do $$ begin
  begin perform public.submit_testimonial('t-tok-ok','Intruso',null,null,null,1,'spam'); raise exception 'FALLO: token reutilizado';
  exception when sqlstate 'P0001' then raise notice 'OK  segundo uso del token rechazado'; end;
  begin perform public.submit_testimonial('t-tok-expired','X',null,null,null,5,'x'); raise exception 'FALLO: token expirado aceptado';
  exception when sqlstate 'P0001' then raise notice 'OK  token expirado rechazado'; end;
  begin perform public.submit_testimonial('t-tok-revoked','X',null,null,null,5,'x'); raise exception 'FALLO: token revocado aceptado';
  exception when sqlstate 'P0001' then raise notice 'OK  token revocado rechazado'; end;
  begin perform public.submit_testimonial('no-existe','X',null,null,null,5,'x'); raise exception 'FALLO: token inexistente aceptado';
  exception when sqlstate 'P0001' then raise notice 'OK  token inexistente rechazado'; end;
  if (select count(*) from public.get_review_request('t-tok-ok')) <> 0 then raise exception 'FALLO: enlace usado sigue visible en el formulario'; end if;
  if (select count(*) from public.get_review_request('t-tok-expired')) <> 0 then raise exception 'FALLO: enlace expirado visible'; end if;
  raise notice 'OK  get_review_request oculta enlaces usados/expirados';
end $$;
-- Atomicidad: si el INSERT falla (rating inválido), el token NO queda consumido
do $$ begin
  begin perform public.submit_testimonial('t-tok-media','X',null,null,null,9,'contenido'); raise exception 'FALLO: rating 9 aceptado';
  exception when check_violation then null; end;
  if (select status from public.review_requests where token='t-tok-media') <> 'pending'
    then raise exception 'FALLO: token consumido pese a error (no atómico)'; end if;
  raise notice 'OK  fallo en el insert revierte el consumo del token';
end $$;
-- Validación de media
do $$ begin
  begin perform public.submit_testimonial('t-tok-media','X',null,null,null,5,'c',
      '[]','[{"kind":"image","url":"a"},{"kind":"image","url":"b"},{"kind":"image","url":"c"},{"kind":"image","url":"d"}]');
    raise exception 'FALLO: 4 imágenes aceptadas';
  exception when sqlstate '22023' then raise notice 'OK  máximo 3 imágenes'; end;
  begin perform public.submit_testimonial('t-tok-media','X',null,null,null,5,'c','[]','[{"kind":"video","url":"v"}]');
    raise exception 'FALLO: video aceptado en v1';
  exception when sqlstate '22023' then raise notice 'OK  video rechazado en v1'; end;
  if (select status from public.review_requests where token='t-tok-media') <> 'pending'
    then raise exception 'FALLO: token consumido por validación fallida'; end if;
  perform public.submit_testimonial('t-tok-media','Con Fotos',null,null,null,4,'ok','[]',
      '[{"kind":"image","url":"a"},{"kind":"image","url":"b"},{"kind":"image","url":"c"}]');
  if (select count(*) from public.testimonial_media m join public.testimonials t on t.id=m.testimonial_id where t.author_name='Con Fotos') <> 3
    then raise exception 'FALLO: no guardó 3 imágenes'; end if;
  raise notice 'OK  3 imágenes guardadas';
end $$;
reset role;

-- Reseña creada: pending, verificada, ligada al enlace; invisible en la vista pública
do $$ begin
  if not exists (select 1 from public.testimonials t join public.review_requests r on r.id=t.request_id
                 where t.author_name='Ana Prueba' and t.content='Excelente' and t.status='pending' and t.verified and r.status='used' and r.used_at is not null)
    then raise exception 'FALLO: estado de la reseña/enlace inesperado'; end if;
  raise notice 'OK  reseña pending + verified, enlace used';
end $$;
set role anon;
do $$ begin
  if exists (select 1 from public.widget_testimonials where author_name = 'Ana Prueba') then raise exception 'FALLO: reseña pending visible en la vista pública'; end if;
  if not exists (select 1 from public.widget_testimonials where author_name = 'Autor B') then raise exception 'FALLO: reseña aprobada no visible en la vista pública'; end if;
  raise notice 'OK  la vista pública solo expone aprobadas';
end $$;
reset role;

-- ---------- Rate limit ------------------------------------------------------
set role service_role;
do $$ declare r record; i int; begin
  for i in 1..10 loop
    select * into r from public.check_rate_limit('t_submit','9.9.9.9',10,interval '10 minutes');
    if not r.allowed then raise exception 'FALLO: petición % bloqueada antes del límite', i; end if;
  end loop;
  if r.remaining <> 0 then raise exception 'FALLO: remaining debería ser 0, es %', r.remaining; end if;
  select * into r from public.check_rate_limit('t_submit','9.9.9.9',10,interval '10 minutes');
  if r.allowed then raise exception 'FALLO: la 11ª petición NO fue rechazada'; end if;
  if r.retry_after_seconds < 1 or r.retry_after_seconds > 600 then raise exception 'FALLO: retry_after inválido (%)', r.retry_after_seconds; end if;
  raise notice 'OK  la 11ª petición de la misma IP es rechazada (retry_after=%s)', r.retry_after_seconds;
  select * into r from public.check_rate_limit('t_submit','8.8.8.8',10,interval '10 minutes');
  if not r.allowed then raise exception 'FALLO: otra IP bloqueada'; end if;
  select * into r from public.check_rate_limit('t_otro','9.9.9.9',10,interval '10 minutes');
  if not r.allowed then raise exception 'FALLO: otro bucket bloqueado'; end if;
  raise notice 'OK  el límite es por IP y por bucket';
end $$;
reset role;
-- La ventana se libera con el tiempo
update public.rate_limit_hits set created_at = now() - interval '11 minutes' where bucket='t_submit' and key='9.9.9.9';
set role service_role;
do $$ declare r record; begin
  select * into r from public.check_rate_limit('t_submit','9.9.9.9',10,interval '10 minutes');
  if not r.allowed then raise exception 'FALLO: la ventana vencida no libera el límite'; end if;
  raise notice 'OK  el límite se libera al vencer la ventana';
end $$;
reset role;

-- ---------- Limpieza --------------------------------------------------------
delete from public.rate_limit_hits where bucket like 't_%';
delete from public.organizations where slug in ('t-org-a','t-org-b');
delete from auth.users where email in ('ta@test.dev','tb@test.dev','tm@test.dev');
\echo 'TODOS LOS TESTS PASARON'
