-- Save one mock per V2 import batch through the existing mock transaction.
alter table public.mocks add column import_batch_id uuid;

create unique index mocks_import_batch_unique
  on public.mocks (org_id, import_batch_id)
  where import_batch_id is not null;

create function public.save_imported_mock(
  p_batch_id uuid,
  p_title text,
  p_instructions text,
  p_duration_minutes integer,
  p_negative_marking numeric,
  p_negative_marking_types text[],
  p_max_attempts integer,
  p_allow_mobile boolean,
  p_proctoring_enabled boolean,
  p_sections jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  caller_org bigint;
  saved_id bigint;
begin
  select org_id into caller_org
  from public.profiles
  where id = (select auth.uid()) and role = 'admin' and status = 'active';

  if caller_org is null then
    raise exception 'only an active admin may save a mock' using errcode = '42501';
  end if;

  -- The first staged row is the same lock target for each save of this batch.
  perform 1 from public.question_imports
  where org_id = caller_org and batch_id = p_batch_id
  order by position
  limit 1
  for update;

  if not found then
    raise exception 'import not found' using errcode = 'P0002';
  end if;

  select id into saved_id
  from public.mocks
  where org_id = caller_org and import_batch_id = p_batch_id;

  if found then
    return saved_id;
  end if;

  if exists (
    select 1 from public.question_imports
    where org_id = caller_org and batch_id = p_batch_id and status = 'pending_review'
  ) then
    raise exception 'finish reviewing the import before saving' using errcode = '23514';
  end if;

  saved_id := public.save_mock(
    null, p_title, p_instructions, p_duration_minutes, p_negative_marking,
    p_negative_marking_types, p_max_attempts, p_allow_mobile, p_proctoring_enabled, p_sections
  );

  update public.mocks set import_batch_id = p_batch_id
  where id = saved_id and org_id = caller_org;

  if not found then
    raise exception 'could not associate the mock with its import';
  end if;

  return saved_id;
end;
$$;

revoke execute on function public.save_imported_mock(uuid, text, text, integer, numeric, text[], integer, boolean, boolean, jsonb)
  from public, anon;
grant execute on function public.save_imported_mock(uuid, text, text, integer, numeric, text[], integer, boolean, boolean, jsonb)
  to authenticated;
