-- A full mock counts as done once it is submitted.
--
-- The rule of 2026-12-19 (20261219110000) is that an item is done when the
-- student clicks "Complete and Continue". That button is on a lesson page, and
-- a full mock does not have one, so the four MUSAT mocks could never be done
-- and the course stayed at "0 of 4". Topic tests keep the button and the rule.
--
-- On the attempt rather than in the submit action, because the cron job that
-- hands in an expired attempt submits too.

begin;

create function private.complete_full_mock_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.item_progress
    (student_id, course_id, item_id, org_id, percent, completed, completed_at)
  select new.student_id, new.course_id, item.id, new.org_id, 100, true, new.submitted_at
    from public.curriculum_items item
    join public.sections section on section.id = item.section_id
   where section.course_id = new.course_id
     and section.kind = 'mocks'
     and item.type = 'test'
     and item.ref_id = new.mock_id
  on conflict (student_id, course_id, item_id) do update
    set percent = 100, completed = true, completed_at = excluded.completed_at
    where not public.item_progress.completed;
  return null;
end;
$$;

revoke execute on function private.complete_full_mock_item() from public, anon, authenticated;

create trigger attempts_complete_full_mock
  after insert or update of status on public.attempts
  for each row
  when (new.status = 'submitted' and new.course_id is not null and new.submitted_at is not null)
  execute function private.complete_full_mock_item();

-- The mocks already submitted.
insert into public.item_progress
  (student_id, course_id, item_id, org_id, percent, completed, completed_at)
select attempt.student_id, attempt.course_id, item.id, attempt.org_id, 100, true, min(attempt.submitted_at)
  from public.attempts attempt
  join public.sections section on section.course_id = attempt.course_id and section.kind = 'mocks'
  join public.curriculum_items item
    on item.section_id = section.id and item.type = 'test' and item.ref_id = attempt.mock_id
 where attempt.status = 'submitted' and attempt.submitted_at is not null
 group by attempt.student_id, attempt.course_id, item.id, attempt.org_id
on conflict (student_id, course_id, item_id) do update
  set percent = 100, completed = true, completed_at = excluded.completed_at
  where not public.item_progress.completed;

commit;
