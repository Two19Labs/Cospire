-- Rollback-only check of `class_ratings`:
--   npx supabase db query --linked -f scripts/verify/class-ratings.sql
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


create or replace function pg_temp.uid(key text) returns uuid language sql as $$ select current_setting('probe.'||key)::uuid $$;
create or replace function pg_temp.rate(who text, item text, stars int) returns void language sql as $$
  insert into public.class_ratings (student_id, course_id, item_id, org_id, stars, comment)
  values (pg_temp.uid(who), pg_temp.v('course'), pg_temp.v(item), 1, stars, 'A little slower, please')
  on conflict (student_id, course_id, item_id) do update set stars=excluded.stars, comment=excluded.comment
$$;
grant execute on function pg_temp.uid(text), pg_temp.rate(text,text,int) to authenticated;

-- Two new students, one enrolled on a course that holds a recording, and a new
-- mentor for that student. All of it is rolled back.
select set_config('probe.course', s.course_id::text, true), set_config('probe.video', v.id::text, true)
from public.curriculum_items v join public.section_modules sm on sm.module_id=v.module_id join public.sections s on s.id=sm.section_id
where v.type='video' and v.org_id=1 order by v.id limit 1;
select set_config('probe.text', id::text, true) from public.curriculum_items where type='text' and private.course_has_item(pg_temp.v('course'), id) order by id limit 1;
select set_config('probe.'||k, gen_random_uuid()::text, true) from unnest(array['sitter','other','coach']) k;
insert into auth.users (id, instance_id, aud, role, email) select pg_temp.uid(k), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'probe-'||k||'@example.com' from unnest(array['sitter','other','coach']) k;
insert into public.profiles (id, org_id, role, name, email, status) select pg_temp.uid(k), 1, case k when 'coach' then 'mentor' else 'student' end, 'Probe '||k, 'probe-'||k||'@example.com', 'active' from unnest(array['sitter','other','coach']) k
  on conflict (id) do update set role=excluded.role;
insert into public.content_access (student_id, org_id, resource_type, resource_id, granted_by) values (pg_temp.uid('sitter'), 1, 'course', pg_temp.v('course'), pg_temp.uid('admin'));
insert into public.mentor_assignments (mentor_id, student_id, org_id, assigned_by) values (pg_temp.uid('coach'), pg_temp.uid('sitter'), 1, pg_temp.uid('admin'));

set local role authenticated; select pg_temp.as_user('sitter');
select pg_temp.rate('sitter','video',4);
select pg_temp.rate('sitter','video',5);
select pg_temp.ok((select count(*)=1 and min(stars)=5 from public.class_ratings), 'a student rates a class once and can change it');
select pg_temp.refused($$select pg_temp.rate('other','video',1)$$, '42501', 'nobody rates for somebody else');
select pg_temp.refused($$select pg_temp.rate('sitter','text',4)$$, '42501', 'only recordings are rated');
select pg_temp.refused($$select pg_temp.rate('sitter','video',6)$$, '23514', 'stars stop at five');
select pg_temp.ok((select count(*)=0 from public.list_class_ratings()), 'the list gives a student nothing');
select pg_temp.as_user('other');
select pg_temp.refused($$select pg_temp.rate('other','video',1)$$, '42501', 'a student without the course cannot rate it');
select pg_temp.ok((select count(*)=0 from public.class_ratings), 'another student sees nothing');
select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=0 from public.class_ratings where student_id=pg_temp.uid('sitter')), 'a mentor who is not theirs sees nothing');
select pg_temp.ok((select count(*)=0 from public.list_class_ratings() where student_name='Probe sitter'), 'nor in the list');
select pg_temp.as_user('coach');
select pg_temp.ok((select count(*)=1 from public.class_ratings), 'their mentor sees it');
select pg_temp.ok((select count(*)=1 and min(stars)=5 and min(total)=1 and bool_and(class_title<>'' and course_title<>'') from public.list_class_ratings()), 'with the names, in the list');
with changed as (update public.class_ratings set stars=1 returning 1)
select pg_temp.ok((select count(*)=0 from changed), 'a mentor cannot change it');
select pg_temp.as_user('admin');
select pg_temp.ok((select count(*)=1 from public.list_class_ratings() where student_name='Probe sitter'), 'an admin sees it');
with changed as (update public.class_ratings set stars=1 returning 1)
select pg_temp.ok((select count(*)=0 from changed), 'an admin cannot change it');
reset role;
grant execute on function pg_temp.ok(boolean,text), pg_temp.refused(text,text,text) to anon;
set local role anon;
select pg_temp.refused('select * from public.class_ratings', '42501', 'signed out is refused');
select pg_temp.refused('select * from public.list_class_ratings()', '42501', 'signed out is refused the list');
reset role;
select current_setting('probe.passes') as passes;
rollback;
