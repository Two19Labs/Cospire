-- Rollback-only check of merging sections and topics:
--   npx supabase db query --linked -f scripts/verify/question-tags.sql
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

-- The bank as it is, so nothing here can pass by being empty.
select set_config('probe.total', count(*)::text, true) from public.questions where org_id=1;
select set_config('probe.from', section_id::text, true) from (select section_id from public.questions where org_id=1 and type='di_stimulus' group by section_id order by count(*) desc limit 1) as one;
select set_config('probe.moving', count(*)::text, true) from public.questions where org_id=1 and section_id=pg_temp.v('from');
select set_config('probe.into', min(id)::text, true) from public.question_sections where org_id=1 and id<>pg_temp.v('from');
select set_config('probe.into_had', count(*)::text, true) from public.questions where org_id=1 and section_id=pg_temp.v('into');
select set_config('probe.papers', md5(string_agg(id||title, ',' order by id)), true) from public.mock_sections;

set local role authenticated;
select pg_temp.as_user('student');
select pg_temp.ok((select count(*)=0 from public.question_topic_counts()), 'a student sees no topics');
select pg_temp.refused($q$select public.merge_question_sections(pg_temp.v('from'), pg_temp.v('into'))$q$, '42501', 'a student cannot merge sections');
select pg_temp.refused($q$select public.merge_question_topics(pg_temp.v('from'), array['x'], 'y')$q$, '42501', 'or topics');
select pg_temp.as_user('mentor');
select pg_temp.ok((select count(*)=0 from public.question_topic_counts()), 'a mentor sees no topic list');
select pg_temp.refused($q$select public.merge_question_sections(pg_temp.v('from'), pg_temp.v('into'))$q$, '42501', 'a mentor cannot merge sections');
select pg_temp.refused($q$select public.merge_question_topics(pg_temp.v('from'), array['x'], 'y')$q$, '42501', 'or topics');

select pg_temp.as_user('admin');
select pg_temp.ok((select sum(questions)=pg_temp.v('total') from public.question_topic_counts()), 'an admin''s topic counts add up to the bank');
select pg_temp.refused($q$select public.merge_question_sections(pg_temp.v('from'), pg_temp.v('from'))$q$, '22023', 'a section is not merged into itself');
select pg_temp.refused($q$select public.merge_question_sections(pg_temp.v('from'), 999999999)$q$, 'P0002', 'or into one that is not there');
select pg_temp.refused($q$select public.merge_question_topics(pg_temp.v('from'), array['x'], '  ')$q$, '22023', 'a blank topic is refused');

select set_config('probe.a', topic, true) from (select topic from public.questions where section_id=pg_temp.v('from') group by topic order by count(*) desc, topic limit 1) as one;
select set_config('probe.b', topic, true) from (select topic from public.questions where section_id=pg_temp.v('from') and topic<>current_setting('probe.a') group by topic order by topic limit 1) as one;
select set_config('probe.ab', count(*)::text, true) from public.questions where section_id=pg_temp.v('from') and topic in (current_setting('probe.a'), current_setting('probe.b'));
select public.merge_question_topics(pg_temp.v('from'), array[current_setting('probe.a'), current_setting('probe.b')], '  Probe   topic ');
select pg_temp.ok((select count(*)=pg_temp.v('ab') from public.questions where section_id=pg_temp.v('from') and topic='Probe topic'), 'two topics become one, spaces tidied');

select pg_temp.ok(public.merge_question_sections(pg_temp.v('from'), pg_temp.v('into'))=pg_temp.v('moving'), 'the section''s questions move, sets included');
select pg_temp.ok((select count(*)=pg_temp.v('into_had')+pg_temp.v('moving') from public.questions where section_id=pg_temp.v('into')), 'all of them');
select pg_temp.ok((select count(*)=0 from public.question_sections where id=pg_temp.v('from')), 'and the empty section goes');
select pg_temp.ok((select count(*)=0 from public.questions c join public.questions p on p.id=c.parent_id where p.section_id<>c.section_id), 'every set is still in one section');
reset role;
select pg_temp.ok((select count(*)=pg_temp.v('total') from public.questions where org_id=1), 'no question is lost');
select pg_temp.ok((select md5(string_agg(id||title, ',' order by id))=current_setting('probe.papers') from public.mock_sections), 'papers keep their section names');
grant execute on function pg_temp.refused(text,text,text), pg_temp.ok(boolean,text) to anon;
set local role anon;
select pg_temp.refused('select public.question_topic_counts()', '42501', 'signed out is refused');
reset role;
select current_setting('probe.passes') as passes;
rollback;
