-- An essay can carry a word limit (the Client's paper formats: the Ashoka essay
-- is "under 250 words"). It is shown to the student as they write and to
-- whoever marks it. It is not enforced: an essay that runs over is still handed
-- in, and the marker sees by how much.
begin;

alter table public.questions
  add column word_limit integer,
  add constraint questions_word_limit_valid
    check (word_limit is null or (type = 'essay' and word_limit between 1 and 5000));

-- `save_question` as it was, with the limit added at the end. The default keeps
-- every caller that does not send one working, the deployed code included.
drop function public.save_question(bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb);

create function public.save_question(
  p_question_id bigint,
  p_type text,
  p_body text,
  p_options jsonb,
  p_images jsonb,
  p_parent_id bigint,
  p_section_id bigint,
  p_topic text,
  p_difficulty text,
  p_marks numeric,
  p_correct_answer jsonb,
  p_solution text,
  p_solution_images jsonb default null,
  p_word_limit integer default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_org bigint := private.current_org_id();
  clean_topic text := regexp_replace(btrim(coalesce(p_topic, '')), '\s+', ' ', 'g');
  existing_topic text;
  clean_solution text := nullif(btrim(coalesce(p_solution, '')), '');
  saved_id bigint;
begin
  if caller_org is null then
    raise exception 'no active account' using errcode = '42501';
  end if;

  select q.topic into existing_topic
    from public.questions as q
   where q.org_id = caller_org
     and q.section_id = p_section_id
     and lower(q.topic) = lower(clean_topic)
     and q.id is distinct from p_question_id
   order by q.id
   limit 1;
  clean_topic := coalesce(existing_topic, clean_topic);

  if p_question_id is null then
    insert into public.questions (
      org_id, parent_id, type, body, options, images,
      section_id, topic, difficulty, marks, word_limit
    )
    values (
      caller_org, p_parent_id, p_type, p_body, coalesce(p_options, '[]'::jsonb),
      coalesce(p_images, '[]'::jsonb), p_section_id, clean_topic, p_difficulty, p_marks, p_word_limit
    )
    returning id into saved_id;
  else
    update public.questions
       set parent_id = p_parent_id,
           type = p_type,
           body = p_body,
           options = coalesce(p_options, '[]'::jsonb),
           images = coalesce(p_images, '[]'::jsonb),
           section_id = p_section_id,
           topic = clean_topic,
           difficulty = p_difficulty,
           marks = p_marks,
           word_limit = p_word_limit
     where id = p_question_id
       and org_id = caller_org
    returning id into saved_id;

    if saved_id is null then
      raise exception 'question % was not found', p_question_id using errcode = 'P0002';
    end if;
  end if;

  if p_type <> 'di_stimulus' then
    update public.question_keys
       set correct_answer = p_correct_answer,
           solution = clean_solution,
           solution_images = coalesce(p_solution_images, solution_images)
     where question_id = saved_id;

    if not found then
      insert into public.question_keys (question_id, org_id, correct_answer, solution, solution_images)
      values (saved_id, caller_org, p_correct_answer, clean_solution, coalesce(p_solution_images, '[]'::jsonb));
    end if;
  end if;

  return saved_id;
end;
$$;

revoke execute on function public.save_question(bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb, integer) from public, anon;
grant execute on function public.save_question(bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb, integer) to authenticated;

commit;
