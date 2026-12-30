-- A message an admin writes for a mock, shown to a student after they submit it
-- (Client review, December 2026, N12). Its own table, not a column on `mocks`:
-- a student may read a mock's row before sitting it, and this must not be
-- readable until they have handed one in.
begin;

create table public.mock_messages (
  mock_id bigint primary key,
  org_id bigint not null,
  body text not null,
  updated_at timestamptz not null default now(),
  constraint mock_messages_body_valid check (btrim(body) <> '' and char_length(body) <= 4000),
  constraint mock_messages_mock_fk foreign key (mock_id, org_id)
    references public.mocks (id, org_id) on delete cascade
);

create index mock_messages_org_idx on public.mock_messages (org_id, mock_id);

create trigger mock_messages_set_updated_at
before update on public.mock_messages
for each row execute function private.set_updated_at();

alter table public.mock_messages enable row level security;
alter table public.mock_messages force row level security;

create policy mock_messages_select_admin on public.mock_messages for select to authenticated
using ((select private.is_admin_of_org(org_id)));
create policy mock_messages_insert_admin on public.mock_messages for insert to authenticated
with check ((select private.is_admin_of_org(org_id)));
create policy mock_messages_update_admin on public.mock_messages for update to authenticated
using ((select private.is_admin_of_org(org_id)))
with check ((select private.is_admin_of_org(org_id)));
create policy mock_messages_delete_admin on public.mock_messages for delete to authenticated
using ((select private.is_admin_of_org(org_id)));

create policy mock_messages_select_after_submit on public.mock_messages for select to authenticated
using (
  (select private.current_app_role()) = 'student'
  and exists (
    select 1 from public.attempts as a
    where a.mock_id = mock_messages.mock_id
      and a.student_id = (select auth.uid())
      and a.status = 'submitted'
  )
);

revoke all on table public.mock_messages from anon, authenticated;
grant select, insert, update, delete on table public.mock_messages to authenticated;

commit;
