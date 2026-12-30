-- The numbers on the admin's mock list. Counting through the tables checked
-- row-level access on every question and attempt, 3.2 seconds for 8 mocks. This
-- checks once per mock that the caller is an admin of its organisation, then
-- counts. Anybody else gets no rows.
begin;

create function public.mock_list_counts(p_mock_ids bigint[])
returns table (mock_id bigint, section_count bigint, question_count bigint, attempt_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    (select count(*) from public.mock_sections as s where s.mock_id = m.id),
    (select count(*) from public.mock_questions as mq
       join public.questions as q on q.id = mq.question_id
      where mq.mock_id = m.id and q.type <> 'di_stimulus'),
    (select count(*) from public.attempts as a where a.mock_id = m.id)
  from public.mocks as m
  where m.id = any (p_mock_ids)
    and private.is_admin_of_org(m.org_id)
$$;

revoke execute on function public.mock_list_counts(bigint[]) from public, anon;
grant execute on function public.mock_list_counts(bigint[]) to authenticated;

commit;
