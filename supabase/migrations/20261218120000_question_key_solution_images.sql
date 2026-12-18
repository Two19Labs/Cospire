-- Pictures inside a worked solution (walkthrough 4h).
--
-- A solution picture must NOT live in questions.images: those are signed and
-- shown to the student during the attempt, so the answer would leak mid-exam.
-- It lives beside the solution text, on question_keys, which a student sees
-- only on the result screen. Same bucket, same path shape and same validator
-- as question images, so the existing storage policies already cover it.
--
-- The three write functions gain p_solution_images. The old signatures are
-- dropped, not overloaded: two candidates for one call would make every RPC
-- ambiguous. The new argument defaults to null, meaning "leave the pictures as
-- they are", so the application deployed before this change keeps working.

begin;

alter table public.question_keys
  add column solution_images jsonb not null default '[]'::jsonb,
  add constraint question_keys_solution_images_valid
    check (private.question_images_valid(solution_images, org_id) is true);

grant update (solution_images) on table public.question_keys to authenticated;

drop function public.approve_question_import_into(
  bigint, bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text
);
drop function public.approve_question_import(
  bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text
);
drop function public.save_question(
  bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text
);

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
  p_solution_images jsonb default null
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
      section_id, topic, difficulty, marks
    )
    values (
      caller_org, p_parent_id, p_type, p_body, coalesce(p_options, '[]'::jsonb),
      coalesce(p_images, '[]'::jsonb), p_section_id, clean_topic, p_difficulty, p_marks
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
           marks = p_marks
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

create function public.approve_question_import(
  p_import_id bigint,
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
  p_solution_images jsonb default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id bigint;
  decided_id bigint;
begin
  saved_id := public.save_question(
    null, p_type, p_body, p_options, p_images, p_parent_id,
    p_section_id, p_topic, p_difficulty, p_marks, p_correct_answer, p_solution, p_solution_images
  );

  update public.question_imports
     set status = 'approved',
         question_id = saved_id
   where id = p_import_id
     and status = 'pending_review'
  returning id into decided_id;

  if decided_id is null then
    raise exception 'import % is not awaiting review', p_import_id using errcode = 'P0002';
  end if;

  return saved_id;
end;
$$;

create function public.approve_question_import_into(
  p_import_id bigint,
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
  p_solution_images jsonb default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved_id bigint;
  decided_id bigint;
begin
  if p_question_id is null then
    raise exception 'a corrected version must name the question it corrects' using errcode = '22023';
  end if;

  saved_id := public.save_question(
    p_question_id, p_type, p_body, p_options, p_images, p_parent_id,
    p_section_id, p_topic, p_difficulty, p_marks, p_correct_answer, p_solution, p_solution_images
  );

  update public.question_imports
     set status = 'approved',
         question_id = saved_id
   where id = p_import_id
     and status = 'pending_review'
  returning id into decided_id;

  if decided_id is null then
    raise exception 'import % is not awaiting review', p_import_id using errcode = 'P0002';
  end if;

  return saved_id;
end;
$$;

revoke execute on function public.save_question(
  bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb
) from public, anon;
grant execute on function public.save_question(
  bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb
) to authenticated;
revoke execute on function public.approve_question_import(
  bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb
) from public, anon;
grant execute on function public.approve_question_import(
  bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb
) to authenticated;
revoke execute on function public.approve_question_import_into(
  bigint, bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb
) from public, anon;
grant execute on function public.approve_question_import_into(
  bigint, bigint, text, text, jsonb, jsonb, bigint, bigint, text, text, numeric, jsonb, text, jsonb
) to authenticated;

commit;
