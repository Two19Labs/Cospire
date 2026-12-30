-- Rollback-only check of who can read the mock list's counts:
--   npx supabase db query --linked -f scripts/verify/mock-list-counts.sql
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

select set_config('probe.ids', (select array_agg(id)::text from public.mocks where org_id=1), true);
-- The true numbers, counted without row-level access.
create temp table truth as
select m.id,
  (select count(*) from public.mock_sections s where s.mock_id=m.id) as sections,
  (select count(*) from public.mock_questions mq join public.questions q on q.id=mq.question_id where mq.mock_id=m.id and q.type<>'di_stimulus') as questions,
  (select count(*) from public.attempts a where a.mock_id=m.id) as attempts
from public.mocks m where m.org_id=1;
grant select on truth to authenticated;

set local role authenticated;
select pg_temp.as_user('admin');
select pg_temp.ok((select count(*)>0 from truth), 'there are mocks to count');
select pg_temp.ok(not exists (select * from truth except select * from public.mock_list_counts(current_setting('probe.ids')::bigint[])), 'an admin gets the true counts of every mock');
select pg_temp.as_user('student');
select pg_temp.ok((select count(*)=0 from public.mock_list_counts(current_setting('probe.ids')::bigint[])), 'a student gets nothing');
select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=0 from public.mock_list_counts(current_setting('probe.ids')::bigint[])), 'a mentor gets nothing');
reset role;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text) to anon;
set local role anon;
select pg_temp.refused('select * from public.mock_list_counts(array[1]::bigint[])', '42501', 'signed out is refused');
reset role;
select current_setting('probe.passes') as passes;
rollback;
