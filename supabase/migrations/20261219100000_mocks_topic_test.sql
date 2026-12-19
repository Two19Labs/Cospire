-- A module's Test item is a topic test: a mocks row flagged here (owner, 2026-12-19).
-- It reuses the exam screen, scoring, import and retakes. It is never proctored and
-- is hidden from the Mock tests list and the course Full mocks pickers in app code.
-- "No timer" is a UI choice: duration_minutes stays NOT NULL and server-authoritative
-- (a topic test is created with the 1440-minute maximum and its countdown hidden).
-- RLS on mocks is unchanged: the existing policies cover the new column.
alter table public.mocks
  add column is_topic_test boolean not null default false;

alter table public.mocks
  add constraint mocks_topic_test_unproctored
  check (not is_topic_test or proctoring_enabled = false);

comment on column public.mocks.is_topic_test is
  'True for a module topic test: unproctored, untimed in the UI, hidden from mock lists.';
