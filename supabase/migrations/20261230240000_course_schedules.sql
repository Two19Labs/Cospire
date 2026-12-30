-- A course's schedule (Client call, 30 Dec 2026): optional guidance, a file or
-- a small table that an admin or a mentor puts up and the course's students
-- read. One per course. It locks nothing and orders nothing.
begin;

create table public.course_schedules (
  course_id bigint primary key,
  org_id bigint not null,
  -- The table as it was pasted from a spreadsheet: a line per row, tabs between.
  table_text text,
  file_path text,
  file_name text,
  updated_by uuid not null,
  updated_at timestamptz not null default now(),
  constraint course_schedules_course_fk foreign key (course_id, org_id)
    references public.courses (id, org_id) on delete cascade,
  constraint course_schedules_updated_by_fk foreign key (updated_by, org_id)
    references public.profiles (id, org_id) on delete restrict,
  constraint course_schedules_not_empty check (table_text is not null or file_path is not null),
  constraint course_schedules_table_valid
    check (table_text is null or (btrim(table_text) <> '' and char_length(table_text) <= 20000)),
  constraint course_schedules_file_named
    check ((file_path is null) = (file_name is null) and (file_name is null or char_length(file_name) between 1 and 200)),
  constraint course_schedules_file_scoped check (
    file_path is null
    or file_path ~ (
      '^org/' || org_id::text || '/course/' || course_id::text
      || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|png|jpg|webp)$'
    )
  )
);
create index course_schedules_org_idx on public.course_schedules (org_id);
create index course_schedules_updated_by_idx on public.course_schedules (updated_by, org_id);
create index course_schedules_file_idx on public.course_schedules (file_path) where file_path is not null;

create trigger course_schedules_set_updated_at
before update on public.course_schedules
for each row execute function private.set_updated_at();

-- An admin of the course's organisation, or a mentor with a student on it.
create function private.may_edit_schedule(p_course_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.courses as course
     where course.id = p_course_id
       and course.kind = 'programme'
       and (
         private.is_admin_of_org(course.org_id)
         or exists (
           select 1
             from public.mentor_assignments as assignment
             join public.content_access as grant_row
               on grant_row.student_id = assignment.student_id
              and grant_row.org_id = assignment.org_id
              and grant_row.resource_type = 'course'
              and grant_row.resource_id = course.id
            where assignment.mentor_id = (select auth.uid())
              and assignment.org_id = course.org_id
              and private.is_assigned_mentor(assignment.student_id)
         )
       )
  )
$$;
revoke execute on function private.may_edit_schedule(bigint) from public, anon;
grant execute on function private.may_edit_schedule(bigint) to authenticated;

alter table public.course_schedules enable row level security;
alter table public.course_schedules force row level security;

create policy course_schedules_select on public.course_schedules for select to authenticated
using (private.may_edit_schedule(course_id) or private.student_reaches_programme(course_id));
create policy course_schedules_insert on public.course_schedules for insert to authenticated
with check (updated_by = (select auth.uid()) and private.may_edit_schedule(course_id));
create policy course_schedules_update on public.course_schedules for update to authenticated
using (private.may_edit_schedule(course_id))
with check (updated_by = (select auth.uid()) and private.may_edit_schedule(course_id));
create policy course_schedules_delete on public.course_schedules for delete to authenticated
using (private.may_edit_schedule(course_id));

revoke all on table public.course_schedules from anon, authenticated;
grant select, delete on table public.course_schedules to authenticated;
-- The key is in the update list because an upsert writes it.
grant insert (course_id, org_id, table_text, file_path, file_name, updated_by) on table public.course_schedules to authenticated;
grant update (course_id, org_id, table_text, file_path, file_name, updated_by) on table public.course_schedules to authenticated;

-- The courses a mentor may put a schedule on. A function because a mentor
-- cannot read the courses themselves.
create function public.list_schedule_courses()
returns table (course_id bigint, title text)
language sql
stable
security definer
set search_path = ''
as $$
  select course.id, course.title
    from public.courses as course
   where course.org_id = (select private.current_org_id())
     and private.may_edit_schedule(course.id)
   order by course.title
   limit 200
$$;
revoke execute on function public.list_schedule_courses() from public, anon;
grant execute on function public.list_schedule_courses() to authenticated;

-- The file. Private, 10 MB, a PDF or a picture; no SVG, which can carry script.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-schedules', 'course-schedules', false, 10485760, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create function private.may_edit_schedule_file(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when object_name ~ '^org/[0-9]{1,15}/course/[0-9]{1,15}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|png|jpg|webp)$'
    then split_part(object_name, '/', 2)::bigint = (select private.current_org_id())
         and private.may_edit_schedule(split_part(object_name, '/', 4)::bigint)
    else false
  end
$$;
revoke execute on function private.may_edit_schedule_file(text) from public, anon;
grant execute on function private.may_edit_schedule_file(text) to authenticated;

-- A student reads the file their course shows now, and not one it replaced.
create function private.may_read_schedule_file(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.may_edit_schedule_file(object_name)
      or exists (
        select 1 from public.course_schedules as schedule
         where schedule.file_path = object_name
           and private.student_reaches_programme(schedule.course_id)
      )
$$;
revoke execute on function private.may_read_schedule_file(text) from public, anon;
grant execute on function private.may_read_schedule_file(text) to authenticated;

create policy course_schedules_files_select on storage.objects for select to authenticated
using (bucket_id = 'course-schedules' and private.may_read_schedule_file(name));
create policy course_schedules_files_insert on storage.objects for insert to authenticated
with check (bucket_id = 'course-schedules' and private.may_edit_schedule_file(name));
create policy course_schedules_files_delete on storage.objects for delete to authenticated
using (bucket_id = 'course-schedules' and private.may_edit_schedule_file(name));

commit;
