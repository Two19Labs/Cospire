-- Rollback-only check of who can read and write `mock_messages`. Run it like
-- `mock-drafts.sql`, with `20261230120000_mock_messages.sql` spliced in after
-- `begin;` while it is not yet applied, or as it stands afterwards:
--   npx supabase db query --linked -f scripts/verify/mock-messages.sql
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

-- A mock a student has handed in, and below a new one they have not.
select set_config('probe.admin', id::text, true) from public.profiles where org_id=1 and role='admin' and status='active' limit 1;
select set_config('probe.sat', a.student_id::text, true), set_config('probe.mock', a.mock_id::text, true)
from public.attempts a join public.profiles p on p.id=a.student_id
where a.org_id=1 and a.status='submitted' and p.role='student' and p.status='active' limit 1;
select set_config('probe.mentor', id::text, true) from public.profiles where org_id=1 and role='mentor' and status='active' limit 1;
select pg_temp.ok(coalesce(current_setting('probe.sat', true),'')<>'' and coalesce(current_setting('probe.mentor', true),'')<>'', 'people to test with exist');

set local role authenticated;
select pg_temp.as_user('admin');
insert into public.mock_messages (mock_id, org_id, body) values (pg_temp.v('mock'), 1, 'Probe message');
select pg_temp.ok((select count(*)=1 from public.mock_messages where mock_id=pg_temp.v('mock')), 'an admin writes and reads a message');
with made as (insert into public.mocks (org_id, title, duration_minutes) values (1, 'Probe mock nobody has sat', 10) returning id)
select set_config('probe.unsat', id::text, true) from made;
insert into public.mock_messages (mock_id, org_id, body) values (pg_temp.v('unsat'), 1, 'Probe message, not yet');
update public.mock_messages set body='Probe message 2' where mock_id=pg_temp.v('mock');
select pg_temp.ok((select body='Probe message 2' from public.mock_messages where mock_id=pg_temp.v('mock')), 'an admin changes it');
select pg_temp.refused(format('update public.mock_messages set body=%L where mock_id=%s', '  ', pg_temp.v('mock')), '23514', 'a blank message is refused');

select pg_temp.as_user('sat');
select pg_temp.ok((select count(*)=1 from public.mock_messages where mock_id=pg_temp.v('mock')), 'a student who has submitted the mock reads it');
update public.mock_messages set body='changed' where mock_id=pg_temp.v('mock');
select pg_temp.ok((select body='Probe message 2' from public.mock_messages where mock_id=pg_temp.v('mock')), 'and cannot change it');
delete from public.mock_messages where mock_id=pg_temp.v('mock');
select pg_temp.ok((select count(*)=1 from public.mock_messages where mock_id=pg_temp.v('mock')), 'or delete it');
select pg_temp.refused(format('insert into public.mock_messages (mock_id, org_id, body) select %s, 1, %L', pg_temp.v('mock'), 'x'), '42501', 'or write one');

select pg_temp.ok((select count(*)=0 from public.mock_messages where mock_id=pg_temp.v('unsat')), 'the message of a mock they have not submitted stays hidden');
select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=0 from public.mock_messages), 'a mentor reads nothing');
reset role;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text) to anon;
set local role anon;
select pg_temp.refused('select 1 from public.mock_messages', '42501', 'signed out reads nothing');
reset role;
select current_setting('probe.passes') as passes;
rollback;
