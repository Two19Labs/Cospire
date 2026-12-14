-- Mentors file help tickets too (v9 `m-help`): "Questions about the platform go
-- to the Cospire team." They land in the same admin inbox as a student's.
--
-- A mentor, like a student, files only their own report, in their own
-- organisation, as `open`, and reads only their own. A mentor files a `ticket`
-- only: content mistakes are reported by students from the button on their
-- pages. A mentor still cannot read anyone else's report, change a status
-- (the update policy is admin only) or delete (no privilege, no policy).
--
-- The column grants of 20261123100000 already cover this: `authenticated` may
-- insert only org_id, reporter_id, kind, page and comment. The reporter/org
-- foreign key points at `profiles (id, org_id)`, which a mentor has.
--
-- Additive: two new policies. The student and admin policies are untouched.

begin;

create policy support_reports_select_own_mentor on public.support_reports
for select to authenticated
using (
  (select private.current_app_role()) = 'mentor'
  and reporter_id = (select auth.uid())
);

create policy support_reports_insert_own_mentor on public.support_reports
for insert to authenticated
with check (
  (select private.current_app_role()) = 'mentor'
  and kind = 'ticket'
  and reporter_id = (select auth.uid())
  and org_id = (select private.current_org_id())
  and status = 'open'
  and resolved_by is null
  and resolved_at is null
);

comment on table public.support_reports is
  'Help tickets and reported content mistakes, in one admin review queue (D65). Students insert and read their own; mentors insert and read their own help tickets; admins of the org read and set the status; nobody deletes.';

commit;
