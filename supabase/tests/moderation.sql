-- Fase 4: restricciones de moderación (tags, importación). Ejecutar: node scripts/db-test.mjs supabase/tests/moderation.sql
do $$
declare v_org uuid; v_sp uuid;
begin
  insert into public.organizations(name, slug) values ('M Org', 'm-org-t') returning id into v_org;
  insert into public.spaces(org_id, name, slug) values (v_org, 'M Space', 'm-space-t') returning id into v_sp;

  -- tags válidos
  insert into public.testimonials(org_id, space_id, author_name, content, tags) values (v_org, v_sp, 'A', 'x', array['envío','calidad']);
  raise notice 'OK  tags válidos aceptados';

  -- tag en mayúsculas / duplicado / demasiado largo / >10
  begin insert into public.testimonials(org_id, space_id, author_name, content, tags) values (v_org, v_sp, 'A', 'x', array['Envío']);
    raise exception 'FALLO: aceptó tag con mayúsculas'; exception when check_violation then raise notice 'OK  tag con mayúsculas rechazado'; end;
  begin insert into public.testimonials(org_id, space_id, author_name, content, tags) values (v_org, v_sp, 'A', 'x', array['a','a']);
    raise exception 'FALLO: aceptó tags duplicados'; exception when check_violation then raise notice 'OK  tags duplicados rechazados'; end;
  begin insert into public.testimonials(org_id, space_id, author_name, content, tags) values (v_org, v_sp, 'A', 'x', array[repeat('a',31)]);
    raise exception 'FALLO: aceptó tag de 31 caracteres'; exception when check_violation then raise notice 'OK  tag >30 caracteres rechazado'; end;
  begin insert into public.testimonials(org_id, space_id, author_name, content, tags) values (v_org, v_sp, 'A', 'x', array['a','b','c','d','e','f','g','h','i','j','k']);
    raise exception 'FALLO: aceptó 11 tags'; exception when check_violation then raise notice 'OK  más de 10 tags rechazado'; end;

  -- importación coherente
  insert into public.testimonials(org_id, space_id, author_name, content, source, imported_from) values (v_org, v_sp, 'B', 'x', 'imported', 'whatsapp');
  raise notice 'OK  importada con origen aceptada (verified=false por defecto)';
  if exists (select 1 from public.testimonials where space_id = v_sp and source = 'imported' and verified) then
    raise exception 'FALLO: importada nace verificada'; end if;
  begin insert into public.testimonials(org_id, space_id, author_name, content, source) values (v_org, v_sp, 'B', 'x', 'imported');
    raise exception 'FALLO: importada sin origen'; exception when check_violation then raise notice 'OK  importada sin origen rechazada'; end;
  begin insert into public.testimonials(org_id, space_id, author_name, content, source, imported_from) values (v_org, v_sp, 'B', 'x', 'link', 'email');
    raise exception 'FALLO: link con origen'; exception when check_violation then raise notice 'OK  reseña de enlace con origen rechazada'; end;

  delete from public.organizations where id = v_org;
end $$;
\echo 'TODOS LOS TESTS PASARON'
