\set ON_ERROR_STOP on
\set QUIET on
delete from public.organizations where slug = 't3-org';
insert into public.organizations(id,name,slug) values ('10000000-0000-0000-0000-0000000000c3','O3','t3-org');
insert into public.spaces(id,org_id,name,slug) values ('20000000-0000-0000-0000-0000000000c3','10000000-0000-0000-0000-0000000000c3','S3','t3-space');
insert into public.review_requests(org_id,space_id,token,status,expires_at) values
 ('10000000-0000-0000-0000-0000000000c3','20000000-0000-0000-0000-0000000000c3','t3-valid','pending',null),
 ('10000000-0000-0000-0000-0000000000c3','20000000-0000-0000-0000-0000000000c3','t3-used','used',null),
 ('10000000-0000-0000-0000-0000000000c3','20000000-0000-0000-0000-0000000000c3','t3-revoked','revoked',null),
 ('10000000-0000-0000-0000-0000000000c3','20000000-0000-0000-0000-0000000000c3','t3-expired','pending', now() - interval '1 hour');
set role service_role;
do $$ begin
  if public.get_review_request_status('t3-valid')   <> 'valid'     then raise exception 'FALLO valid'; end if;
  if public.get_review_request_status('t3-used')    <> 'used'      then raise exception 'FALLO used'; end if;
  if public.get_review_request_status('t3-revoked') <> 'revoked'   then raise exception 'FALLO revoked'; end if;
  if public.get_review_request_status('t3-expired') <> 'expired'   then raise exception 'FALLO expired'; end if;
  if public.get_review_request_status('nope')       <> 'not_found' then raise exception 'FALLO not_found'; end if;
  raise notice 'OK  get_review_request_status distingue los 5 estados';
end $$;
reset role;
set role anon;
do $$ begin
  begin perform public.get_review_request_status('t3-valid'); raise exception 'FALLO: anon ejecuta get_review_request_status';
  exception when insufficient_privilege then raise notice 'OK  anon no ejecuta get_review_request_status'; end;
end $$;
reset role;
delete from public.organizations where slug = 't3-org';
\echo 'TODOS LOS TESTS PASARON'
