\set ON_ERROR_STOP on
delete from auth.users where email in ('a@test.dev','b@test.dev'); delete from organizations where slug in ('org-a','org-b');
\echo '== tablas con RLS =='
select relname, relrowsecurity from pg_class where relnamespace='public'::regnamespace and relkind='r' order by 1;
\echo '== funciones =='
select proname from pg_proc where pronamespace='public'::regnamespace order by 1;

-- datos de prueba (como superusuario)
insert into auth.users (id, email, instance_id, aud, role) values
 ('00000000-0000-0000-0000-0000000000a1','a@test.dev','00000000-0000-0000-0000-000000000000','authenticated','authenticated'),
 ('00000000-0000-0000-0000-0000000000b1','b@test.dev','00000000-0000-0000-0000-000000000000','authenticated','authenticated');
insert into organizations(id,name,slug) values ('10000000-0000-0000-0000-00000000000a','Org A','org-a'),('10000000-0000-0000-0000-00000000000b','Org B','org-b');
insert into memberships values ('10000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000000a1','owner',now()),
                               ('10000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000b1','owner',now());
insert into spaces(id,org_id,name,slug) values ('20000000-0000-0000-0000-00000000000a','10000000-0000-0000-0000-00000000000a','Space A','space-a'),
                                               ('20000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Space B','space-b');
insert into review_requests(org_id,space_id,token,customer_name) values
 ('10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-00000000000a','tok-test-1','Cliente 1');

\echo '== TEST 1: anon NO puede leer tablas =='
set role anon;
select count(*) as filas_visibles_para_anon_en_spaces from public.spaces;
select count(*) as filas_visibles_para_anon_en_testimonials from public.testimonials;
\echo '== TEST 2: anon envia con token valido (1ra vez) =='
select public.submit_testimonial('tok-test-1','Ana Prueba',null,null,null,5,'Excelente trabajo') is not null as reseña_creada;
\echo '== TEST 3: 2do uso del MISMO token debe fallar =='
do $$ begin perform public.submit_testimonial('tok-test-1','Intruso',null,null,null,1,'spam'); raise exception 'FALLO: el token se reutilizo'; exception when sqlstate 'P0001' then raise notice 'OK: token ya usado rechazado'; end $$;
\echo '== TEST 4: get_review_request ya no devuelve el enlace usado =='
select count(*) as filas_form from public.get_review_request('tok-test-1');
\echo '== TEST 5: vista publica solo muestra aprobadas (aun 0, estan pending) =='
select count(*) as visibles from public.widget_testimonials;
reset role;

\echo '== TEST 6: aislamiento entre organizaciones (usuario A) =='
set role authenticated; select set_config('request.jwt.claims','{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}',false);
select 'A ve spaces:' as t, count(*) from public.spaces;
select 'A ve slug:' as t, string_agg(slug,',') from public.spaces;
select 'A ve testimonios:' as t, count(*) from public.testimonials;
\echo '== TEST 7: A no puede crear space en org B =='
do $$ begin insert into public.spaces(org_id,name,slug) values ('10000000-0000-0000-0000-00000000000b','hack','hack'); raise exception 'FALLO: A escribio en org B'; exception when insufficient_privilege then raise notice 'OK: RLS bloqueo escritura cruzada'; end $$;
reset role;

\echo '== TEST 8: aprobar y verla en la vista publica =='
update testimonials set status='approved';
set role anon; select author_name, verified, space_slug from public.widget_testimonials; reset role;
\echo '== LIMPIEZA =='
delete from organizations where slug in ('org-a','org-b'); delete from auth.users where email in ('a@test.dev','b@test.dev');
