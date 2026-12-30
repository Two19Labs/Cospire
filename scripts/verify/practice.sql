-- Rollback-only check of practice (topic tests with no time limit) and its team view:
--   npx supabase db query --linked -f scripts/verify/practice.sql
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
grant execute on function pg_temp.as_nobody(), pg_temp.uid(text) to authenticated;

-- New people, a new course and a new practice set. All rolled back.
select set_config('probe.admin', id::text, true) from (select id from public.profiles where org_id=1 and role='admin' and status='active' limit 1) as one;
select set_config('probe.'||k, gen_random_uuid()::text, true) from unnest(array['student','fresh','outsider','mentor','othermentor']) k;
insert into auth.users (id, instance_id, aud, role, email) select pg_temp.uid(k), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-'||k||'@example.com' from unnest(array['student','fresh','outsider','mentor','othermentor']) k;
insert into public.profiles (id, org_id, role, name, email, status) select pg_temp.uid(k), 1, case when k like '%mentor' then 'mentor' else 'student' end, 'Probe '||k, 'probe-'||k||'@example.com', 'active' from unnest(array['student','fresh','outsider','mentor','othermentor']) k on conflict (id) do nothing;
insert into public.mentor_assignments (org_id, mentor_id, student_id, assigned_by) values (1, pg_temp.uid('mentor'), pg_temp.uid('student'), pg_temp.uid('admin')), (1, pg_temp.uid('othermentor'), pg_temp.uid('outsider'), pg_temp.uid('admin'));
with made as (insert into public.courses (org_id, title, sort_order, kind) values (1, 'Probe practice course', 9999, 'programme') returning id) select set_config('probe.course', id::text, true) from made;
with made as (insert into public.sections (org_id, course_id, title, sort_order) values (1, pg_temp.v('course'), 'Probe subject', 0) returning id) select set_config('probe.section', id::text, true) from made;
with made as (insert into public.modules (org_id, title) values (1, 'Probe module') returning id) select set_config('probe.module', id::text, true) from made;
insert into public.section_modules (section_id, module_id, org_id, sort_order) values (pg_temp.v('section'), pg_temp.v('module'), 1, 0);
insert into public.content_access (student_id, org_id, resource_type, resource_id, granted_by) select pg_temp.uid(k), 1, 'course', pg_temp.v('course'), pg_temp.uid('admin') from unnest(array['student','fresh']) k;
select set_config('probe.q', id::text, true) from (select id from public.questions where org_id=1 and type='mcq' and parent_id is null and archived_at is null order by id limit 1) one;

-- Made the way the app makes it: save_mock at 1440 minutes, then the flag.
set local role authenticated; select pg_temp.as_user('admin');
select set_config('probe.mock', public.save_mock(p_mock_id=>null, p_title=>'Probe practice', p_instructions=>'', p_duration_minutes=>1440, p_negative_marking=>0, p_negative_marking_types=>array['mcq'], p_max_attempts=>100, p_allow_mobile=>true, p_proctoring_enabled=>false, p_sections=>jsonb_build_array(jsonb_build_object('title','All questions','durationMinutes',null,'marks',null,'questions',jsonb_build_array(pg_temp.v('q')))))::text, true);
update public.mocks set is_topic_test=true, status='published' where id=pg_temp.v('mock');
select pg_temp.ok((select duration_minutes=5256000 from public.mocks where id=pg_temp.v('mock')), 'practice gets a clock that never runs out');
select public.save_mock(p_mock_id=>pg_temp.v('mock'), p_title=>'Probe practice', p_instructions=>'', p_duration_minutes=>1440, p_negative_marking=>0, p_negative_marking_types=>array['mcq'], p_max_attempts=>100, p_allow_mobile=>true, p_proctoring_enabled=>false, p_sections=>jsonb_build_array(jsonb_build_object('title','All questions','durationMinutes',null,'marks',null,'questions',jsonb_build_array(pg_temp.v('q')))));
select pg_temp.ok((select duration_minutes=5256000 from public.mocks where id=pg_temp.v('mock')), 'and keeps it when edited');
select pg_temp.refused($$select public.save_mock(p_mock_id=>null, p_title=>'Probe long', p_instructions=>'', p_duration_minutes=>5256000, p_negative_marking=>0, p_negative_marking_types=>array['mcq'], p_max_attempts=>1, p_allow_mobile=>true, p_proctoring_enabled=>false, p_sections=>'[{"title":"All","durationMinutes":null,"marks":null,"questions":[]}]')$$, '23514', 'an ordinary mock cannot have it');
insert into public.curriculum_items (org_id, module_id, type, ref_id, sort_order) values (1, pg_temp.v('module'), 'test', pg_temp.v('mock'), 0);

create or replace function pg_temp.states() returns jsonb language sql as $$
  select jsonb_object_agg(s->>'name', case when (s->>'open')::boolean then 'working' when (s->>'submitted')::int>0 then 'submitted' else 'none' end)
    from public.list_practice_progress(50,0) p, jsonb_array_elements(p.students) s where p.mock_id=pg_temp.v('mock')
$$;
grant execute on function pg_temp.states() to authenticated;
select pg_temp.ok(pg_temp.states()='{"Probe student":"none","Probe fresh":"none"}'::jsonb, 'an admin sees both students, not started');

select pg_temp.as_user('student');
insert into public.attempts (mock_id, student_id, course_id, proctored, org_id) values (pg_temp.v('mock'), pg_temp.uid('student'), pg_temp.v('course'), false, 1);
select pg_temp.ok((select count(*)=0 from public.list_practice_progress(50,0)), 'a student sees no team view');

-- Nine days later: still open, still takes an answer, still theirs to submit.
reset role; select pg_temp.as_nobody();
select set_config('cospire.system_write','on',true);
alter table public.attempts disable trigger user;
update public.attempts set started_at=now()-interval '9 days' where mock_id=pg_temp.v('mock');
alter table public.attempts enable trigger user;
select set_config('cospire.system_write','off',true);
select private.close_expired_attempts(100000);
select pg_temp.ok((select status='in_progress' from public.attempts where mock_id=pg_temp.v('mock')), 'the sweep leaves it open');
set local role authenticated; select pg_temp.as_user('student');
insert into public.attempt_responses (attempt_id, question_id, answer) select a.id, q.id, jsonb_build_object('options', jsonb_build_array(q.options->0->>'id')) from public.attempts a, public.questions q where a.mock_id=pg_temp.v('mock') and q.id=pg_temp.v('q');
select pg_temp.ok((select count(*)=1 from public.attempt_responses r join public.attempts a on a.id=r.attempt_id where a.mock_id=pg_temp.v('mock')), 'an answer is taken after nine days');
select pg_temp.ok((select count(*)=0 from public.question_keys where question_id=pg_temp.v('q')), 'the key stays shut before submitting');

select pg_temp.as_user('mentor');
select pg_temp.ok(pg_temp.states()='{"Probe student":"working"}'::jsonb, 'a mentor sees only their own student, working');
select pg_temp.ok((select (s->>'answered')::int=1 from public.list_practice_progress(50,0) p, jsonb_array_elements(p.students) s where p.mock_id=pg_temp.v('mock')), 'with one answered');
select pg_temp.as_user('othermentor');
select pg_temp.ok((select count(*)=0 from public.list_practice_progress(50,0)), 'another mentor sees nothing');

select pg_temp.as_user('student');
update public.attempts set status='submitted' where mock_id=pg_temp.v('mock');
select pg_temp.ok((select count(*)=1 from public.question_keys where question_id=pg_temp.v('q')), 'and opens after');
insert into public.attempts (mock_id, student_id, course_id, proctored, org_id) values (pg_temp.v('mock'), pg_temp.uid('student'), pg_temp.v('course'), false, 1);
select pg_temp.ok((select count(*)=2 from public.attempts where mock_id=pg_temp.v('mock')), 'they can try again, each attempt kept');
select pg_temp.as_nobody();
reset role;
select current_setting('probe.passes')||' passed' as result;
rollback;
