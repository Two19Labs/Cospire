-- Rollback-only check of the questions nobody has got right:
--   npx supabase db query --linked -f scripts/verify/questions-nobody-right.sql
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

select set_config('probe.'||role, id::text, true) from (select distinct on (role) role, id from public.profiles where org_id=1 and status='active' order by role) as one;
select pg_temp.ok(coalesce(current_setting('probe.student', true),'')<>'' and coalesce(current_setting('probe.mentor', true),'')<>'', 'people to test with exist');

-- Six students, one paper, one question, everybody wrong. All of it is rolled back.
select set_config('probe.mock', mock_id::text, true), set_config('probe.q', question_id::text, true)
from (select mq.mock_id, mq.question_id from public.mock_questions mq join public.questions q on q.id=mq.question_id
      where q.org_id=1 and q.type='mcq' and q.archived_at is null
        and not exists (select 1 from public.attempt_responses r where r.question_id=q.id) order by 2 limit 1) as one;
create temp table sitters as select gen_random_uuid() as id, n from generate_series(1,6) n;
insert into auth.users (id, instance_id, aud, role, email) select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-'||n||'@example.com' from sitters;
insert into public.profiles (id, org_id, role, name, email, status) select id, 1, 'student', 'Probe '||n, 'probe-'||n||'@example.com', 'active' from sitters on conflict (id) do nothing;
insert into public.attempts (mock_id, student_id, org_id) select pg_temp.v('mock'), id, 1 from sitters;
insert into public.attempt_responses (attempt_id, question_id, answer, is_correct, marks_awarded)
select a.id, pg_temp.v('q'), '{"options":["a"]}', false, 0 from public.attempts a join sitters s on s.id=a.student_id where s.n<=5;
update public.attempts a set status='submitted', submitted_at=now() from sitters s where s.id=a.student_id and s.n<=5;

create or replace function pg_temp.flagged() returns bigint language sql as $$ select count(*) from public.questions_nobody_right() where question_id=pg_temp.v('q') $$;
grant execute on function pg_temp.flagged() to authenticated;

set local role authenticated; select pg_temp.as_user('admin');
select pg_temp.ok(pg_temp.flagged()=0, 'five wrong students are not enough');
reset role; select set_config('request.jwt.claims', '', true); -- the marks guard drops marks written as a signed-in person
insert into public.attempt_responses (attempt_id, question_id, answer, is_correct, marks_awarded)
select a.id, pg_temp.v('q'), '{"options":["a"]}', false, 0 from public.attempts a join sitters s on s.id=a.student_id where s.n=6;
update public.attempts a set status='submitted', submitted_at=now() from sitters s where s.id=a.student_id and s.n=6;
set local role authenticated; select pg_temp.as_user('admin');
select pg_temp.ok((select students=6 from public.questions_nobody_right() where question_id=pg_temp.v('q')), 'six wrong students flag it, with the count');
select pg_temp.as_user('student');
select pg_temp.ok((select count(*)=0 from public.questions_nobody_right()), 'a student gets nothing');
select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=0 from public.questions_nobody_right()), 'a mentor gets nothing');
reset role; select set_config('request.jwt.claims', '', true);
update public.attempt_responses r set is_correct=true from public.attempts a join sitters s on s.id=a.student_id where r.attempt_id=a.id and s.n=1;
set local role authenticated; select pg_temp.as_user('admin');
select pg_temp.ok(pg_temp.flagged()=0, 'one right answer clears it');
reset role;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text) to anon;
set local role anon;
select pg_temp.refused('select * from public.questions_nobody_right()', '42501', 'signed out is refused');
reset role;
select current_setting('probe.passes') as passes;
rollback;
