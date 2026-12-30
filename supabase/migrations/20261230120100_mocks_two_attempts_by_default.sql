-- Two attempts unless the admin says otherwise (owner and Client, 2026-12-30).
-- New mocks only: every existing mock keeps the number it has.
alter table public.mocks alter column max_attempts set default 2;
