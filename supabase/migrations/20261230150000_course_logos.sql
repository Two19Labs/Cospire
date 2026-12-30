-- A course can carry its own logo (Client call, 2026-12-30). Without one the
-- logo is still matched from the course's name, so the column stays empty for
-- every course there is today.
--
-- The bucket is public on purpose: a logo is not private, and a page shows many
-- of them at once, so none needs a signed link. Only an admin may write, and
-- only under their own organisation's prefix. There is no policy for listing
-- the bucket for anyone but an admin.
--
-- Additive: one nullable column, one bucket, three policies.

begin;

alter table public.courses add column logo_path text;
alter table public.courses add constraint courses_logo_path_valid check (
  logo_path is null
  or logo_path ~ (
    '^org/' || org_id::text
    || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
  )
);
comment on column public.courses.logo_path is
  'Object in the public bucket course-logos. Null: matched from the title.';

-- No SVG: it can carry script.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-logos', 'course-logos', true, 524288, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create or replace function private.can_write_course_logo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.status = 'active'
      and object_name ~ (
        '^org/' || p.org_id::text
        || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
      )
  )
$$;
revoke execute on function private.can_write_course_logo(text) from public, anon;
grant execute on function private.can_write_course_logo(text) to authenticated;

create policy course_logos_select_admin on storage.objects for select to authenticated
using (bucket_id = 'course-logos' and (select private.can_write_course_logo(name)));
create policy course_logos_insert_admin on storage.objects for insert to authenticated
with check (bucket_id = 'course-logos' and (select private.can_write_course_logo(name)));
create policy course_logos_delete_admin on storage.objects for delete to authenticated
using (bucket_id = 'course-logos' and (select private.can_write_course_logo(name)));

commit;
