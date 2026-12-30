-- Rollback-only check of an essay's word limit:
--   npx supabase db query --linked -f scripts/verify/essay-word-limit.sql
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


select set_config('probe.section', id::text, true) from public.question_sections where org_id=1 order by id limit 1;
create or replace function pg_temp.save(kind text, words int) returns bigint language sql as $$
  select public.save_question(p_question_id => null, p_type => kind, p_body => 'Probe', p_options => case kind when 'mcq' then '[{"id":"a","text":"1"},{"id":"b","text":"2"}]'::jsonb else '[]'::jsonb end,
    p_images => '[]', p_parent_id => null, p_section_id => pg_temp.v('section'), p_topic => 'Probe', p_difficulty => 'easy', p_marks => 5,
    p_correct_answer => case kind when 'mcq' then '{"options":["a"]}'::jsonb end, p_solution => null, p_word_limit => words)
$$;
grant execute on function pg_temp.save(text,int) to authenticated;
set local role authenticated; select pg_temp.as_user('admin');
select set_config('probe.essay', pg_temp.save('essay', 250)::text, true);
select pg_temp.ok((select word_limit=250 from public.questions where id=pg_temp.v('essay')), 'an essay keeps its limit');
select pg_temp.refused($$select pg_temp.save('mcq', 250)$$, '23514', 'only an essay has one');
select pg_temp.refused($$select pg_temp.save('essay', 0)$$, '23514', 'zero is not a limit');
-- The arguments the deployed code sends today, without a limit.
select public.save_question(p_question_id => null, p_type => 'essay', p_body => 'Probe two', p_options => '[]', p_images => '[]', p_parent_id => null,
  p_section_id => pg_temp.v('section'), p_topic => 'Probe', p_difficulty => 'easy', p_marks => 5, p_correct_answer => null, p_solution => null, p_solution_images => '[]') > 0 as saved;
select pg_temp.ok((select word_limit is null from public.questions where body='Probe two'), 'the old call still works');
-- An edit, which is held to a list of columns that an insert is not.
select public.save_question(p_question_id => pg_temp.v('essay'), p_type => 'essay', p_body => 'Probe', p_options => '[]', p_images => '[]', p_parent_id => null,
  p_section_id => pg_temp.v('section'), p_topic => 'Probe', p_difficulty => 'easy', p_marks => 5, p_correct_answer => null, p_solution => null, p_word_limit => 300) > 0 as edited;
select pg_temp.ok((select word_limit=300 from public.questions where id=pg_temp.v('essay')), 'an edit changes the limit');
select pg_temp.as_user('student');
select pg_temp.refused($$select pg_temp.save('essay', 250)$$, '42501', 'a student cannot save a question');
reset role;
select current_setting('probe.passes') as passes;
rollback;
