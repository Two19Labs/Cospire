-- Security audit, 2026-12-22. `essay_marks` was created without the
-- `revoke all` every other table has, so it kept the project's default grants:
-- everything, TRUNCATE included, to `anon` and `authenticated`. Row level
-- security still refused every row, so this closes a missing second lock.
--
-- The defaults themselves are then narrowed, so a future migration that forgets
-- its `revoke` starts closed instead of open. A new table or function that the
-- app must reach needs an explicit `grant`, which every migration here already
-- writes. Existing objects are not affected by a change of defaults.
begin;

revoke all on table public.essay_marks from anon, authenticated;
grant select, insert, update, delete on table public.essay_marks to authenticated;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
-- PUBLIC's EXECUTE on functions is a global default, so it cannot be revoked
-- per schema.
alter default privileges for role postgres
  revoke execute on functions from public;

commit;
