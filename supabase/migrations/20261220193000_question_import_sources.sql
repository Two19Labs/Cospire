-- The paper's extracted text, kept with its import so the V2 review can show
-- the original beside a question on any visit, not only the uploading session.
-- One row per import batch. Admin-only, like question_imports.
create table public.question_import_sources (
  batch_id uuid primary key,
  org_id bigint not null references public.orgs (id) on delete restrict,
  document_text text not null check (char_length(document_text) <= 500000),
  created_at timestamptz not null default now()
);

alter table public.question_import_sources enable row level security;
alter table public.question_import_sources force row level security;

create policy question_import_sources_select_admin
on public.question_import_sources
for select
to authenticated
using ((select private.is_admin_of_org(org_id)));

create policy question_import_sources_insert_admin
on public.question_import_sources
for insert
to authenticated
with check ((select private.is_admin_of_org(org_id)));

create policy question_import_sources_delete_admin
on public.question_import_sources
for delete
to authenticated
using ((select private.is_admin_of_org(org_id)));

revoke all on table public.question_import_sources from anon, authenticated;
grant select, insert, delete on table public.question_import_sources to authenticated;
