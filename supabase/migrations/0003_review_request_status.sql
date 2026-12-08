-- Estado de un enlace para pintar la página pública /r/:token
-- ('valid' | 'used' | 'expired' | 'revoked' | 'not_found'). Solo service_role.
-- Quien tiene el token (256 bits) ya es dueño del enlace, así que revelar su estado no filtra nada.
create or replace function public.get_review_request_status(p_token text)
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select case
      when r.status = 'used'    then 'used'
      when r.status = 'revoked' then 'revoked'
      when r.expires_at is not null and r.expires_at <= now() then 'expired'
      else 'valid'
    end
    from public.review_requests r where r.token = p_token
  ), 'not_found');
$$;

revoke all on function public.get_review_request_status(text) from public, anon, authenticated;
grant execute on function public.get_review_request_status(text) to service_role;
