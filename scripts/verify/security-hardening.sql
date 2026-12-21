-- Rollback-only checks for the 2026-12-22 security audit's three migrations.
-- Rows are written with triggers and foreign keys off, because only the grants
-- and the two storage helpers are under test. Run with both migrations spliced
-- in, as `delete.sql` describes; against a database that already has them, run
-- it as it is.
begin;

create or replace function pg_temp.ok(value boolean, message text) returns void language plpgsql as $$
begin
  if value is not true then raise exception 'PROBE FAILED: %', message; end if;
  raise notice 'pass: %', message;
end $$;

-- @migrations

-- Grants ------------------------------------------------------------------
select pg_temp.ok(not exists (
  select 1 from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon'), 'a signed-out caller holds no table grant at all');
select pg_temp.ok(not exists (
  select 1 from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'authenticated' and privilege_type = 'TRUNCATE'),
  'a signed-in caller can truncate nothing');
select pg_temp.ok(has_table_privilege('authenticated', 'public.essay_marks', 'select, insert, update, delete'),
  'staff can still mark essays');

create table public.sec_probe (id int);
create function public.sec_probe_fn() returns int language sql as 'select 1';
select pg_temp.ok(not has_table_privilege('anon', 'public.sec_probe', 'select')
  and not has_table_privilege('authenticated', 'public.sec_probe', 'select'), 'a new table starts closed');
select pg_temp.ok(not has_function_privilege('anon', 'public.sec_probe_fn()', 'execute')
  and not has_function_privilege('authenticated', 'public.sec_probe_fn()', 'execute'), 'a new function starts closed');

-- ARS files ---------------------------------------------------------------
set local session_replication_role = replica;
insert into public.profiles (id, org_id, role, name, email) values
  ('00000000-0000-4000-8000-0000000000a1', -1, 'student', 'Victim', 'sec-victim@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', -1, 'student', 'Other', 'sec-other@example.test'),
  ('00000000-0000-4000-8000-0000000000b1', -1, 'mentor', 'Mentor', 'sec-mentor@example.test');
-- The mentor is assigned to Other only.
insert into public.mentor_assignments (org_id, mentor_id, student_id, assigned_by) values
  (-1, '00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-0000000000b1');
-- Other's submission names one file of its own and one of the victim's.
insert into public.ars_submissions (org_id, run_id, round_id, student_id, status, submitted_at, answer) values
  (-1, -1, -1, '00000000-0000-4000-8000-0000000000a2', 'submitted', now(), jsonb_build_object(
    'own', jsonb_build_object('storagePath', 'org/-1/ars/00000000-0000-4000-8000-0000000000a2/own.pdf'),
    'forged', jsonb_build_object('storagePath', 'org/-1/ars/00000000-0000-4000-8000-0000000000a1/essay.mp4')));
set local session_replication_role = origin;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated"}', true);
select pg_temp.ok(private.can_read_ars_object('org/-1/ars/00000000-0000-4000-8000-0000000000a2/own.pdf'),
  'a mentor reads their own student''s file');
select pg_temp.ok(not private.can_read_ars_object('org/-1/ars/00000000-0000-4000-8000-0000000000a1/essay.mp4'),
  'a mentor cannot read a stranger''s file named in their student''s answer');
select pg_temp.ok(private.ars_object_is_handed_in('org/-1/ars/00000000-0000-4000-8000-0000000000a2/own.pdf'),
  'a handed-in file is still locked');
select pg_temp.ok(not private.ars_object_is_handed_in('org/-1/ars/00000000-0000-4000-8000-0000000000a1/essay.mp4'),
  'naming someone else''s draft file does not lock it');

-- Two-step login ------------------------------------------------------------
create or replace function pg_temp.as_admin(aal text) returns void language sql as $$
  select set_config('request.jwt.claims', jsonb_build_object(
    'sub', '00000000-0000-4000-8000-0000000000c1', 'role', 'authenticated', 'aal', aal)::text, true)
$$;
set local session_replication_role = replica;
insert into public.profiles (id, org_id, role, name, email) values
  ('00000000-0000-4000-8000-0000000000c1', -1, 'admin', 'Admin', 'sec-admin@example.test');
set local session_replication_role = origin;

select pg_temp.as_admin('aal1');
select pg_temp.ok(private.is_admin_of_org(-1), 'an admin with no authenticator is unaffected');

set local session_replication_role = replica;
insert into auth.mfa_factors (id, user_id, factor_type, status, created_at, updated_at) values
  (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c1', 'totp', 'verified', now(), now());
set local session_replication_role = origin;

select pg_temp.ok(not private.is_admin_of_org(-1) and not private.is_author_of_org(-1)
  and not private.can_write_document_object('org/-1/x.pdf')
  and not private.can_read_ars_object('org/-1/ars/x/y.pdf'), 'once set up, a password alone gives no admin rights');
do $$ begin
  perform public.delete_content('mock', 1, 'x');
  raise exception 'PROBE FAILED: a password alone could delete content';
exception when insufficient_privilege then raise notice 'pass: a password alone cannot delete content';
end $$;
select pg_temp.as_admin('aal2');
select pg_temp.ok(private.is_admin_of_org(-1) and private.can_write_document_object('org/-1/x.pdf'),
  'with the code, the admin has their rights');

rollback;
