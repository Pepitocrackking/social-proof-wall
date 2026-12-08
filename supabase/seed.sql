-- Seed de demo (solo se ejecuta con `supabase db reset`).
-- Usuario demo:  demo@socialproofwall.dev / demo-password-123
-- Organización "Estudio Aurora" -> space "aurora" con 6 reseñas aprobadas
-- + 1 pendiente + 1 enlace de reseña vigente (token fijo para pruebas manuales).

do $$
declare
  v_user uuid := '00000000-0000-0000-0000-00000000d3a0';
  v_org  uuid := '10000000-0000-0000-0000-00000000d3a0';
  v_space uuid := '20000000-0000-0000-0000-00000000d3a0';
begin
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    v_user, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
    'demo@socialproofwall.dev', crypt('demo-password-123', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', '{}', now(), now(),
    '', '', '', '', '', '', '', ''
  ) on conflict (id) do nothing;

  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_user, v_user::text, 'email',
          jsonb_build_object('sub', v_user::text, 'email', 'demo@socialproofwall.dev', 'email_verified', true),
          now(), now(), now())
  on conflict do nothing;

  insert into public.organizations (id, name, slug) values (v_org, 'Estudio Aurora', 'estudio-aurora')
  on conflict (id) do nothing;
  insert into public.memberships (org_id, user_id, role) values (v_org, v_user, 'owner')
  on conflict do nothing;

  insert into public.spaces (id, org_id, name, slug, headline, brand_color, created_by)
  values (v_space, v_org, 'Estudio Aurora', 'aurora',
          'Cuéntanos cómo fue trabajar con Estudio Aurora', '#6d28d9', v_user)
  on conflict (id) do nothing;

  insert into public.testimonials
    (org_id, space_id, source, verified, author_name, author_role, author_company, rating, content, tags, status, is_featured)
  select v_org, v_space, 'link', true, a, r, c, rt, txt, tg, 'approved', feat
  from (values
    ('Lucía Fernández', 'Directora de marketing', 'Nube Café', 5,
     'Rediseñaron nuestra web en tres semanas y las reservas online subieron un 40 %. Comunicación impecable.', array['web','diseño'], true),
    ('Marcos Ibáñez', 'Fundador', 'Ibáñez Logística', 5,
     'Entendieron el problema a la primera. El panel que nos construyeron ahorra horas cada semana.', array['software'], false),
    ('Carla Ortega', 'Cliente particular', null, 4,
     'Muy profesionales y cercanos. Hubo un pequeño retraso, pero el resultado final valió la pena.', array['diseño'], false),
    ('Diego Salas', 'CTO', 'Pixel Norte', 5,
     'Código limpio, documentado y entregado a tiempo. Repetiremos sin dudarlo.', array['software','web'], true),
    ('Valentina Cruz', 'Gerente de operaciones', 'Taller Cruz', 5,
     'Nos acompañaron en todo el proceso, incluso después de la entrega. Totalmente recomendables.', array['soporte'], false),
    ('Andrés Quiroga', 'Emprendedor', 'Quiroga Bikes', 4,
     'Buena relación calidad-precio y muy buena disposición para ajustar detalles.', array['web'], false)
  ) as t(a, r, c, rt, txt, tg, feat)
  where not exists (select 1 from public.testimonials where space_id = v_space);

  insert into public.testimonials
    (org_id, space_id, source, verified, author_name, rating, content, status)
  select v_org, v_space, 'link', true, 'Reseña Pendiente', 5, 'Esta reseña espera moderación.', 'pending'
  where not exists (select 1 from public.testimonials where space_id = v_space and author_name = 'Reseña Pendiente');

  insert into public.review_requests (org_id, space_id, token, customer_name, purchase_ref, created_by)
  values (v_org, v_space, 'demo-token-vigente-0001', 'Cliente Demo', 'PED-0001', v_user)
  on conflict (token) do nothing;
end $$;
