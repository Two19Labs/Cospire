-- Questions more than 5 students have answered and nobody has got right (the
-- Client's review, 30 Dec 2026): the key or the question may be wrong. Counts
-- students, not attempts. Unanswered rows and essays do not count: an essay has
-- no right answer. A corrected and rescored question leaves the list by itself.
--
-- As `mock_list_counts`: checked once that the caller is an admin, then
-- counted, because row-level access on every answer is slow. Anybody else gets
-- no rows.
begin;

create function public.questions_nobody_right()
returns table (question_id bigint, body text, students bigint, last_answered timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.body, count(distinct a.student_id), max(a.submitted_at)
    from public.questions as q
    join public.attempt_responses as r on r.question_id = q.id
    join public.attempts as a on a.id = r.attempt_id
   where q.org_id = (select private.current_org_id())
     and (select private.is_admin_of_org((select private.current_org_id())))
     and q.archived_at is null
     and a.submitted_at is not null
     and r.answer is not null
     and r.is_correct is not null
   group by q.id
  having count(distinct a.student_id) > 5 and not bool_or(r.is_correct)
   order by max(a.submitted_at) desc
   limit 25
$$;

revoke execute on function public.questions_nobody_right() from public, anon;
grant execute on function public.questions_nobody_right() to authenticated;

commit;
