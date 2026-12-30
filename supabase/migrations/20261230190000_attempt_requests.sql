-- "Request another attempt" (the Client's review, 30 Dec 2026, N11). A student
-- who has used every attempt at a mock asks for one more; an admin approves or
-- declines. One approved request is one extra attempt, for that student, that
-- mock and that programme, counted the way attempts are. The limit is still
-- enforced where it always was, in `private.guard_attempt_write`.
begin;

create table public.attempt_requests (
  id bigint generated always as identity primary key,
  org_id bigint not null references public.orgs (id) on delete restrict,
  mock_id bigint not null,
  student_id uuid not null,
  -- The programme the attempts belong to, as on `attempts`; null outside any.
  course_id bigint,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,

  constraint attempt_requests_status_valid check (status in ('pending', 'approved', 'declined')),
  constraint attempt_requests_decided_stamped
    check ((status = 'pending') = (decided_at is null) and (status = 'pending') = (decided_by is null)),
  constraint attempt_requests_mock_fk foreign key (mock_id, org_id)
    references public.mocks (id, org_id) on delete cascade,
  constraint attempt_requests_student_fk foreign key (student_id, org_id)
    references public.profiles (id, org_id) on delete restrict,
  constraint attempt_requests_course_fk foreign key (course_id, org_id)
    references public.courses (id, org_id) on delete cascade,
  constraint attempt_requests_decided_by_fk foreign key (decided_by, org_id)
    references public.profiles (id, org_id) on delete restrict
);

-- One waiting request at a time; it also serves the counting below.
create unique index attempt_requests_one_pending
  on public.attempt_requests (mock_id, student_id, coalesce(course_id, 0))
  where status = 'pending';
create index attempt_requests_student_idx on public.attempt_requests (student_id, mock_id, course_id);
create index attempt_requests_org_pending_idx on public.attempt_requests (org_id, created_at desc)
  where status = 'pending';
create index attempt_requests_course_idx on public.attempt_requests (course_id) where course_id is not null;

create function private.approved_extra_attempts(p_mock_id bigint, p_student_id uuid, p_course_id bigint)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
    from public.attempt_requests
   where mock_id = p_mock_id
     and student_id = p_student_id
     and course_id is not distinct from p_course_id
     and status = 'approved'
$$;
revoke execute on function private.approved_extra_attempts(bigint, uuid, bigint) from public, anon, authenticated;

-- Whether the signed-in student has used every attempt they have at a mock.
-- Only somebody who sat it can have, so this also keeps strangers from asking.
create function private.my_attempts_are_used(p_mock_id bigint, p_course_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.mocks as m
     where m.id = p_mock_id
       and m.org_id = (select private.current_org_id())
       and (select count(*) from public.attempts as a
             where a.mock_id = m.id
               and a.student_id = (select auth.uid())
               and a.course_id is not distinct from p_course_id)
           >= m.max_attempts + private.approved_extra_attempts(m.id, (select auth.uid()), p_course_id)
  )
$$;
revoke execute on function private.my_attempts_are_used(bigint, bigint) from public, anon;
grant execute on function private.my_attempts_are_used(bigint, bigint) to authenticated;

alter table public.attempt_requests enable row level security;
alter table public.attempt_requests force row level security;

create policy attempt_requests_select_own on public.attempt_requests for select to authenticated
using (student_id = (select auth.uid()) and (select private.current_app_role()) = 'student');
create policy attempt_requests_select_admin on public.attempt_requests for select to authenticated
using ((select private.is_admin_of_org(org_id)));

create policy attempt_requests_insert_own on public.attempt_requests for insert to authenticated
with check (
  student_id = (select auth.uid())
  and (select private.current_app_role()) = 'student'
  and org_id = (select private.current_org_id())
  and status = 'pending'
  and private.my_attempts_are_used(mock_id, course_id)
);

-- Decided once, by the admin who is signed in.
create policy attempt_requests_decide_admin on public.attempt_requests for update to authenticated
using ((select private.is_admin_of_org(org_id)) and status = 'pending')
with check (
  (select private.is_admin_of_org(org_id))
  and status in ('approved', 'declined')
  and decided_by = (select auth.uid())
);

revoke all on table public.attempt_requests from anon, authenticated;
grant select on table public.attempt_requests to authenticated;
grant insert (org_id, mock_id, student_id, course_id) on table public.attempt_requests to authenticated;
grant update (status, decided_at, decided_by) on table public.attempt_requests to authenticated;

-- The guard as it was, with the approved extra attempts added to the limit.
create or replace function private.guard_attempt_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  mock_allows_mobile boolean;
  mock_max_attempts integer;
  taken integer;
begin
  if tg_op = 'INSERT' then
    select allow_mobile, max_attempts
      into mock_allows_mobile, mock_max_attempts
      from public.mocks
     where id = new.mock_id;

    -- A phone attempt on a mock that forbids phones is refused here, in the
    -- database, so no route can forget to check it (operating manual §1.5).
    if mock_allows_mobile is not true and new.proctored is false then
      raise exception 'this mock does not allow attempts from a phone' using errcode = '42501';
    end if;

    -- An attempt names a programme only if that programme's curriculum holds
    -- this mock and the student holds that programme. The caller sends the id
    -- from the programme page; it is checked here, never trusted as sent.
    if new.course_id is not null then
      if not exists (
        select 1 from public.curriculum_items as item
         where item.type = 'test'
           and item.ref_id = new.mock_id
           and private.course_has_item(new.course_id, item.id)
      ) then
        raise exception 'this mock is not in that programme' using errcode = '42501';
      end if;
      if not private.is_trusted_writer()
         and not private.student_reaches_programme(new.course_id) then
        raise exception 'this programme has not been granted to you' using errcode = '42501';
      end if;
    elsif not private.is_trusted_writer()
       and not exists (
         select 1 from public.content_access as grant_row
          where grant_row.student_id = new.student_id
            and grant_row.resource_type = 'mock'
            and grant_row.resource_id = new.mock_id
       ) then
      -- An attempt outside any programme needs a direct grant of the mock.
      -- Without this, a student who reaches the mock only through a programme
      -- could start it with no programme and get a second set of attempts,
      -- since max_attempts counts per programme (decision 2).
      raise exception 'start this test from its programme' using errcode = '42501';
    end if;

    -- `mocks.max_attempts` means nothing unless something counts. Counted here
    -- rather than in a route, because two tabs opened at once would each pass an
    -- application check and both insert. Counting alone does not stop that
    -- either -- two transactions each see the other's row as absent -- so the
    -- count is taken under a lock on this student and this mock.
    perform pg_advisory_xact_lock(
      hashtextextended('attempts:' || new.mock_id::text || ':' || new.student_id::text, 0)
    );

    -- Per programme (decision 2): the same mock in MU and Ashoka has its own
    -- attempts. Attempts outside any programme (a direct grant) count together,
    -- as before. The lock above stays per student and mock, which is coarser
    -- and so still safe.
    select count(*)
      into taken
      from public.attempts
     where mock_id = new.mock_id
       and student_id = new.student_id
       and course_id is not distinct from new.course_id;

    -- Every request an admin approved for this student is one more.
    mock_max_attempts := mock_max_attempts
      + private.approved_extra_attempts(new.mock_id, new.student_id, new.course_id);

    if mock_max_attempts is not null and taken >= mock_max_attempts then
      raise exception 'this mock allows % attempt(s), and you have taken %',
        mock_max_attempts, taken using errcode = '42501';
    end if;

    new.started_at := now();
    new.submitted_at := null;
    new.submitted_by := null;
    new.status := 'in_progress';
    new.score := null;
    return new;
  end if;

  -- The clock, the owner and the mock are fixed for the life of the attempt.
  if new.started_at is distinct from old.started_at
     or new.student_id is distinct from old.student_id
     or new.mock_id is distinct from old.mock_id
     or new.org_id is distinct from old.org_id
     -- The programme is fixed too, except the FK's own SET NULL when that
     -- programme is deleted: then the row is already gone.
     or (
       new.course_id is distinct from old.course_id
       and not (
         new.course_id is null
         and not exists (select 1 from public.courses where id = old.course_id)
       )
     )
     or new.proctored is distinct from old.proctored then
    raise exception 'an attempt cannot be re-clocked, reassigned or re-flagged'
      using errcode = '42501';
  end if;

  -- Submission happens once and is never undone.
  if old.status = 'submitted' and new.status <> 'submitted' then
    raise exception 'a submitted attempt cannot be reopened' using errcode = '42501';
  end if;

  new.created_at := old.created_at;

  if old.status = 'submitted' then
    -- When and how it ended are history.
    new.submitted_at := old.submitted_at;
    new.submitted_by := old.submitted_by;
  elsif new.status = 'submitted' then
    if private.is_trusted_writer() then
      -- The expiry sweep may say the timer ended it, and when the clock ran
      -- out, which is earlier than the sweep ran. Never before the start, never
      -- in the future.
      new.submitted_by := coalesce(new.submitted_by, 'student');
      new.submitted_at := least(greatest(coalesce(new.submitted_at, now()), old.started_at), now());
    else
      -- A student submits by hand, now. They cannot claim the timer did it.
      new.submitted_by := 'student';
      new.submitted_at := now();
    end if;
  else
    new.submitted_at := null;
    new.submitted_by := null;
  end if;

  -- The score is scoring's to write, never a student's.
  if not private.is_trusted_writer() then
    new.score := old.score;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function private.guard_attempt_write() from public, anon, authenticated;

commit;
