-- One clean list of sections and topics (Client call, 2026-12-30): an admin can
-- see every topic with its count, and merge two sections or several topics.
--
-- All three run as the caller, so the existing row rules and column grants
-- still decide what may be read and changed; the admin check is on top, because
-- a mentor may edit a question but not reshape the whole bank. No question is
-- ever deleted: only its section or topic changes. Papers keep the section
-- names they were built with (`mock_sections.title`).
--
-- Additive: three functions.

begin;

create or replace function public.question_topic_counts()
returns table (section_id bigint, topic text, questions bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select q.section_id, q.topic, count(*)
    from public.questions as q
   where (select private.is_admin_of_org((select private.current_org_id())))
     and q.org_id = (select private.current_org_id())
   group by q.section_id, q.topic
$$;

-- Moves every question of one section into another, then removes the empty one.
-- A set's sub-questions follow it by `questions_cascade_stimulus_section`.
create or replace function public.merge_question_sections(p_from bigint, p_into bigint)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_org bigint := (select private.current_org_id());
  moved bigint;
begin
  if caller_org is null or not (select private.is_admin_of_org(caller_org)) then
    raise exception 'only an admin can merge sections' using errcode = '42501';
  end if;
  if p_from = p_into then
    raise exception 'choose two different sections' using errcode = '22023';
  end if;
  -- Both in this organisation, and held until the end so neither is removed or
  -- merged by someone else meanwhile.
  perform 1 from public.question_sections as s
    where s.org_id = caller_org and s.id in (p_from, p_into) order by s.id for update;
  if (select count(*) from public.question_sections as s where s.org_id = caller_org and s.id in (p_from, p_into)) <> 2 then
    raise exception 'that section no longer exists' using errcode = 'P0002';
  end if;

  select count(*) into moved from public.questions as q where q.org_id = caller_org and q.section_id = p_from;
  update public.questions as q set section_id = p_into
   where q.org_id = caller_org and q.section_id = p_from and q.parent_id is null;
  delete from public.question_sections as s where s.org_id = caller_org and s.id = p_from;
  return moved;
end;
$$;

-- Gives every question with one of these topics, in one section, a single
-- topic. With one name in the list it is a rename.
create or replace function public.merge_question_topics(p_section bigint, p_from text[], p_into text)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_org bigint := (select private.current_org_id());
  clean text := btrim(regexp_replace(coalesce(p_into, ''), '\s+', ' ', 'g'));
  changed bigint;
begin
  if caller_org is null or not (select private.is_admin_of_org(caller_org)) then
    raise exception 'only an admin can merge topics' using errcode = '42501';
  end if;
  if clean = '' or coalesce(cardinality(p_from), 0) = 0 then
    raise exception 'choose the topics and the name to keep' using errcode = '22023';
  end if;
  update public.questions as q set topic = clean
   where q.org_id = caller_org and q.section_id = p_section and q.topic = any (p_from) and q.topic <> clean;
  get diagnostics changed = row_count;
  return changed;
end;
$$;

revoke all on function public.question_topic_counts() from public, anon;
revoke all on function public.merge_question_sections(bigint, bigint) from public, anon;
revoke all on function public.merge_question_topics(bigint, text[], text) from public, anon;
grant execute on function public.question_topic_counts() to authenticated;
grant execute on function public.merge_question_sections(bigint, bigint) to authenticated;
grant execute on function public.merge_question_topics(bigint, text[], text) to authenticated;

commit;
