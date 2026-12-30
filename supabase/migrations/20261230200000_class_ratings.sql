-- "How was this class?" (the Client's review, 28 and 30 Dec 2026): a student
-- gives a recording 1 to 5 stars and, if they like, a comment. Only admins and
-- the student's own mentors read it. One rating per student and class, in the
-- programme they watched it in, and they may change it.
begin;

create table public.class_ratings (
  student_id uuid not null,
  course_id bigint not null,
  item_id bigint not null references public.curriculum_items (id) on delete cascade,
  org_id bigint not null,
  stars smallint not null,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, course_id, item_id),
  constraint class_ratings_stars_valid check (stars between 1 and 5),
  constraint class_ratings_comment_valid check (comment is null or (btrim(comment) <> '' and char_length(comment) <= 1000)),
  constraint class_ratings_student_fk foreign key (student_id, org_id)
    references public.profiles (id, org_id) on delete restrict,
  constraint class_ratings_course_fk foreign key (course_id, org_id)
    references public.courses (id, org_id) on delete cascade
);

create index class_ratings_org_idx on public.class_ratings (org_id, updated_at desc);
create index class_ratings_item_idx on public.class_ratings (item_id);
create index class_ratings_course_idx on public.class_ratings (course_id);

create trigger class_ratings_set_updated_at
before update on public.class_ratings
for each row execute function private.set_updated_at();

-- A recording in a programme the signed-in student holds.
create function private.student_may_rate(p_item_id bigint, p_course_id bigint, p_org_id bigint)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.student_may_record_progress(p_item_id, p_course_id, p_org_id)
     and exists (select 1 from public.curriculum_items where id = p_item_id and type = 'video')
$$;
revoke execute on function private.student_may_rate(bigint, bigint, bigint) from public, anon;
grant execute on function private.student_may_rate(bigint, bigint, bigint) to authenticated;

alter table public.class_ratings enable row level security;
alter table public.class_ratings force row level security;

create policy class_ratings_select_own on public.class_ratings for select to authenticated
using (student_id = (select auth.uid()) and (select private.current_app_role()) = 'student');
create policy class_ratings_select_admin on public.class_ratings for select to authenticated
using ((select private.is_admin_of_org(org_id)));
create policy class_ratings_select_mentor on public.class_ratings for select to authenticated
using ((select private.is_assigned_mentor(student_id)));

create policy class_ratings_insert_own on public.class_ratings for insert to authenticated
with check (student_id = (select auth.uid()) and (select private.student_may_rate(item_id, course_id, org_id)));
create policy class_ratings_update_own on public.class_ratings for update to authenticated
using (student_id = (select auth.uid()))
with check (student_id = (select auth.uid()) and (select private.student_may_rate(item_id, course_id, org_id)));

revoke all on table public.class_ratings from anon, authenticated;
grant select on table public.class_ratings to authenticated;
-- Every column of the key is in the update list because an upsert writes them.
grant insert (student_id, course_id, item_id, org_id, stars, comment) on table public.class_ratings to authenticated;
grant update (student_id, course_id, item_id, org_id, stars, comment) on table public.class_ratings to authenticated;

-- The ratings a reader may see, newest first, with the names beside them. A
-- function because a mentor cannot read the courses and recordings themselves.
-- The rule is the two select policies above, for admins and mentors.
create function public.list_class_ratings(p_limit integer default 25, p_offset integer default 0)
returns table (
  student_name text, student_email text, class_title text, course_title text,
  stars smallint, comment text, rated_at timestamptz, total bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select student.name, student.email, coalesce(nullif(btrim(item.title), ''), video.title, 'Class'), course.title,
         rating.stars, rating.comment, rating.updated_at, count(*) over ()
    from public.class_ratings as rating
    join public.profiles as student on student.id = rating.student_id
    join public.courses as course on course.id = rating.course_id
    join public.curriculum_items as item on item.id = rating.item_id
    left join public.videos as video on video.id = item.ref_id and item.type = 'video'
   where rating.org_id = (select private.current_org_id())
     and ((select private.is_admin_of_org((select private.current_org_id())))
          or private.is_assigned_mentor(rating.student_id))
   order by rating.updated_at desc, rating.student_id, rating.item_id
   limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;
revoke execute on function public.list_class_ratings(integer, integer) from public, anon;
grant execute on function public.list_class_ratings(integer, integer) to authenticated;

commit;
