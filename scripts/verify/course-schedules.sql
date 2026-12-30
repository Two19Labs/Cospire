-- Rollback-only check of `course_schedules` and its bucket's policies:
--   npx supabase db query --linked -f scripts/verify/course-schedules.sql
begin;

create or replace function pg_temp.ok(value boolean, message text) returns void language plpgsql as $$
begin
  if value is not true then raise exception 'PROBE FAILED: %', message; end if;
  raise notice 'pass: %', message;
  perform set_config('probe.passes', (coalesce(nullif(current_setting('probe.passes', true), ''), '0')::int + 1)::text, true);
end $$;
create or replace function pg_temp.refused(statement text, state text, message text) returns void language plpgsql as $$
begin
  begin execute statement; set constraints all immediate; raise exception 'accepted' using errcode='P0099';
  exception when others then
    if sqlstate='P0099' then raise exception 'PROBE FAILED (accepted): %', message; end if;
    if sqlstate<>state then raise exception 'PROBE FAILED (% instead of %: %): %', sqlstate, state, sqlerrm, message; end if;
  end;
  set constraints all deferred;
  perform pg_temp.ok(true, message);
end $$;
create or replace function pg_temp.as_user(key text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object('sub', current_setting('probe.'||key), 'role', 'authenticated')::text, true)
$$;
create or replace function pg_temp.v(key text) returns bigint language sql as $$
  select current_setting('probe.'||key)::bigint
$$;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text), pg_temp.as_user(text), pg_temp.v(text) to authenticated;


create or replace function pg_temp.as_nobody() returns void language sql as $$ select set_config('request.jwt.claims', '', true) $$;
create or replace function pg_temp.uid(key text) returns uuid language sql as $$ select current_setting('probe.'||key)::uuid $$;
create or replace function pg_temp.path(n text) returns text language sql as $$ select 'org/1/course/'||pg_temp.v('course')||'/0000000'||n||'-0000-4000-8000-000000000000.pdf' $$;
create or replace function pg_temp.put(who text, n text) returns void language sql as $$
  insert into public.course_schedules (course_id, org_id, table_text, file_path, file_name, updated_by) values (pg_temp.v('course'), 1, 'Week'||chr(9)||'Topic', pg_temp.path(n), 'plan.pdf', pg_temp.uid(who))
  on conflict (course_id) do update set table_text=excluded.table_text, file_path=excluded.file_path, file_name=excluded.file_name, updated_by=excluded.updated_by, org_id=excluded.org_id
$$;
create or replace function pg_temp.up(n text) returns void language sql as $$ insert into storage.objects (bucket_id, name) values ('course-schedules', pg_temp.path(n)) $$;
grant execute on function pg_temp.as_nobody(), pg_temp.uid(text), pg_temp.path(text), pg_temp.put(text,text), pg_temp.up(text) to authenticated;

-- New people and a new course, so nothing real decides a result. All rolled back.
select set_config('probe.admin', id::text, true) from (select id from public.profiles where org_id=1 and role='admin' and status='active' limit 1) as one;
select set_config('probe.'||k, gen_random_uuid()::text, true) from unnest(array['student','outsider','mentor','othermentor']) k;
insert into auth.users (id, instance_id, aud, role, email) select pg_temp.uid(k), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-'||k||'@example.com' from unnest(array['student','outsider','mentor','othermentor']) k;
insert into public.profiles (id, org_id, role, name, email, status) select pg_temp.uid(k), 1, case when k like '%mentor' then 'mentor' else 'student' end, 'Probe '||k, 'probe-'||k||'@example.com', 'active' from unnest(array['student','outsider','mentor','othermentor']) k on conflict (id) do nothing;
insert into public.mentor_assignments (org_id, mentor_id, student_id, assigned_by) values (1, pg_temp.uid('mentor'), pg_temp.uid('student'), pg_temp.uid('admin')), (1, pg_temp.uid('othermentor'), pg_temp.uid('outsider'), pg_temp.uid('admin'));
with made as (insert into public.courses (org_id, title, sort_order, kind) values (1, 'Probe schedule course', 9999, 'programme') returning id)
select set_config('probe.course', id::text, true) from made;
insert into public.content_access (student_id, org_id, resource_type, resource_id, granted_by) values (pg_temp.uid('student'), 1, 'course', pg_temp.v('course'), pg_temp.uid('admin'));

set local role authenticated; select pg_temp.as_user('admin');
select pg_temp.up('1');
select pg_temp.put('admin', '1');
select pg_temp.ok((select count(*)=1 from public.course_schedules where course_id=pg_temp.v('course')), 'an admin puts one up');
select pg_temp.refused($$select pg_temp.put('mentor', '1')$$, '42501', 'under their own name only');

select pg_temp.as_user('student');
select pg_temp.ok((select count(*)=1 from public.course_schedules where course_id=pg_temp.v('course')), 'a student on the course reads it');
select pg_temp.ok((select count(*)=1 from storage.objects where bucket_id='course-schedules' and name=pg_temp.path('1')), 'and its file');
select pg_temp.refused($$select pg_temp.put('student', '1')$$, '42501', 'a student cannot change it');
select pg_temp.refused($$select pg_temp.up('5')$$, '42501', 'or upload a file');
with gone as (delete from public.course_schedules where course_id=pg_temp.v('course') returning 1) select pg_temp.ok((select count(*)=0 from gone), 'or remove it');
select pg_temp.ok((select count(*)=0 from public.list_schedule_courses()), 'and has no courses to edit');

select pg_temp.as_user('outsider');
select pg_temp.ok((select count(*)=0 from public.course_schedules where course_id=pg_temp.v('course')), 'a student not on the course sees nothing');
select pg_temp.ok((select count(*)=0 from storage.objects where bucket_id='course-schedules' and name=pg_temp.path('1')), 'nor the file');

select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=1 from public.list_schedule_courses() where course_id=pg_temp.v('course')), 'a mentor with a student on it is offered the course');
select pg_temp.up('2');
select pg_temp.put('mentor', '2');
select pg_temp.ok((select file_path=pg_temp.path('2') and updated_by=pg_temp.uid('mentor') from public.course_schedules where course_id=pg_temp.v('course')), 'and can replace the schedule');

select pg_temp.as_user('student');
select pg_temp.ok((select count(*)=0 from storage.objects where bucket_id='course-schedules' and name=pg_temp.path('1')), 'a replaced file is no longer readable by students');

select pg_temp.as_user('othermentor');
select pg_temp.ok((select count(*)=0 from public.course_schedules where course_id=pg_temp.v('course')), 'another mentor sees nothing');
select pg_temp.refused($$select pg_temp.put('othermentor', '2')$$, '42501', 'and cannot change it');
select pg_temp.refused($$select pg_temp.up('3')$$, '42501', 'or upload a file');
select pg_temp.ok((select count(*)=0 from public.list_schedule_courses() where course_id=pg_temp.v('course')), 'and is not offered the course');

select pg_temp.as_user('admin');
select pg_temp.refused($$insert into storage.objects (bucket_id, name) values ('course-schedules', 'org/1/loose.pdf')$$, '42501', 'a file outside a course is refused');
select pg_temp.refused($$update public.course_schedules set table_text=null, file_path=null, file_name=null, updated_by=pg_temp.uid('admin') where course_id=pg_temp.v('course')$$, '23514', 'an empty schedule is refused');
with gone as (delete from public.course_schedules where course_id=pg_temp.v('course') returning 1) select pg_temp.ok((select count(*)=1 from gone), 'an admin removes it');
reset role;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text) to anon;
set local role anon;
select pg_temp.refused('select * from public.course_schedules', '42501', 'signed out is refused');
reset role;
select current_setting('probe.passes') as passes;
rollback;
