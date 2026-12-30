-- Rollback-only check of `mocks.opens_at`: who sets it and what it refuses.
--   npx supabase db query --linked -f scripts/verify/mock-opening-date.sql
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
grant execute on function pg_temp.as_nobody(), pg_temp.uid(text), pg_temp.sit() to authenticated;

-- Two new students with one mock granted to the first. All of it is rolled back.
select set_config('probe.mock', id::text, true) from (select m.id from public.mocks m where m.org_id=1 and m.status='published' order by m.id limit 1) as one;
update public.mocks set max_attempts=2 where id=pg_temp.v('mock');
select set_config('probe.sitter', gen_random_uuid()::text, true), set_config('probe.other', gen_random_uuid()::text, true);
insert into auth.users (id, instance_id, aud, role, email) select pg_temp.uid(k), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-'||k||'@example.com' from unnest(array['sitter','other']) k;
insert into public.profiles (id, org_id, role, name, email, status) select pg_temp.uid(k), 1, 'student', 'Probe '||k, 'probe-'||k||'@example.com', 'active' from unnest(array['sitter','other']) k on conflict (id) do nothing;
insert into public.content_access (student_id, org_id, resource_type, resource_id, granted_by) values (pg_temp.uid('sitter'), 1, 'mock', pg_temp.v('mock'), pg_temp.uid('admin'));


set local role authenticated; select pg_temp.as_user('admin');
with changed as (update public.mocks set opens_at=now()+interval '1 day' where id=pg_temp.v('mock') returning 1)
select pg_temp.ok((select count(*)=1 from changed), 'an admin sets an opening date on an existing mock');
select pg_temp.as_user('sitter');
select pg_temp.ok((select opens_at > now() from public.mocks where id=pg_temp.v('mock')), 'the student sees the mock and when it opens');
select pg_temp.refused($$select pg_temp.sit()$$, '42501', 'nobody starts it before then');
with changed as (update public.mocks set opens_at=null where id=pg_temp.v('mock') returning 1)
select pg_temp.ok((select count(*)=0 from changed), 'a student cannot move the date');
select pg_temp.as_user('mentor');
with changed as (update public.mocks set opens_at=null where id=pg_temp.v('mock') returning 1)
select pg_temp.ok((select count(*)=0 from changed), 'nor can a mentor');
select pg_temp.as_user('admin');
update public.mocks set opens_at=now() where id=pg_temp.v('mock');
select pg_temp.as_user('sitter');
select pg_temp.sit();
select pg_temp.ok((select count(*)=1 from public.attempts where student_id=pg_temp.uid('sitter')), 'it starts from the moment it opens');
select pg_temp.as_user('admin');
with changed as (update public.mocks set opens_at=now()+interval '1 day' where id=pg_temp.v('mock') returning 1)
select pg_temp.ok((select count(*)=1 from changed), 'the date can change after students have sat it');
select pg_temp.as_user('sitter');
with changed as (update public.attempts set status='submitted' where student_id=pg_temp.uid('sitter') returning 1)
select pg_temp.ok((select count(*)=1 from changed), 'an attempt under way is still handed in');
select pg_temp.refused($$select pg_temp.sit()$$, '42501', 'a retake waits for the date too');
select pg_temp.as_user('admin');
update public.mocks set opens_at=null where id=pg_temp.v('mock');
select pg_temp.as_user('sitter');
select pg_temp.sit();
select pg_temp.ok((select count(*)=2 from public.attempts where student_id=pg_temp.uid('sitter')), 'no date means open now');
reset role;
select current_setting('probe.passes') as passes;
rollback;
