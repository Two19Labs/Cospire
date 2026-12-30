-- Rollback-only check of the course logo bucket and column:
--   npx supabase db query --linked -f scripts/verify/course-logos.sql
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

select set_config('probe.course', (select min(id)::text from public.courses where org_id=1), true);
select pg_temp.ok((select count(*)=1 from storage.buckets where id='course-logos' and public and file_size_limit=524288 and not ('image/svg+xml' = any(allowed_mime_types))), 'the bucket is there, small files only, no SVG');

set local role authenticated;
select pg_temp.as_user('admin');
insert into storage.objects (bucket_id, name) values ('course-logos', 'org/1/0a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.png');
select pg_temp.ok((select count(*)=1 from storage.objects where bucket_id='course-logos' and name='org/1/0a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.png'), 'an admin uploads a logo');
update public.courses set logo_path='org/1/0a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.png' where id=pg_temp.v('course');
select pg_temp.ok((select logo_path is not null from public.courses where id=pg_temp.v('course')), 'and puts it on a course');
select pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('course-logos', 'org/999999/0a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.png')$q$, '42501', 'not under another organisation');
select pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('course-logos', 'org/1/0a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.svg')$q$, '42501', 'not an SVG');
select pg_temp.refused($q$update public.courses set logo_path='org/999999/0a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.png' where id=pg_temp.v('course')$q$, '23514', 'a course cannot point at another organisation''s logo');
select pg_temp.refused($q$update public.courses set logo_path='https://example.com/x.png' where id=pg_temp.v('course')$q$, '23514', 'or at another site');

select pg_temp.as_user('student');
select pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('course-logos', 'org/1/1a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.png')$q$, '42501', 'a student cannot upload');
select pg_temp.ok((select count(*)=0 from storage.objects where bucket_id='course-logos'), 'or list the bucket');
select pg_temp.as_user('mentor');
select pg_temp.refused($q$insert into storage.objects (bucket_id, name) values ('course-logos', 'org/1/1a1b2c3d-0a1b-0a1b-0a1b-0a1b2c3d4e5f.png')$q$, '42501', 'a mentor cannot upload');
reset role;
select current_setting('probe.passes') as passes;
rollback;
