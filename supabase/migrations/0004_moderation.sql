-- Fase 4: moderación. Validación de tags e importación manual coherente.

-- Tags: máx. 10, cada uno 1-30 caracteres, en minúsculas y sin duplicados.
create or replace function public.valid_tags(p_tags text[])
returns boolean
language sql immutable
as $$
  select coalesce(cardinality(p_tags), 0) <= 10
     and not exists (
       select 1 from unnest(p_tags) t
       where t is null or t <> lower(btrim(t)) or char_length(t) not between 1 and 30
     )
     and (select count(*) = count(distinct t) from unnest(p_tags) t);
$$;

alter table public.testimonials
  add constraint testimonials_tags_valid check (public.valid_tags(tags));

-- Reseñas importadas: deben indicar el origen; las de enlace no.
alter table public.testimonials
  add constraint testimonials_source_coherent check (
    (source = 'imported' and imported_from is not null)
    or (source = 'link' and imported_from is null)
  );
