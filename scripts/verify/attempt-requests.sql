-- Rollback-only check of `attempt_requests` and the extra attempts it gives:
--   npx supabase db query --linked -f scripts/verify/attempt-requests.sql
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


create or replace function pg_temp.as_nobody() returns void language sql as $$ select set_config('request.jwt.claims', '', true) $$;
create or replace function pg_temp.uid(key text) returns uuid language sql as $$ select current_setting('probe.'||key)::uuid $$;
create or replace function pg_temp.sit() returns void language plpgsql as $$
begin
  insert into public.attempts (mock_id, student_id, org_id) values (pg_temp.v('mock'), pg_temp.uid('sitter'), 1);
end $$;
create or replace function pg_temp.ask(who text) returns void language sql as $$
  insert into public.attempt_requests (org_id, mock_id, student_id) values (1, pg_temp.v('mock'), pg_temp.uid(who))
$$;
grant execute on function pg_temp.as_nobody(), pg_temp.uid(text), pg_temp.sit(), pg_temp.ask(text) to authenticated;

-- Two new students with one mock granted to the first. All of it is rolled back.
select set_config('probe.mock', id::text, true) from (select m.id from public.mocks m where m.org_id=1 and m.status='published' order by m.id limit 1) as one;
update public.mocks set max_attempts=1 where id=pg_temp.v('mock');
select set_config('probe.sitter', gen_random_uuid()::text, true), set_config('probe.other', gen_random_uuid()::text, true);
insert into auth.users (id, instance_id, aud, role, email) select pg_temp.uid(k), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-'||k||'@example.com' from unnest(array['sitter','other']) k;
insert into public.profiles (id, org_id, role, name, email, status) select pg_temp.uid(k), 1, 'student', 'Probe '||k, 'probe-'||k||'@example.com', 'active' from unnest(array['sitter','other']) k on conflict (id) do nothing;
insert into public.content_access (student_id, org_id, resource_type, resource_id, granted_by) values (pg_temp.uid('sitter'), 1, 'mock', pg_temp.v('mock'), pg_temp.uid('admin'));

set local role authenticated; select pg_temp.as_user('sitter');
select pg_temp.refused($$select pg_temp.ask('sitter')$$, '42501', 'nobody asks before using their attempts');
select pg_temp.sit();
reset role; select pg_temp.as_nobody();
update public.attempts set status='submitted', submitted_at=now() where student_id=pg_temp.uid('sitter');
set local role authenticated; select pg_temp.as_user('sitter');
select pg_temp.refused($$select pg_temp.sit()$$, '42501', 'the limit still holds');
select pg_temp.refused($$select pg_temp.ask('other')$$, '42501', 'nobody asks for somebody else');
select pg_temp.refused($$insert into public.attempt_requests (org_id, mock_id, student_id, status) values (1, pg_temp.v('mock'), pg_temp.uid('sitter'), 'approved')$$, '42501', 'nobody asks for an approved request');
select pg_temp.ask('sitter');
select pg_temp.ok((select count(*)=1 and bool_and(status='pending') from public.attempt_requests), 'a student who used them all can ask, and sees the request waiting');
select pg_temp.refused($$select pg_temp.ask('sitter')$$, '23505', 'one waiting request at a time');
select pg_temp.refused($$select pg_temp.sit()$$, '42501', 'asking gives nothing by itself');
with changed as (update public.attempt_requests set status='approved', decided_at=now(), decided_by=pg_temp.uid('sitter') returning 1)
select pg_temp.ok((select count(*)=0 from changed), 'a student cannot approve their own');
select pg_temp.as_user('other');
select pg_temp.ok((select count(*)=0 from public.attempt_requests), 'another student sees nothing');
select pg_temp.refused($$select pg_temp.ask('other')$$, '42501', 'a student who never sat it cannot ask');
select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=0 from public.attempt_requests), 'a mentor sees nothing');
select pg_temp.as_user('admin');
select pg_temp.ok((select count(*)=1 from public.attempt_requests where student_id=pg_temp.uid('sitter')), 'the admin sees it');
select pg_temp.refused($$update public.attempt_requests set status='approved', decided_at=now(), decided_by=pg_temp.uid('sitter') where student_id=pg_temp.uid('sitter')$$, '42501', 'a decision carries the admin who made it');
select pg_temp.refused($$update public.attempt_requests set student_id=pg_temp.uid('other')$$, '42501', 'a request cannot be moved to somebody else');
update public.attempt_requests set status='approved', decided_at=now(), decided_by=pg_temp.uid('admin') where student_id=pg_temp.uid('sitter');
with changed as (update public.attempt_requests set status='declined', decided_at=now(), decided_by=pg_temp.uid('admin') where student_id=pg_temp.uid('sitter') returning 1)
select pg_temp.ok((select count(*)=0 from changed), 'a request is decided once');
select pg_temp.as_user('sitter');
select pg_temp.refused($$select pg_temp.ask('sitter')$$, '42501', 'no asking while an extra attempt is unused');
select pg_temp.sit();
select pg_temp.ok((select count(*)=2 from public.attempts where student_id=pg_temp.uid('sitter')), 'an approved request gives one more attempt');
reset role; select pg_temp.as_nobody();
update public.attempts set status='submitted', submitted_at=now() where student_id=pg_temp.uid('sitter') and status='in_progress';
set local role authenticated; select pg_temp.as_user('sitter');
select pg_temp.refused($$select pg_temp.sit()$$, '42501', 'and only one');
select pg_temp.ask('sitter');
select pg_temp.ok((select count(*)=2 from public.attempt_requests), 'they can ask again');
reset role;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text) to anon;
set local role anon;
select pg_temp.refused('select * from public.attempt_requests', '42501', 'signed out is refused');
reset role;
select current_setting('probe.passes') as passes;
rollback;
