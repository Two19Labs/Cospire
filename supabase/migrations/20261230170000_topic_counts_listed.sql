-- The Sections screen links each topic to the question list, which hides
-- archived questions and shows a set's sub-questions only through their set.
-- `listed` is how many that list will show, beside the full count that a merge
-- moves. The return type changes, so the function is replaced; nothing
-- deployed reads it yet.

begin;

drop function if exists public.question_topic_counts();

create function public.question_topic_counts()
returns table (section_id bigint, topic text, questions bigint, listed bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select q.section_id, q.topic, count(*),
         count(*) filter (where q.parent_id is null and q.archived_at is null)
    from public.questions as q
   where (select private.is_admin_of_org((select private.current_org_id())))
     and q.org_id = (select private.current_org_id())
   group by q.section_id, q.topic
$$;

revoke all on function public.question_topic_counts() from public, anon;
grant execute on function public.question_topic_counts() to authenticated;

commit;
