-- Two-step login for admins (security audit, 2026-12-22).
--
-- The app sends every admin through /auth/two-step (`features/auth/guards.ts`).
-- This is the same rule where a direct API call cannot skip it: once an account
-- has a verified authenticator, a session that has not entered its code
-- (`aal1`) holds no staff rights. An account with none is unaffected, so this is
-- safe to apply before the screens that set one up are deployed.
begin;

create function private.two_step_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors as f
         where f.user_id = (select auth.uid())
           and f.status = 'verified'
      )
$$;

revoke execute on function private.two_step_ok() from public, anon;
grant execute on function private.two_step_ok() to authenticated;

-- Every function that decides by itself that the caller is staff. Each tests
-- `p.status = 'active'` against the caller's own profile, so the new condition
-- goes beside it. Edited in place rather than restated, so the bodies cannot
-- drift from their own migrations; one that no longer matches stops this.
do $do$
declare
  target regprocedure;
  definition text;
begin
  foreach target in array array[
    'private.is_admin_of_org(bigint)',
    'private.is_author_of_org(bigint)',
    'private.can_access_question_image(text)',
    'private.can_read_ars_object(text)',
    'private.can_write_document_object(text)',
    'public.content_delete_preview(text, bigint)',
    'public.delete_content(text, bigint, text)'
  ]::regprocedure[]
  loop
    definition := pg_get_functiondef(target);
    if position('p.status = ''active''' in definition) = 0 then
      raise exception 'two-step: % no longer tests p.status', target;
    end if;
    execute replace(definition, 'p.status = ''active''',
      'p.status = ''active'' and (select private.two_step_ok())');
  end loop;
end $do$;

commit;
