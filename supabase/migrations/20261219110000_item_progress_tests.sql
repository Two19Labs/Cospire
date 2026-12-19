-- Owner rule 2026-12-19: an item is done only when the student clicks
-- "Complete and Continue", tests included (previously a test was ticked by any
-- submitted attempt). So a student may now record item_progress on a test item.
-- Same function, one type added; the policies that call it are unchanged.
create or replace function private.student_may_record_progress(
  target_item_id bigint,
  target_course_id bigint,
  target_org_id bigint
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_active_student()
     and target_org_id = private.current_org_id()
     and private.student_reaches_programme(target_course_id)
     and private.course_has_item(target_course_id, target_item_id)
     and exists (
       select 1 from public.curriculum_items
        where id = target_item_id
          and org_id = target_org_id
          and type in ('document', 'text', 'video', 'test')
     );
$$;

revoke execute on function private.student_may_record_progress(bigint, bigint, bigint) from public, anon;
grant execute on function private.student_may_record_progress(bigint, bigint, bigint) to authenticated;
