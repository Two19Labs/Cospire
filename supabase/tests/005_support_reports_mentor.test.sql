-- Covers 20261214100000_support_reports_mentor_tickets.sql: a mentor files and
-- reads only their own help ticket, and nothing else changes. Write side first
-- (operating manual §11).

begin;

create extension if not exists pgtap with schema extensions;
grant usage on schema extensions to anon, authenticated;

select extensions.plan(9);

insert into public.orgs (name) values ('Mentor help test org');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at)
values
  ('eeeeeeee-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'mhelp.mentor@example.com', 'x', now(), now(), now()),
  ('eeeeeeee-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'mhelp.other@example.com', 'x', now(), now(), now()),
  ('eeeeeeee-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'mhelp.student@example.com', 'x', now(), now(), now());

insert into public.profiles (id, org_id, role, name, email)
select u.id, o.id, u.role_name, u.display_name, u.email
  from public.orgs as o,
       (values ('eeeeeeee-0000-0000-0000-000000000001'::uuid, 'mentor',  'Help Mentor',  'mhelp.mentor@example.com'),
               ('eeeeeeee-0000-0000-0000-000000000002'::uuid, 'mentor',  'Other Mentor', 'mhelp.other@example.com'),
               ('eeeeeeee-0000-0000-0000-000000000003'::uuid, 'student', 'Help Student', 'mhelp.student@example.com'))
         as u (id, role_name, display_name, email)
 where o.name = 'Mentor help test org';

select set_config('t.org', (select id::text from public.orgs where name = 'Mentor help test org'), true);

set local role authenticated;

select set_config('request.jwt.claims',
  '{"sub": "eeeeeeee-0000-0000-0000-000000000001", "role": "authenticated"}', true);

select extensions.lives_ok(
  $$insert into public.support_reports (org_id, reporter_id, kind, page, comment)
    values (current_setting('t.org')::bigint, 'eeeeeeee-0000-0000-0000-000000000001', 'ticket', '/mentor/help', 'help')$$,
  'a mentor files their own help ticket'
);

select extensions.throws_ok(
  $$insert into public.support_reports (org_id, reporter_id, kind, page, comment)
    values (current_setting('t.org')::bigint, 'eeeeeeee-0000-0000-0000-000000000002', 'ticket', '/mentor/help', 'x')$$,
  '42501', null, 'a mentor cannot file in another user''s name'
);

select extensions.throws_ok(
  $$insert into public.support_reports (org_id, reporter_id, kind, page, comment)
    values (current_setting('t.org')::bigint, 'eeeeeeee-0000-0000-0000-000000000001', 'mistake', '/mentor', 'x')$$,
  '42501', null, 'a mentor files tickets only'
);

select extensions.is_empty(
  $$update public.support_reports set status = 'resolved' returning id$$,
  'a mentor cannot change a status'
);

select extensions.is(
  (select count(*)::int from public.support_reports), 1,
  'a mentor reads their own ticket'
);

select set_config('request.jwt.claims',
  '{"sub": "eeeeeeee-0000-0000-0000-000000000002", "role": "authenticated"}', true);

select extensions.is_empty(
  $$select id from public.support_reports$$,
  'another mentor reads nothing'
);

select set_config('request.jwt.claims',
  '{"sub": "eeeeeeee-0000-0000-0000-000000000003", "role": "authenticated"}', true);

select extensions.is_empty(
  $$select id from public.support_reports$$,
  'a student does not read a mentor''s ticket'
);

select extensions.lives_ok(
  $$insert into public.support_reports (org_id, reporter_id, kind, page, comment)
    values (current_setting('t.org')::bigint, 'eeeeeeee-0000-0000-0000-000000000003', 'mistake', '/student', 'typo')$$,
  'a student still files their own report'
);

select extensions.is(
  (select count(*)::int from public.support_reports), 1,
  'and still reads only their own'
);

reset role;
select * from extensions.finish();
rollback;
