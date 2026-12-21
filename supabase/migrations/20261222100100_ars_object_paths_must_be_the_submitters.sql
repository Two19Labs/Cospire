-- Security audit, 2026-12-22. `answer` is free-form JSON, and these two helpers
-- trusted any `storagePath` it named. They now also require the file to sit in
-- the submitting student's own folder, which is where every upload is written
-- (`can_write_ars_object`), so a submission can only ever speak for its own
-- student's files.
--
-- Same signatures, so the storage policies that call them are unchanged and the
-- existing grants are kept.
begin;

create or replace function private.ars_object_is_handed_in(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ars_submissions as s
    where s.status <> 'draft'
      and object_name like 'org/' || s.org_id || '/ars/' || s.student_id::text || '/%'
      and private.ars_submission_references_object(s.answer, s.file_path, object_name)
  )
$$;

create or replace function private.can_read_ars_object(object_name text)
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
      and p.role = 'student'
      and p.status = 'active'
      and object_name like 'org/' || p.org_id || '/ars/' || p.id::text || '/%'
  )
  or exists (
    select 1
    from public.profiles as p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.status = 'active'
      and object_name like 'org/' || p.org_id || '/%'
  )
  or exists (
    select 1
    from public.ars_submissions as s
    where s.status <> 'draft'
      and object_name like 'org/' || s.org_id || '/ars/' || s.student_id::text || '/%'
      and private.ars_submission_references_object(s.answer, s.file_path, object_name)
      and private.is_assigned_mentor(s.student_id)
  )
$$;

commit;
