-- Rollback-only check of who can read and write `document_folders`:
--   npx supabase db query --linked -f scripts/verify/document-folders.sql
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

set local role authenticated;
select pg_temp.as_user('admin');
insert into public.document_folders (org_id, name) values (1, 'Probe folder');
select pg_temp.ok((select count(*)=1 from public.document_folders where name='Probe folder'), 'an admin makes an empty folder and sees it');
update public.document_folders set name='Probe folder 2' where name='Probe folder';
select pg_temp.ok((select count(*)=1 from public.document_folders where name='Probe folder 2'), 'and renames it');
select pg_temp.refused($q$insert into public.document_folders (org_id, name) values (1, 'PROBE FOLDER 2')$q$, '23505', 'the same name in other capitals is refused');
select pg_temp.refused($q$insert into public.document_folders (org_id, name) values (1, '')$q$, '23514', 'a blank name is refused');
select pg_temp.refused($q$insert into public.document_folders (org_id, name) values (1, 'a/b')$q$, '23514', 'a slash is refused');
select pg_temp.refused($q$insert into public.document_folders (org_id, name) values (999999, 'Probe other org')$q$, '42501', 'another organisation is refused');

select pg_temp.as_user('student');
select pg_temp.ok((select count(*)=0 from public.document_folders), 'a student reads nothing');
select pg_temp.refused($q$insert into public.document_folders (org_id, name) values (1, 'Probe student')$q$, '42501', 'or writes');
select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=0 from public.document_folders), 'a mentor reads nothing');
select pg_temp.refused($q$insert into public.document_folders (org_id, name) values (1, 'Probe mentor')$q$, '42501', 'or writes');

select pg_temp.as_user('admin');
delete from public.document_folders where name='Probe folder 2';
select pg_temp.ok((select count(*)=0 from public.document_folders where name='Probe folder 2'), 'an admin removes it');
reset role;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text) to anon;
set local role anon;
select pg_temp.refused('select 1 from public.document_folders', '42501', 'signed out reads nothing');
reset role;
select current_setting('probe.passes') as passes;
rollback;
