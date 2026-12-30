-- Practice (Client review, Dec 2026, chunk 4B). A module's topic test already
-- hides its clock, resumes, scores each attempt and shows answers only after
-- submitting. Two things were missing: it still ended after 24 hours, and the
-- team could not see who had not started.
begin;

-- 1. A clock that never runs out. Ten years rather than NULL, so every function
-- and screen that adds `duration_minutes` to `started_at` stays as it is.
alter table public.mocks drop constraint mocks_duration_valid;
alter table public.mocks add constraint mocks_duration_valid check (
  case when is_topic_test then duration_minutes = 5256000 else duration_minutes between 1 and 1440 end
);

create function private.set_practice_clock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_topic_test then new.duration_minutes := 5256000; end if;
  return new;
end;
$$;
revoke execute on function private.set_practice_clock() from public, anon, authenticated;

-- Named to run before `mocks_guard_write`, which compares old and new settings.
create trigger mocks_clock_practice
before insert or update on public.mocks
for each row execute function private.set_practice_clock();

update public.mocks set duration_minutes = 5256000 where is_topic_test;

-- 2. The sweep takes the oldest open attempts, 200 at a time. Practice left open
-- for months would fill that batch and stop real mocks from being closed, so it
-- is left out. The rest of the body is unchanged.
create or replace function private.close_expired_attempts(batch integer default 200)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  closed integer;
begin
  -- The trigger reserves `submitted_at` and `submitted_by` for the server
  -- (`private.is_trusted_writer`). The flag is transaction-local and no client
  -- can set it; the same pattern as `private.mark_for_rescore`.
  perform set_config('cospire.system_write', 'on', true);

  with candidate as (
    select a.id,
           a.mock_id,
           a.started_at + make_interval(mins => m.duration_minutes) as paper_end
      from public.attempts as a
      join public.mocks as m on m.id = a.mock_id
     where a.status = 'in_progress'
       and not m.is_topic_test
     order by a.started_at
     limit batch
     for no key update of a skip locked
  ),
  ended as (
    select c.id,
           case
             when now() > c.paper_end + private.attempt_grace() then c.paper_end
             else sections.last_end
           end as ended_at
      from candidate as c
      left join lateral (
        select max(
                 coalesce(
                   entered.submitted_at,
                   case
                     when ms.duration_minutes is null then c.paper_end
                     else least(entered.started_at + make_interval(mins => ms.duration_minutes), c.paper_end)
                   end
                 )
               ) as last_end
          from public.mock_sections as ms
          left join public.attempt_sections as entered
                 on entered.attempt_id = c.id
                and entered.mock_section_id = ms.id
         where ms.mock_id = c.mock_id
        having count(*) > 0
           -- every section entered: an unentered one can still be started
           and count(entered.attempt_id) = count(*)
           and bool_and(
                 entered.submitted_at is not null
                 or now() > (
                      case
                        when ms.duration_minutes is null then c.paper_end
                        else least(entered.started_at + make_interval(mins => ms.duration_minutes), c.paper_end)
                      end
                    ) + private.attempt_grace()
               )
      ) as sections on true
  )
  update public.attempts as a
     set status = 'submitted',
         submitted_at = ended.ended_at,
         submitted_by = 'timer'
    from ended
   where a.id = ended.id
     and ended.ended_at is not null
     -- Re-checked under the row's own lock: a student who pressed submit in
     -- the same minute closed it as theirs, and that must stand.
     and a.status = 'in_progress';
  get diagnostics closed = row_count;
  perform set_config('cospire.system_write', 'off', true);
  return closed;
end;
$$;

-- 3. Who has not started, who is working and who has submitted, for each
-- practice set of each course. An admin sees the organisation's students, a
-- mentor their own. SECURITY DEFINER because a mentor cannot read courses or
-- grants; the caller's reach is the `visible` step. One row per set, students
-- inside it, so the API's 1,000-row ceiling is never near.
create function public.list_practice_progress(p_limit integer, p_offset integer)
returns table (course_id bigint, course_title text, mock_id bigint, title text, module_title text, students jsonb, total bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with visible as (
    select student.id, student.name, student.email, access.resource_id as course_id
      from public.profiles as student
      join public.content_access as access
        on access.student_id = student.id and access.org_id = student.org_id and access.resource_type = 'course'
     where student.org_id = (select private.current_org_id())
       and student.role = 'student'
       and student.status = 'active'
       and ((select private.is_admin_of_org((select private.current_org_id()))) or private.is_assigned_mentor(student.id))
  ),
  sets as (
    select distinct on (course.id, mock.id)
           course.id as course_id, course.title as course_title, mock.id as mock_id, mock.title,
           module.title as module_title, section.sort_order as s1, coalesce(placed.sort_order, 0) as s2, item.sort_order as s3
      from public.mocks as mock
      join public.curriculum_items as item on item.type = 'test' and item.ref_id = mock.id
      left join public.modules as module on module.id = item.module_id
      left join public.section_modules as placed on placed.module_id = item.module_id
      join public.sections as section on section.id = coalesce(item.section_id, placed.section_id)
      join public.courses as course on course.id = section.course_id and course.kind = 'programme'
     where mock.is_topic_test
       and mock.status = 'published'
       and mock.org_id = (select private.current_org_id())
       and exists (select 1 from visible where visible.course_id = course.id)
     order by course.id, mock.id, section.sort_order, placed.sort_order, item.sort_order
  ),
  page as (
    select sets.*, count(*) over () as total
      from sets
     order by course_title, course_id, s1, s2, s3, mock_id
     limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0)
  )
  select page.course_id, page.course_title, page.mock_id, page.title, page.module_title,
         (
           select jsonb_agg(jsonb_build_object(
                    'id', visible.id, 'name', visible.name, 'email', visible.email,
                    'open', coalesce(tried.open, false),
                    'answered', coalesce(tried.answered, 0),
                    'submitted', coalesce(tried.submitted, 0),
                    'right', tried.correct, 'at', tried.at
                  ) order by visible.name, visible.id)
             from visible
             left join lateral (
               select bool_or(a.status = 'in_progress') as open,
                      count(*) filter (where a.status = 'submitted') as submitted,
                      max(coalesce(a.submitted_at, a.started_at)) as at,
                      (array_agg((select count(*) from public.attempt_responses as r where r.attempt_id = a.id and r.answer is not null))
                         filter (where a.status = 'in_progress'))[1] as answered,
                      (array_agg((select count(*) from public.attempt_responses as r where r.attempt_id = a.id and r.is_correct) order by a.submitted_at desc)
                         filter (where a.status = 'submitted' and a.score is not null))[1] as correct
                 from public.attempts as a
                where a.mock_id = page.mock_id and a.student_id = visible.id
                  and (a.course_id = page.course_id or a.course_id is null)
             ) as tried on true
            where visible.course_id = page.course_id
         ),
         page.total
    from page
   order by page.course_title, page.course_id, page.s1, page.s2, page.s3, page.mock_id
$$;
revoke execute on function public.list_practice_progress(integer, integer) from public, anon;
grant execute on function public.list_practice_progress(integer, integer) to authenticated;

commit;
