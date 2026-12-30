-- Folders an admin makes before anything is in them (Client review, December
-- 2026: "Create folder" could not be found anywhere). `documents.folder` stays
-- the truth about where a document is; this only remembers the names, so a new
-- folder does not vanish for being empty. No foreign key between the two: a
-- document may name a folder that has no row here, as every one does today.
begin;

create table public.document_folders (
  org_id bigint not null references public.orgs (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  primary key (org_id, name),
  -- The same shape as `documents_folder_normalized`, less the blank.
  constraint document_folders_name_valid check (
    name <> '' and name = btrim(name) and name !~ '[/\\]' and char_length(name) <= 80
  )
);

-- "Quant" and "quant" would be two folders nobody can tell apart.
create unique index document_folders_name_key on public.document_folders (org_id, lower(name));

alter table public.document_folders enable row level security;
alter table public.document_folders force row level security;

create policy document_folders_select_admin on public.document_folders for select to authenticated
using ((select private.is_admin_of_org(org_id)));
create policy document_folders_insert_admin on public.document_folders for insert to authenticated
with check ((select private.is_admin_of_org(org_id)));
create policy document_folders_update_admin on public.document_folders for update to authenticated
using ((select private.is_admin_of_org(org_id)))
with check ((select private.is_admin_of_org(org_id)));
create policy document_folders_delete_admin on public.document_folders for delete to authenticated
using ((select private.is_admin_of_org(org_id)));

revoke all on table public.document_folders from anon, authenticated;
grant select, insert, update, delete on table public.document_folders to authenticated;

commit;
