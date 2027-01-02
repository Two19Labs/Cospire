# Completed work

The log of finished work and the detailed write-ups behind it. Moved out of `CONTEXT.md` on 2026-09-22; the text is unchanged.

## Completed

| Date | Work | Result / verification |
|---|---|---|
| 2026-12-30 | **Practice** (`feat/practice`, Client review Dec 2026, chunk 4B) | A module's topic test is what students see as Practice, so the separate design in PR #134 is not needed. It never times out (`mocks.duration_minutes` is set to ten years by `private.set_practice_clock`, and `close_expired_attempts` skips it), opens at the first unanswered question, shows answers only after submitting (owner), and is tried again from its result, each attempt scored. Practice progress (`/admin/modules/practice`, `/mentor/students/practice`, `list_practice_progress`) lists who has not started, is working or has submitted. No PDF downloads (owner). A lesson is still ticked by "Complete and Continue", not by submitting |
| 2026-12-30 | **New sections in an import, one spelling each** (`feat/import-sections`, Client review Dec 2026) | "New section…" is offered wherever Check asks for a section, and the section is created on approval only if a kept question uses it. `normaliseSectionName` turns a paper's spelling ("Section 2: DATA INTERPRETATION") into the bank's ("Data Interpretation"); the bank's own create and rename use it too. Maths and Quantitative Aptitude stay separate. Fixed: a question whose section was not created yet could not be saved in the edit form. A course's Full mocks page drops the words its mocks share ("Mock 1"); admin keeps full names |
| 2026-12-30 | **Class files and practice beside a recording** (`feat/topic-page`, Client review Dec 2026, chunk 4A) | Under a module's recording in the student subject study screen: "Files for this class" (the module's documents and readings) and "Practice" (its published tests), each list shown only when non-empty; rows show the type icon and title, say "Done" when complete, and open the item in the same player. A module's document, reading or test has one quiet "Watch the class" link to the nearest recording before it, else the first. Subject-level items (no module) keep today's page. Draft tests never arrive: the database hides them; no extra query. Phone rows are at least 44px high and lists full width; the video size rule is unchanged. No migration. | Typecheck, lint and unit tests pass (new test for the pure rule in `subject-class.test.ts`). Checked in a browser at 1366x768 and 390x844 on a live course with a real recording; the Practice list was seen with a stand-in, because no module holds both a recording and a test yet. Keyboard flow not checked. The player lives in `subjects/[subjectId]`, not `items/[itemId]` (which still redirects), so no route or `loading.tsx` changed. |
| 2026-12-30 | **One list of sections and topics** (`feat/section-topic-list`, Client review Dec 2026, chunk 1C) | Sections open to their topics with counts from `question_topic_counts()`; rename, merge topics and merge sections, each merge confirmed with numbers. Check says which topics and sections are new and offers the closest (`topic-names.ts`); the copy-prompt lists the bank's names. A choice on Check is kept when a question comes back from the bank's copy. A merge without its confirmation is refused by the server. Migration `20261230170000` (applied to hosted) adds `listed` to the counts, so a topic says how many its link will not show. | Typecheck, lint, unit tests, and a browser at laptop and phone size against live data, read only: sections opened, a merge confirmed up to the last button, a new topic on a waiting paper given an existing name. Nothing merged or renamed on live data: the owner approves that list. |
| 2026-12-30 | **A course's schedule** (`feat/course-schedule`, Client review Dec 2026, chunk 4E, second half) | Optional guidance, one per course: a table pasted from a spreadsheet, a file (PDF or picture, 10 MB), or both. Table `course_schedules`, private bucket `course-schedules`. Edited by an admin on the course's Settings tab, or by a mentor with a student on that course at `/mentor/students/schedules`; the course's students read it on the course page. The file opens through `/schedules/<course>`, a ten-minute link made when pressed. It locks and orders nothing. Deleting a course leaves its file behind, unreadable |
| 2026-12-30 | **A mock opens on a date** (`feat/mock-opening-date`, Client review Dec 2026, chunk 4E, first half) | `mocks.opens_at` (null = open now), set on the mock page in India time and changeable after students have sat it. Before then students see "Opens 5 Jan, 10:00 am" in place of Start or Retake, and can read the instructions. `private.guard_attempt_write` is what refuses the attempt; one already under way is not touched. `src/features/test-engine/opening.ts` holds the parsing and wording |
| 2026-12-30 | **A shorter left bar for students** (`feat/left-bar`, Client review Dec 2026, chunk 4G) | Mock tests, Analytics and Documents are out of the student's bar. Their pages and addresses are unchanged and open from Home's Practice and Resources cards, which is also where a document outside any course is found. Mock pages light My courses; Analytics and Documents light Home. A mock opened from a course now goes back to that course (`mockBack`) rather than to Mock tests |
| 2026-12-30 | **Essay extras** (`feat/essay-extras`, Client review Dec 2026, chunk 4F) | `questions.word_limit` (essays only, 1 to 5000, optional), set in the question editor through `save_question(p_word_limit)`. The student sees "N of LIMIT words" and by how much they are over; nothing is blocked; the marker sees the same. Two essays in one section now read "Choose one topic", with a button for each. `essay-choice.ts` leaves the essay that does not count out of every total: a perfect paper used to show as 25 out of 45. Awarding a mark now scores the attempt there and then (it waited for the student to open it), and the student sees "Marked · 14 of 20". Older fault fixed on the way: a result page that had just scored an attempt showed "—" until it was reloaded (`getAttemptView`'s second read was answered from Next's per-render request memory). Not done: the importer does not read a word limit, so it is typed in the editor; when the two essays carry different marks, a mock's overall total uses the first |
| 2026-12-30 | **How was this class?** (`feat/class-rating`, Client review Dec 2026, chunk 4D) | Under a recording, once 90% is watched or the class is done, a student may give one to five stars and a comment, and change them later; never required. Not tied to Complete and Continue, which leaves the page. Admins read every rating at Videos > Class ratings; a mentor reads their own students' at My students > Class ratings; no averages, nothing shown to students but their own. Sending does not refresh the page, which would restart the video. New feature folder `class-ratings`. Migration `20261230200000_class_ratings.sql` (applied): table `class_ratings` with its policies and `list_class_ratings`. | Typecheck, lint, unit tests, database check 17/17 (`scripts/verify/class-ratings.sql`), and a browser with the test accounts: rated, read as admin, removed. The mentor's page was not opened: there is no mentor test login; the database check covers what a mentor may read. |
| 2026-12-30 | **Request another attempt** (`feat/extra-attempts`, Client review Dec 2026, chunk 4H) | A student who has used every attempt at a mock sees Request another attempt where Retake was (mock list, course page, instructions, result, topic test). The admin gets it in the Inbox with Allow one more and Decline. One approved request is one extra attempt, for that student, mock and programme; a declined student is told and may ask again; one request waits at a time. The limit is still enforced in `guard_attempt_write`, which now adds approved requests. The student is not notified: the page says it next time they open it. Migration `20261230190000_attempt_requests.sql` (applied): table `attempt_requests` with read, insert and update policies. | Typecheck, lint, unit tests, database check 21/21 (`scripts/verify/attempt-requests.sql`), and the whole loop in a browser with the test accounts (ask, decline, ask again, allow, Retake back), laptop and phone; the two test requests were removed. |
| 2026-12-30 | **Questions nobody gets right** (`feat/nobody-right`, Client review Dec 2026, chunk 4I) | The admin Inbox lists a question that more than five students answered and none got right: the question's text, how many answered, and a button to the question. Students are counted, not attempts; blanks, essays, unfinished attempts and archived questions do not count. It sits with the account flags, after what needs the admin, and leaves the list by itself once the answer is corrected (marks are recomputed) or somebody gets it right. No dismissal. Migration `20261230180000_questions_nobody_right.sql` (one admin-only read function, applied). | Typecheck, lint, unit tests, database check 7/7 (`scripts/verify/questions-nobody-right.sql`), and the browser at laptop and phone size with two real questions shown as if flagged. No live question qualifies yet. |
| 2026-12-30 | **Inbox and stale imports** (`feat/admin-inbox`, chunk 3D) | A waiting import has Carry on and Close import, with one confirmation that says how many questions are dropped; browser-saved work clears only after the server accepts. When the same paper was approved from another upload, it says all its questions are already in the bank. The Inbox figure counts questions the way the bank list does (`countQuestions`): it also counted archived questions and sub-questions of sets, 287 against 225. The admin greeting is removed. Account flags sort after rows that need the admin, and an empty Inbox is one quiet line. No migration. | Typecheck, lint, unit tests, a production build, and a browser at laptop and phone size. Closing an import was exercised once on the live data, by accident during the check: MU Mock 1's leftover copy (49 rows, all already in the bank) was closed. The empty Inbox was not seen. |
| 2026-12-30 | **Courses and modules, admin side** (`feat/course-page`, chunk 3C) | A module opens on the course page with add, drag reorder, rename, edit reading and remove, and says when other courses share it. "..." menus close on an outside click and Escape. Admin counts each item once per course, full mocks included and draft tests left out, as the student does. Attaching a module already in the course asks first. A course can upload its own logo or go back to the automatic one. Course, subject and module names are renamed where they are. The kind of a logo file is read from its first bytes. A new order arriving from the server no longer undoes a move still being made. Course and module rows and the back link are fully prefetched; reorders now revalidate. No migration. | Typecheck, lint, unit tests, and a browser at laptop and phone size against live data: modules opened, rename opened and cancelled (focus returns to the menu), a module dragged over an open one and an item inside it, both put back; a disguised file refused as a logo, a real one uploaded on a test course and removed again. Student Home and My Courses draw the logo too. Not tried: saving a rename or a new order. |
| 2026-12-30 | **The paper import in three steps** (`feat/import-three-steps`, Client review Dec 2026, chunk 1B) | One importer for bank, mock and topic test: Add paper, Check, Publish. `ADMIN_MOCKS_V2`, the old seven-step path and the Fix flagged step are gone; `?panel=import-paper-v2` opens the normal one, and every mock import now saves once per batch (`save_imported_mock`). Check is the fix screen's columns with every question; what the paper did not state is filled in (1 mark, new section) and shown on Check and Publish to change; a question with no section is asked about, never guessed. One button links all exact matches (same words, options, answer and pictures; only quotes, dashes and a closing full stop in an option may differ) with Undo. A possible duplicate is a yes or no with the differences marked. Every "to look at" number is `toLookAt`. A linked set is saved whole, and an edited question stops being an exact match. Independent review, 7 findings fixed. `tsc`, `eslint src`, 1,161 tests; walked in a browser at laptop and phone size on a real waiting paper: 9 clicks from Check to the last button. Not pressed: the final button (it would change live data). |
| 2026-12-30 | **Student Home, course page and Help words** (`feat/student-home`, Client review Dec 2026, chunk 2D) | Home drops the date and adds one next-step card above My Courses: a mock under way first ("Resume …"), else the first unfinished item of the course worked on last ("Continue: …" with the course under it and Resume opening that exact item), else "Start …" for the first course, and nothing when all is done (`next-up.ts`, pure and tested; `home-next.ts` reads the student's own `item_progress` and open `attempts`). The course page's subject cards are full-width blocks, two side by side on a laptop: name, progress bar with "3 of 5 done", Start/Continue/Review, first 6 modules with done ticks and item counts, then "and N more"; Full mocks is the last block with done count and hidden when empty. "Report a mistake" stays bottom right on a laptop with scroll room, and on a phone sits in page flow at the end so it covers nothing. Student Help page rewritten in plain, warm words (no ticket/raised/item/round, no reply time or phone); the form, action and stored kind are unchanged. No migration. Loading skeletons reshaped for Home, course and Help. | Typecheck, lint and tests pass (new tests for `chooseNext` and the course block rules). Not checked in a browser: visual layout at 1366x768 and 390x844, keyboard flow, and real database reads for the next card. |
| 2026-12-30 | **Videos library** (`feat/videos-library`, Client review Dec 2026, chunk 2C) | Every video shows its ID (`V0036`); search by title or ID and chips for All, Ready, Processing and Not used, server side and paged; "Used in" links each course, ARS process and module from one set of queries per page. Videos still processing ask VdoCipher again every 20 s while the page is open and visible. **There is no Failed state**: VdoCipher documents only Pre-Upload, Queued and ready, so a video not ready three hours after it was added is called slow, says to upload it again with a delete link, and is then asked about only by the Refresh status button. No migration. | Typecheck, lint, unit tests; admin list at laptop and phone size, with the processing and slow rows drawn from sample statuses. |
| 2026-12-30 | **Merging sections and topics, functions only** (`feat/tag-merge`, for chunk 1C) | `question_topic_counts()`, `merge_question_sections(from, into)` and `merge_question_topics(section, from[], into)`: admin only, run as the caller, no question ever deleted, papers keep the section names they were built with. Migration `20261230160000` applied to hosted; `scripts/verify/question-tags.sql` 19 of 19 before and after. Live names are not merged yet: the owner approves that list first. No screen yet. |
| 2026-12-30 | **A course's own logo, table and bucket only** (`feat/course-logo`, for chunk 3C) | `courses.logo_path` (empty: matched from the name, as today) and the public bucket `course-logos`: PNG, JPEG or WebP up to 512 KB, written by an active admin under `org/<org_id>/` only. Migration `20261230150000` applied to hosted; `scripts/verify/course-logos.sql` 11 of 11 before and after. No screen yet. |
| 2026-12-30 | **Set-up check before a proctored mock** (`feat/exam-setup-check`, chunk 2G) | Start test on a proctored mock opens `/student/mocks/<id>/check` by full page load: camera picture, ticks for camera, microphone (level bar) and full screen, then Start. Nothing is recorded or sent; no device ever blocks starting; tracks stop on Start, Back, leaving and unmount. `Permissions-Policy` allows camera and microphone on that path only (the document keeps it through the sitting). Phones, unproctored mocks and resuming skip it. No migration, no dependency. Typecheck, lint and tests pass. In a browser at laptop and phone size with Chrome's stand-in camera and with none: picture and ticks shown, both devices off after Start and Back, full screen asked for on the click, the start form carries the mock and course, "Continue without camera" when blocked. Not checked: a real camera, Safari, Firefox. |
| 2026-12-30 | **PDF viewer and Documents** (`feat/documents-viewer`, Client review): the viewer loads the file in 64 KB parts through our own `PDFDataRangeTransport` reader (storage hides `Content-Range`), renews an expired link once through a server action that asks the database first, draws only pages near the view at screen sharpness, keeps the watermark on every drawn page, and has a page count and zoom. Documents gains New folder, a folder list on upload, rename and move; the document page shows preview beside access, counting access through a programme. An empty folder can be deleted, and a folder keeps its name when its last document is moved out. No schema change. | Typecheck, lint and tests pass. In a browser at laptop and phone size with the real 10 MB, 44-page file: first page about 1 s after the first request with 6 parts read, 2 to 5 pages held at a time, sharp after zoom and resize, a refused part renewed the link once and page 42 drew. New, refused, renamed, moved-into and deleted folder tried on a throwaway name. Not checked: a real phone, full screen (the test browser refuses it), memory on a 150-page file. |
| 2026-12-30 | **An import keeps your work** (`feat/import-progress`, Client review Dec 2026, chunk 1A part 2) | The admin's work on a staged paper is saved in this browser by user and batch (`paper-draft.ts`): edits, decisions, marks, order, sections, settings, step and question. The server still wins on approved, rejected and removed questions; signed picture links are never stored; kept 30 days; cleared on approve or discard; "Start again" asks first; "Leave this page?" only when saving failed. Text typed in an open form and not yet saved is not kept. `ImportFlow` takes `initialStep`, `onProgress` and `status`. Fix flagged, the step footer and the question strip also fit a phone now (the original paper was drawn over the question). Typecheck, lint and tests pass. Checked in a browser at laptop and phone size on a real staged paper: marks, links, a question left out, a set moved to another section, the step and the question all came back after a reload, and Start again cleared them. Nothing was approved. Not checked there: pictures placed by hand. |
| 2026-12-30 | **The admin's mock page** (`feat/mock-page`, chunk 3B) | The Settings and Section timing panels are one form on the mock page with one Save, including the message shown after a first attempt (old `?panel=` links land on it). Settings fixed by an attempt are greyed and say why. New mocks allow 2 attempts; topic tests stay at 100 (practice) and existing mocks keep theirs. Preview is the student's exam screen with saving and submitting off (checked: it sends nothing). A refused save keeps what was typed (React resets a form after its action; `keepTyped` stops it). The mock list counts through `mock_list_counts` (migration `20261230140000`, live): 3.2 s became about 0.4 s. Checked in a browser at laptop and phone size, saving on a throwaway mock. |
| 2026-12-30 | **After the mock** (`feat/after-mock`, chunk 2F) | Mock rows and the result page say Start, Resume, View analysis with Retake, or "No attempts left" (`attempt-state.ts`); a picker for earlier attempts; the result page has two tabs, Analysis (score, section, topic, difficulty from `features/analytics`) and Solutions; the admin's `mock_messages` text shows under the score on the first submitted attempt only; the score chart labels points by date. No migration. Typecheck, lint and tests (1141 passed, 1 skipped) pass. Checked in a browser at laptop and phone size with real papers and one full sitting. Not run: the `scripts/verify/analytics.mjs` line updated for the new result page. |
| 2026-12-30 | **Empty document folders, table only** (`feat/document-folders`, for chunk 2B) | `document_folders` remembers a folder's name before anything is in it; `documents.folder` stays the truth about where a document is. Admin only, one name per organisation whatever the capitals. Live; the New folder button comes with 2B. |
| 2026-12-30 | **A message per mock, table only** (`feat/mock-message`, for chunks 3B and 2F) | `mock_messages`, one optional message per mock, readable by a student only once they have submitted that mock (its own table, because `mocks` is readable before). New mocks default to 2 attempts in the database; existing ones keep theirs. Migrations `20261230120000` and `20261230120100` applied to hosted. No screens yet. |
| 2026-12-30 | **The mock exam and its solutions** (`feat/mock-exam`) | Tables, fractions and line breaks in question text (`rich-text.ts`, display only); passage beside the question on the Solutions tab; graphs capped by screen height; Submit and Leave section are one button that takes the first click (the old one was a disabled "Saving…" that swallowed it) and do not submit while the last answer is unsent; the proctoring popup opens at once and gives the count from `proctor_events`; long all-capitals section names shown in title case; the Sections icon aligned. No migration, no dependency. Typecheck, lint and the full test run (1124 passed, 1 skipped) pass. Answers sit beside a question's own graph on a laptop, in the exam and in the solutions. Seen in a browser at 1366x768 and 390x844: figures, tables, fractions, the proctoring popup, Submit on a slow, dropped and refused connection. **Not checked: a real sitting submitted end to end, or Safari** |
| 2026-12-30 | **Student lesson page** (`feat/lesson-page`, Client review Dec 2026, chunk 2A) | The outline can be hidden (kept per browser in localStorage) and the video grows into the space; one arrow per module; smaller outline text; a clicked lesson is marked at once (19 ms measured) and the old one dims until the new one arrives; on a phone the lesson comes first and the outline is a closed list under it. The client pieces in `study-layout.tsx` only flip data attributes, so a playing video is never remounted. No migration. Not checked: a video actually playing in the bigger frame (the test browser has no DRM). |
| 2026-12-18 | **Saves update in place** (`fix/save-flicker`, #145, walkthrough 6 + 4j) | Same-screen question-bank actions (mock status, existing-mock save, import approve/link/approve-all/reject, section created) revalidate and return `ActionState` with `ActionToast`; screen-changing ones (new mock, build mock, discard) still redirect. Mock editor Save lost its full-page scrim. Verified typecheck, 806 tests, eslint; Gemini review caught a discard 404 (fixed). Not verified: timed browser save. |
| 2026-12-18 | **Import quick fixes** (`fix/import-quick`, #144: 3a, 3b, 3d, 3e, 4b, 4g, 5a) | Start again remounts the screen; PDF page/picture progress; "N figures, M placed"; provider/billing copy removed; warnings use the paper's per-section numbering; section aliases normalised; section counts include DI sub-questions. Verified typecheck, 840 tests, eslint. |
| 2026-12-30 | **Import: Fix flagged screen and reordering** (`fix/import-fix-screen`, Client review Dec 2026, chunk 1A) | The step's footer runs under all columns, and the question and the original scroll separately; numbers follow the current order with "Q2 in the paper" beside a moved one; a move stays inside its section, by button or by dragging a square; changing section puts a question at that section's end; the counts say how many need the admin. Topic tests now keep the admin's order on approve (it was used only for V2 mocks and silently dropped otherwise). The check against the paper uses the section a question had in the paper, so moving one no longer flags its new neighbours. Seen in a browser as admin with two real papers at 1280x720 and 1366x768 (nothing approved). No migration. Saving an import's progress is the next part. |
| 2026-12-18 | **Pictures inside solutions** (`fix/solution-figures`, #143, walkthrough 4h) | `question_keys.solution_images` (never `questions.images`, seen mid-attempt); migration `20261218120000` applied to hosted; shown on review, editor, result. MU Mock 1 answer parses to 12 solutions with figures, 0 markers left. Not verified: browser upload/display. |
| 2026-12-13 | **Prototype v9 implemented across all three roles** (`feat/design`, Client-approved design of 2026-12-13; font stays Inter until the Client picks one) | v9 tokens, navy rail and menus, shared primitives and auth screens (Phase 0); every student, admin and mentor screen restyled; admin and mentor **Inbox** built from data already stored; new mentor pages My students, a student, Readiness reports. Planned and reviewed by Opus, built by Sonnet 5.5 agents in four worktrees. No migrations. 739 tests, typecheck, lint, build; 53 signed-in screens plus the new mentor pages and an in-progress exam captured in headless Chrome at 1440px and 390px on a production build against the hosted database (throwaway fixture, counts back to baseline): no console errors, failed requests or phone overflow; a mock sat over HTTP through the new screens. Four visual defects found in the screenshots, fixed and re-captured. See *Prototype v9, 2026-12-13* |
| 2026-11-23 | **One review queue for help tickets and reported mistakes** (`feat/review-queue`, D65, slice 2 of the Client's 2026-11-23 review) | `support_reports` (kind `ticket` or `mistake`, status `open` or `resolved`), the student Help page's ticket form, a "Report a mistake" button fixed bottom right on every student screen, and the admin inbox at `/admin/support` (Help & reports: option cards, a tab per kind, status filter, pages of 25, resolve and reopen). Migration `20261123100000` **applied 2026-11-23** before merge (35/35 unspliced after). `scripts/verify/review-queue.sql` **35/35** spliced and rolled back. Not exercised in a browser. See *One review queue, 2026-11-23* |
| 2027-01-02 | **Even blocks** (`fix/even-blocks`, owner) | `.titled` puts the heading's `<svg>` in a tinted square; `SummaryCard` takes an `icon` and draws Edit/View as an outlined button on the right; `PageIcon` (app-nav) gives the rail's pages their rail icon; `--card-edge` outlines `.card` and `.panel`; `--table-head` is tinted and a table that opens a card starts at its edge. Mock settings go 1, 2 or 3 columns by container width with equal heights; a locked group shows a lock instead of repeating the reason. `ScrollPanel` height is now a maximum (still fixed with an index or 100%). Mentor screens share these parts but were not looked at signed in. |
| 2026-12-30 | **Shared look and left bar** (`feat/shared-look`, Client review Dec 2026, chunk 3A) | One soft hover tint everywhere, no movement; a table row with a main link opens from anywhere in the row (CSS overlay from the first-cell link or `.row-link`; off in Safari, which ignored `position: relative` on rows); the left bar collapses to icons, remembered in the `cospire-rail` cookie and collapsed by default on the lesson screen only; Help is in the phone menu. Router `staleTimes` was considered and left off: it is global, and a cached attempt could show old answers or an old clock. No migration. |
| 2026-11-18 | **Shared modules, slice 3: the admin module library** (`feat/modules-3`, D61) | `/admin/modules` (paginated, programme counts, create), module page (rename, ordered items, used-in list, duplicate), delete for modules in the D54 flow with an "attached to N programmes" warning. Migration `20261118110000` **written, not applied**. `scripts/verify/modules-3.sql` **16/16** spliced and rolled back. See *Shared modules, slice 3, 2026-11-18* |
| 2026-11-18 | **Shared modules, Phase 2: the backend contract step** (`feat/modules-2`, D61) | Progress actions send `course_id` and upsert on `(student_id, course_id, item_id)`; a test started from a programme page carries `course_id`; progress and results read per programme. Contract migration `20261118100500`, delete-preview fix `20261118100600` and `20261118100700` (a null-programme attempt needs a direct mock grant, from review), **written, not applied: the coordinator applies them immediately before merging**. `scripts/verify/modules-2.sql` **16/16** spliced and rolled back. See *Shared modules, Phase 2 (contract step), 2026-11-18* |
| 2026-11-18 | **Shared modules, Phase 1: the migrations** (`feat/modules`, #124, D61) | Five migrations applied to the hosted database on 2026-11-18 with `supabase db push`, after an independent Opus review approved #124. `scripts/verify/modules.sql` **69/69**, rolled back. Phase 2 (app code, contract step, types, screens) is next. See *Shared modules, Phase 1 (migrations), 2026-11-18* |
| 2026-10-20 | **Admin sections open on option cards** (`feat/section-landings`, owner) | Videos, Documents, Programmes, ARS, Report templates, Users, Question bank and Mock tests open on cards for their jobs (e.g. View videos / Upload a video / Add from VdoCipher); each view, including the existing separate pages (new user, new question, import, sections, new mock, import a paper, build from IDs, import a template), carries them as tabs. `?view=` picks the view; any other parameter (a save's notice, a search, a page) shows the list, so redirects and searches land where they did. Back links and post-save redirects point at the list; the sidebar and home open the cards. A mentor's question bank is unchanged. The stale "Video curriculums: not built yet" panel on Programmes is gone. ARS has two cards: there is no import of a new process (its importer works inside one). Verify scripts that read a landing for a form or list now ask for the view. 654 tests (4 new for `pickView`), typecheck, lint, build; `coverage/sl/probe.mjs` 31/31 on a local production build against the hosted database. Loading skeletons were not reshaped for the cards |
| 2026-10-20 | **Delete confirmation spacing** (`fix/delete-confirm-spacing`) | The final delete step's form takes `stack-form`, so "Keep it" and "Delete this…" sit apart from the name input instead of against it. Markup only; typecheck, lint, tests, build |
| 2026-10-20 | **A close DI set is the admin's call** (`feat/di-set-duplicates`, owner-approved) | Paper A was imported twice; the second import's set (Q791, in the owner's mock) had lost its "Directions for Q9 to Q11:" line, so its passage did not equal Q772's and `judgePaper` made it a new set with only a note. Now a set whose passage resembles a bank set (trigram match) with as many sub-questions, each matching its counterpart in order, is `possible`: the review screen offers "Same set — link to Q…" (links each sub-question to the bank set's in id order, then the passage; a retry skips ones already linked) or "Approve as a different set". "Corrected version" is not offered for a set, and the action refuses it: correcting only the passage would leave the sub-questions to be added to the existing set. A flagged set and its sub-questions are not counted clean or bulk-approved. Any other resemblance stays new with the note. `find-duplicates` now also reads sets a passage only resembles. The import prompt tells the model to leave a "Directions for questions N to M:" line out of `passage`. No migration, no policy change. Q772 and its three sub-questions were archived the same day through an admin session; **the throwaway admin used for that (`archive-772-…@example.com`) could not be deleted**, because the archive stamped it as `questions.updated_by` on 772-775 (FK `questions_updated_by_fk`), and resetting the stamp or disabling the account was refused by the agent's permission guard. The owner decides: disable it, or restore the stamp and delete it |
| 2026-10-20 | **Mock screens decluttered** (`feat/mock-editor-ui`, owner's follow-up to the mock notes) | The mock editor's settings grouped as the import build step is (The mock, Scoring, Delivery), every field name unchanged; the import's run-the-prompt-yourself area cut to one copy button and one line, with Start again beside each step's heading; a fieldset legend now has the field's gap above its options (it sat on them), and `.form-section` groups get more room. Proctoring is ticked by default for a new mock in the editor, the build step and the ID-list document (a document that says `Proctoring: no` still turns it off); the `mocks.proctoring_enabled` column default stays false, since every mock is created through `save_mock` with the value explicit. Lint, 648 tests, build; the editor, the build step and the paste step captured on a local production build against the hosted database and judged by eye; counts back to baseline |
| 2026-10-19 | **The owner's mock notes 1-10** (`feat/mock-notes`) | Sections follow the paper: a mock keeps the document's sections under either timing, and the parser reads each section's stated minutes into the build step. Import: copy buttons only, button-style restart, aligned fields, header back buttons, no question-ID panel, the build step at the top once the review is finished. Exam: the last question finishes (section or test), free-mode section tabs, a popup on leaving a proctored test. A student's mock page shows their latest result's analytics. Migration `20261019100000` (expand only). 648 tests, typecheck, lint, build; 11/11 screen checks on a local production build against the hosted database, counts back to baseline. Migration applied 2026-10-20; several untimed sections then saved and sat on the deployed URL, 6/6. **Not verified:** a real Gemini call returning `sections`. See *The owner's mock notes, 2026-10-19* |
| 2026-10-17 | **A mock has a draft state** (`feat/mock-drafts`, D41) | `mocks.status` is `draft` or `published`; new mocks start as drafts and every mock that existed is backfilled to published, so students see exactly what they saw. Visibility is the database's: `private.mock_is_published` is AND-ed into `private.student_has_mock_grant`, the one helper the student mock list, the mock page, a direct URL and `attempts_insert_own` all read through, and the student arm of `curriculum_items_select_authorized` drops a `test` item whose mock is a draft. Returning a sat mock to a draft is refused by a trigger, because it would hide that student's own result. The locking half of D41 was **already built** (`private.guard_sat_mock_structure`), so nothing was rebuilt, and marks stay correctable through the existing rescore path. Migration `20261017100000`, **written only -- the owner applies it**. 636 tests, typecheck, lint, build; `scripts/verify/mock-drafts.sql` **28/28** against the hosted database with the migration spliced in and rolled back. **Not clicked through:** the column does not exist live yet. See *A mock has a draft state, 2026-10-17* |
| 2026-10-17 | **Delete for programmes, documents, mocks and videos** (`feat/delete`, D42 and D54) | Three deliberate steps: a Delete link, a confirmation screen stating what will go with counts measured in the database, then the item's name typed out and checked on the server **and** again inside `public.delete_content`. One `SECURITY DEFINER` transaction, runnable only by an active admin of the organisation, takes everything that hangs off the thing deleted; the storage object and the VdoCipher video are removed after it commits, with a `deletion_cleanups` row written **in the same transaction** so a failure there is visible on `/admin/delete` and retryable instead of silent. Questions are never deleted with a mock, `rescore_events` are never deleted at all, and a programme never touches the libraries it points at. A mock an ARS round links to through `config.mockId` is refused, because no foreign key can protect that reference. Migration `20261017110000`, **written only -- the owner applies it**. 646 tests (10 new), typecheck, lint, build; `scripts/verify/delete.sql` **53/53** against the hosted database, spliced and rolled back, with zero orphans in every table; the VdoCipher delete proven on a throwaway video (created, deleted, then 404). **Nothing has run in a browser**, because the functions do not exist live yet. See *Delete, 2026-10-17* |
| 2026-10-16 | **Defect C2 fixed: a save always shows on screen** (`fix/save-completion`) | `ActionBoundary` follows a Server Action's redirect with `window.location` instead of the client router, so the reset that used to be lost no longer exists. Scripted reproduction (`scripts/verify/c2-repro.mjs`, new): **0/40 stuck against 25/40 = 63% at baseline**, 40/40 saves shown, 0 writes lost. All 13 `ui-audit-flows.mjs` tasks pass with the audit's click and screen counts. 611/611 tests, typecheck, lint, `next build`. Cost: every save is a full document load, median 1.2 s. `next` 15.5.24 → 15.5.27 is on the branch but did **not** fix C2; keeping it is the owner's call. See *Defect C2, 2026-10-16* |
| 2026-10-16 | **UI refresh slice 2, part A** (`feat/ui-refresh-2`) | The first of the remaining student screens onto slice 1's shape, using classes `globals.css` already carried rather than new ones. The last two literal `box-shadow`s on a student-visible page removed (`.auth-card`, `.state-card`); a panel that is only a header no longer draws the header rule plus an empty band of padding; `.card-grid--wide` added; student **Documents** moved from the admin-shaped table to a card grid with a real empty state and a matching `loading.tsx`; the student **ARS round** screen's back link moved into `RoleShell`'s `back` prop and its confirmation turned into a success notice. 611 tests, typecheck, lint, build; 14/14 student routes through headless Chrome at both widths. See *UI refresh slice 2, 2026-10-16* |
| 2026-10-13, live pass 2026-10-16 | **Video, Phase 2** (`feat/video`) | VdoCipher playback, the video library, `video` as a curriculum item type, upload from the platform and `item_progress` for video. Migration `20261013120000_videos.sql` applied 2026-10-13; `db push --dry-run` on 2026-10-16 reports the remote up to date. 621 unit tests, typecheck, lint and `next build` pass; no `VDOCIPHER_API_SECRET` or `dev.vdocipher.com` string in `.next/static`. **Live pass 17/17** against the hosted database on a local production build (port 3010, headless Chrome, throwaway accounts), plus the upload path 4/4 with the clip deleted from VdoCipher again. **Still owed: a real browser** -- nothing plays headless, so the watermark has never been seen on screen. See *Video, Phase 2* |
| 2026-10-16 | **Abandoned attempts close on a schedule** (`feat/abandoned-attempts`, N6, step 4.5) | pg_cron runs `private.close_expired_attempts()` every minute: it submits every in-progress attempt that can no longer be answered, as the timer, stamped at the moment its clock ran out. It does **not** score — `score` stays null, which is already the "awaiting a score" state `rescoreAwaiting` drains — so there is no second scoring routine. Migration `20261014100000`, 14 pgTAP assertions in `supabase/tests/003`. **The SQL has not been executed anywhere:** Docker is unavailable and `DATABASE_URL` is empty, so `db:test` and `db lint` cannot run; `db push --dry-run` offers this one migration. The owner applies it. See *Abandoned attempts, 2026-10-16* |
| 2026-10-16 | **The `essay` question type** (`feat/essay-question`) | A question type beside mcq, numerical and di_stimulus: no options, no key, answered as typed text under the section timer through the existing background save, with a word count. Marked by an admin or the student's assigned mentor on the attempt review; `essay_marks` holds the marker's input, awarding clears `attempts.score` and the one scorer recomputes. An unmarked essay is **pending**, never wrong, in results and analytics alike. "Choose 1 of 2" counts the better-marked essay in a section, with no choice column — **a decision for the owner**. Migration `20261014110000`, 16 pgTAP assertions, 626 unit tests (20 new). **The SQL has never been executed:** no Docker, no reachable Postgres; `db push --dry-run` offers this one migration. See *The essay question type, 2026-10-16* |
| 2026-10-12 | **PDF upload for question import** (`feat/pdf-import`) | A PDF opens beside a Word file on the import screen: text in reading order with `[[figure:N]]` where each picture sat, embedded pictures re-encoded as PNG into `question-images`, logos and icons left out, scans refused. No migration, no dependency. 601/601 unit tests, typecheck, lint, `next build`. `pdf-import.mjs` **11/11** twice (with MU Mock 1 and MU Mock 2's 22 and 23 pictures through the bucket), `docx-import.mjs` **25/25**, and `pdf-import-browser.mjs` **6/6** in headless Chrome on three real papers. All 11 of the Client's PDFs read locally: 136 of 136 pictures out. See *PDF upload, 2026-10-12* |
| 2026-10-10, revised 2026-10-12 | **UI refresh slice 1** (`feat/ui-refresh`) | The AfterBoards shape in Cospire's own colours, as the Client chose on 2026-10-12 (D25–D31): radii 20 outer / 16 inner / 10 buttons and inputs / pill for primary buttons and tags; no shadows; one motion curve, 0.3s `cubic-bezier(.22,1,.36,1)`; type steps `--fs-*`; the student home rebuilt as two big cards. Colours are the original ones: ink rail `#182b50` with the gold active item and ink dot, cream page `#faf5e6`, navy (ink) primary buttons, gold progress fill, rust for the current tab, emphasis and danger. **Inter** for body and headings, 400-700; Figtree removed. The interim white sidebar, the `--accent` rust primary and the dev-only switch panel (`design-toggles.tsx`) were removed on 2026-10-12. Sidebar line icons kept. 599 tests; production build verified 2026-10-12 (see the verification log) |
| 2026-10-10 | **Typed names and titles normalised on save** (`feat/ui-refresh`, own commit) | `normaliseTitle` in `src/shared/utils/normalise-title.ts` (owner-authorised shared code): trim, collapse whitespace, upper-case a lower-case first letter only. Applied server-side in the validators and actions that save programme and ARS process titles, ARS round names (form and import), curriculum section and text-item titles, question-bank section names, mock titles and mock section titles (builder, picker and document import), document titles and folders, report-template names and component titles (form and import), and user display names. Not applied to ARS form-builder page and section titles (they live in the round's JSON config). 599 unit tests; an ARS process created as `"  ashoka   <stamp>  "` through the real form action saved as `"Ashoka <stamp>"` (deleted after). The existing lowercase rows were renamed on 2026-10-12 by DML (D29): documents 7 and 8 folder `Quant`, courses 57 `Test` and 77 `Testing`, profile `Manthan`. Documents 7 and 8 keep the title `number system` (N16) |
| 2026-10-10 | **UI audit and cleanup** (`feat/ui-cleanup`) | Every screen of every role measured (latency with a Supabase-call trace, headless Chrome over CDP, 13 task flows), then fixed: the blank page after every save (C1), slogan headings, the student home per the prototype, programme page 505 → 195 ms, mean warm route 268 → 203 ms. **C2 open**: Next sometimes never follows a save's redirect. All required check scripts pass on the final build. See *UI audit and cleanup, 2026-10-10* below and `docs/ui-audit-2026-10-09.md` |
| 2026-10-03 | **Phase 6.5, small committed items** (`feat/small-items`, not yet merged): watermark to one bottom-left mark, document-viewer full screen, the stale Programmes card removed | `npm run typecheck`, `lint`, `test` (537/537) and `npx next build` all pass. `scripts/verify/verify.mjs` 35/36 against a local production build and the hosted database (one pre-existing, unrelated failure -- see below); `scripts/verify/programmes-ars-split.mjs` 19/19 after updating its stale assertion. Real-browser screenshots (Chrome via raw CDP, JavaScript on, so pdfjs-dist actually painted) confirm the watermark and full screen both work. See *Phase 6.5, small committed items* |
| 2026-10-08 | **Curriculums before video, Phase 2 steps 3, 4, 4b, 5** (`feat/curriculum`, local commits, not pushed) | `sections`, `curriculum_items` (document, test, text; video refused until the video library), the admin builder on a programme, programme grants cascading to every item (N11), `item_progress` for documents and text, and the student programme page. Typecheck, lint, tests and `next build` pass. **Migration not applied and `scripts/verify/curriculum.mjs` never run**; not clicked through in a browser. See *Curriculums before video* |
| 2026-10-03 | **The exam screen rebuilt, Phase 6 step 6.1 (D11), and long admin saves given a real loading state (D12)** (`feat/exam-screen`, local, not pushed; based on `feat/mock-import`) | A section arrives in one request and its questions are switched in the browser; answers and mark-for-review save in the background through a new server action; the sitting is a full-viewport exam frame outside `RoleShell`, entered in full screen from the Start and Begin buttons. The no-JavaScript form path is kept. No migration. `test-engine-sit.mjs` **59/59** (49 earlier checks plus 10 new) with `SIT_RESCORE=1` on a local production build against the hosted database, counts back to baseline; `analytics` 53/53, `mock-import` 26/26, `ars-aptitude` 14/14, `mock-builder` 19/19; 556/556 unit tests. **Not clicked through in a real browser.** See *The exam screen, 6.1* |
| 2026-10-08 | **Mock-first import, duplicate detection and marks on the mock merged** (PR #69, `92df9fc`) | Phase 6.2-6.4. Its migrations were applied on 2026-10-02. Verification as recorded under *Mock-first import with duplicate detection*; not re-run on the deployed URL by this entry |
| 2026-10-08 | **Phase 6.6 admin gaps and D8, built on `feat/admin-gaps`** (merged as PR #73) | An admin view of every ARS submission; `activity_log` with sign-in, sign-out and page-activity rows and two flags (concurrent sessions, several locations); the mock-first importer opened from an ARS aptitude round with the mock linking itself. Migration `20261008130000_activity_log.sql` written, **not applied**. `scripts/verify/admin-gaps.mjs` parts A and C **20/20** on a local production build against the hosted database, counts back to baseline; part B (activity log, 11 checks) **not run** until the migration is applied. `mock-import` 26/26 and `ars-aptitude` 14/14 unchanged. 577 unit tests, typecheck, lint and build pass. See *Admin gaps, 2026-10-08* |
| 2026-09-28 | **Phase 4, the test engine, merged and deployed** (PR #63, `47beb72`) | Slices 4.1-4.4 and rescoring. All four migrations applied (the last three on 2026-09-28, before the merge); database probes 57/57, 15/15, 9/9 and 15/15 on the applied schema; **49/49 over HTTP against the deployed URL**, rescoring included. 4.5, the scheduled close of abandoned attempts, is not built. See *The test engine* |
| 2026-09-27 | **Admin workspace re-skin** (PR #66, `fe9e836`, merged 2026-09-28; not clicked through in a browser) | The approved admin prototype applied to the real admin screens: shell, overview, users, programmes, ARS (list, process, round builder, import), question bank (list, editor, sections, import, review), mocks (list, import; the builder by CSS only), documents, report templates, error and 404. No query, action, route or schema change; every form still posts natively. Typecheck, lint, **469/469** tests and build pass; screens photographed from a local production build against the hosted database. Not verified in a real browser with JavaScript. See *The admin workspace re-skin* |
| 2026-09-27 | **Analytics, Phase 4 step 5** (PR #65, `566e112`, merged 2026-09-28) | Student, admin and mentor analytics over submitted attempts, by section, topic and difficulty. **No migration**: aggregated in TypeScript over paged, indexed reads. `scripts/verify/analytics.mjs` **46/46** against a local production build and the hosted database, counts back to baseline; 11 new unit tests, 503 in all; typecheck, lint and build pass. See *Analytics, 2026-09-27* |
| 2026-09-26 | **Mocks built from documents that quote question IDs** (PR #61, `092d878`, 29/29 on the deployed URL) | Readable IDs (`Q00042`, computed from `questions.id`, **no migration**), the ID on every bank row, on the question page and searchable there; copyable ID lists for the current bank filter and at the end of an import; and a plain-text mock template parsed directly -- **no model call**, because an ID must match exactly -- resolving to the existing `save_mock`. `scripts/verify/mock-document.mjs` **29/29** against a local production build and the hosted database, every refusal proven by counting mock rows; 39 new unit tests, 454 in all; typecheck, lint and build pass. Counts back to baseline. See *Mocks built from documents that quote question IDs* |
| 2026-09-23 | The seven PR #49 review findings fixed (`fix/mock-builder-review`) | Section slots map by slot, not position (`mapSectionSlots`, unit tested); a question archived after selection renders as a removable row rather than a hidden input, and the save says "archived" rather than "unavailable"; the section embed is read as the object PostgREST returns for a many-to-one; a missing section field is refused; childless DI sets are listed and refused instead of filtered after `.range()` had paged, which shortened picker pages; `/admin/mocks/[id]` uses `parseId`; images dropped from a saved question are deleted from Storage after the save, and an upload removed before saving is deleted immediately. 19/19 over HTTP, 354 tests, typecheck, lint and build. **Two facts worth keeping:** the service key cannot write `questions` rows directly -- the row CHECK calls `private.question_images_valid`, granted to `authenticated` only -- so a verify script must archive through the admin's own session; and `notFound()` on a route carrying a `loading.tsx` renders the not-found page with status 200, because the skeleton has already streamed the headers, the same trade-off the role layouts record for `redirect()` |
| 2026-09-23 | Question bank, Phase 3 parts 1-4, merged as `1c7073d` (PR #49) | Schema with answer keys in their own table, the numerical normaliser, authoring for admins and mentors, paste-a-prompt import with per-question review, and the admin-only mock builder. Seven migrations were already applied, so `main` and the database came back into step on merge. Verified before merge: 41/41 SQL, 36/36 authoring over HTTP, 25/25 importer, 9/9 mock SQL and 10/10 mock HTTP, 342 tests, typecheck, lint and build. A high-effort review at merge time raised seven findings, all in the mock builder and none student-facing: blank section slot misfiles questions; a question archived after selection makes its mock uneditable; the picker's section column always shows "-" (many-to-one embed read as an array, confirmed against the schema); a missing section field files into section one; childless DI stimuli filtered after paging; `/admin/mocks/[id]` 500s on an unsafe integer id; removed image uploads are never deleted from the bucket. To be fixed before any real mock is built |
| 2026-09-22 | Skeletons for every signed-in screen, and sign-in straight to the role home (`fix/loading-coverage`) | From the 2026-09-21 client demo: skeletons looked fine on admin screens but not on student and mentor ones. Every page already had a skeleton, and all three roles stream it with the first byte (measured on the deployed URL: about 0.5s to skeleton, 0.75-1.1s to content, the same for each role). The real gaps were on exactly the paths the demo took. (1) Seven detail screens had no `loading.tsx` of their own and borrowed their parent list's, under the list's title, so a click into them looked as if it had not landed: `student/reports/[id]`, `student/documents/[id]`, `mentor/reports/[id]`, `admin/documents/[id]`, `admin/report-templates/[id]`, `admin/report-templates/import`, `admin/ars/[id]/rounds/[roundId]`. Each now has its own. (2) Signing in went login, then `/dashboard`, then the role home: a second full round trip (about 0.5s) with nothing on screen, at the moment of switching to a student or mentor account. `loginAction` now redirects straight to the role home when the profile is active, and falls back to `/dashboard` otherwise; the role layout re-checks either way. `src/features/auth/loading-coverage.test.ts` fails if any admin, mentor or student page lacks its own `loading.tsx`, and was seen to fail when one was removed. `scripts/verify/loading-coverage.mjs` 11/11 on a local production build and 1/11 on the unfixed deployed URL, so it discriminates. 241/241 tests, typecheck, lint and build pass. **Merged as PR #52 (`39860c6`) and 11/11 on the deployed URL.** Not browser-tested: client-side navigation itself cannot be driven here |
| 2026-09-22 | Report round selector limited to the template's programme (PR #50, merged `9d6364f`, deployed) | Found in the 2026-09-21 client demo: the selector listed every round in the organisation by bare name. Now only the template programme's rounds, process-labelled options when there is no programme, and a round linked from another process kept listed and selected. No migration. `scripts/verify/report-round-links.mjs` **8/8 on the deployed URL**, counts back to baseline |
| 2026-09-21 | ARS report round links made manual | Imported components start unlinked; each component has an optional manual round selector. No schema change. Typecheck, lint, 235 tests and production build pass; linking and unlinking confirmed on Production on 2026-09-22 by the PR #50 check |
| 2026-08-28 | Read agreement, proposal, delivery plan, operating manual, and technical brief | Product, scope, architecture, and source-of-truth hierarchy understood |
| 2026-08-28 | Delivery and architecture audit | Contractual, scheduling, integrity, media, backup, security, and acceptance risks recorded below |
| 2026-08-28 | Cross-agent context protocol | Added `CONTEXT.md`, repository `AGENTS.md`/`CLAUDE.md` entrypoints, and the mandatory parent-manual rule |
| 2026-08-28 | Current technical research | Checked current Supabase SSR, API key, grants/RLS, pooling, custom SMTP, redirect, CLI testing, and Next.js 15 guidance |
| 2026-08-28 | Next.js trunk scaffold | Pinned Next.js 15/React 19/TypeScript and exact dependencies, App Router structure, scripts, environment template, ESLint, and Vitest |
| 2026-08-28 | Shared foundation | Added Button, Input, Table, Dialog, shared utilities, Supabase browser/server/middleware clients, and transaction-pooled Postgres client with prepared statements disabled |
| 2026-08-28 | Authentication shells | Added password login/logout, validated server-side claims, active-profile lookup, three role guards, redirects, and empty Admin/Mentor/Student workspaces |
| 2026-08-28 | Team workflow | Added worktree scripts, CI, CODEOWNERS, branch-protection instructions, and fixed Windows/Git-Bash path normalization |
| 2026-08-28 | Foundation migration | Added `orgs`, `profiles`, `mentor_assignments`, `content_access`, constraints, indexes, explicit grants, private security-definer helpers, validation triggers, forced RLS, and seed organisation |
| 2026-08-28 | Database security tests | Added a 23-assertion pgTAP suite and manually exercised admin/mentor/student/disabled/anonymous policy behavior against PostgreSQL 17 |
| 2026-08-28 | Hosted Supabase handoff | Added exact profile bootstrap SQL and ordered dashboard/deployment runbook |
| 2026-08-28 | Local verification | Typecheck, lint, 9 app test assertions, production build, Bash syntax check, migration execution, manual RLS checks, and npm audit all pass |
| 2026-08-28 | Hosted foundation migration applied | `20260828093807_foundation_identity_access.sql` applied to `eeeftjwvbppznsmcljnw`; 4 tables, 26 constraints, 16 indexes, 13 policies, 4 triggers, RLS enabled and forced on all four tables, Cospire org seeded as `id = 1` |
| 2026-08-28 | Pre-existing drift investigated | Project was not clean: the migration had run from the SQL Editor at 10:00 UTC and its tables were dropped at 10:10-10:12 UTC, leaving `private` and 7 helper functions. Residual functions verified byte-identical to the repository file before re-applying |
| 2026-08-28 | Migration history reconciled | Recorded versions corrected to match repository filenames exactly, so `supabase db push` will not re-run either migration |
| 2026-08-28 | Security advisor finding resolved | Added `20260828102907_restrict_rls_auto_enable_execute.sql`; security advisor now returns zero findings |
| 2026-08-28 | Database types generated | `src/shared/db/types.ts` generated from the live hosted schema, not hand-authored |
| 2026-08-28 | Hosted access verification | Anonymous REST refused with HTTP 401 / `42501`; signed-in user with no profile sees zero rows; no secret in the built client bundle |
| 2026-08-28 | Login page crash fixed | `login.ts` is a `"use server"` file and exported `initialLoginState`, a plain object. Next.js allows only async function exports there, so the login page failed at load with `A "use server" file can only export async functions, found object`, surfacing as the generic error boundary. Moved `LoginState` and `initialLoginState` to `src/features/auth/actions/login-state.ts` |
| 2026-08-28 | Login password `minLength` removed | The sign-in form enforced an 8-character minimum, locking out an existing shorter password and leaking the policy. Password rules belong where a password is set, not checked; Supabase enforces the real rule |
| 2026-08-28 | Login action error handling | Unexpected failures now return a readable message on the form instead of escaping to the error boundary. `redirect()` deliberately stays outside the try, since it signals success by throwing |
| 2026-08-28 | Workspace navigation cleanup | Added parent-workspace VS Code Explorer exclusions/file nesting; all required root metadata now appears collapsed under `package.json`; removed generated `.next` and `tsconfig.tsbuildinfo` artifacts (about 124 MB); kept `node_modules` installed but hidden |
| 2026-09-08 | **Phase 1 exit gate closed** | `scripts/verify/` run against `https://cospire-roan.vercel.app`. **36 of 36 checks passed**, including the exit-gate sentence, the server-composed watermark, the 600-second signed URL, and direct Storage-path refusals for the other student, the mentor, another org's admin, an anonymous caller and even the grant-holding student. Teardown restored the baseline exactly |
| 2026-09-08 | **Data-loss bug found and fixed in `teardown.mjs`** | It deleted *every* document grant and *every* `documents` row with their Storage objects, unscoped. Running the documented sequence would have destroyed the owner's two real PDFs on a Free-plan project with no backups. Now scoped to the accounts in `state.json`, and refuses to run if that file names none. See *The teardown near-miss* |
| 2026-09-08 | `verify.mjs` sample path fixed | It read `coverage/verify/sample.pdf`, left over from when the harness lived there; the file is tracked at `scripts/verify/sample.pdf`. Now resolved against `import.meta.url`, so the run no longer depends on the working directory |
| 2026-09-08 | Sequence changed at the Client's request | ARS brought forward as Phase 5a; weeks 4-6 left un-planned pending VdoCipher. Checked against clauses 4.3, 4.4, 5, 7 and 12 before recording. See *Sequencing change* |
| 2026-09-10 | **Phase 5a step 1: programmes** | `courses` table, `private.student_has_course_grant`, the `course` branch on `validate_content_access_resource`, a delete cascade for grants, and admin list/search/create/detail plus granting. Migration applied to the hosted project. PR #19. See *Phase 5a progress* |
| 2026-09-10 | Programmes verified at both layers | **Database:** 12 probes in a rolled-back transaction with real JWT claims, covering reads, writes, the validation trigger and the cascade. **Application:** `scripts/verify/courses.mjs` drove the built app over HTTP with real session cookies, every form through the no-JavaScript path — **19 of 19**. Both runs returned the live counts to baseline |
| 2026-09-10 | The ordering field was removed from the create form | The owner asked what "Order" meant, which is the answer. Choosing a sort key by hand needs the other programmes' keys, and no screen shows them. `sort_order` stays on the table, defaults to 0, and the list reads in creation order until a reorder control exists. `validateNewCourse` keeps its rules, now tested by a hand-posted request instead of a form field |
| 2026-09-10 | **Phase 5a step 2: ARS rounds** | `ars_rounds` with its `course_id` as half a composite foreign key, `submission_mode` and a `config` JSONB; `private.mentor_reaches_course` and `private.student_reaches_round`; the `courses_select_mentor` policy; and admin round authoring on the programme detail page. One round engine, not four screens |
| 2026-09-10 | ARS rounds verified at both layers | **Database:** 8 read probes on a discriminating pair -- the mentor's own student holds one programme and another student holds the other -- plus 12 write and constraint probes, all in rolled-back transactions. **Application:** `scripts/verify/ars-rounds.mjs`, **19 of 19**, every form posted through the no-JavaScript path. Baseline restored both times |
| 2026-09-10 | Phase 5a step 2 merged and deployed | PR #21. `/admin/courses/[id]` now carries the ARS rounds panel on the deployed URL |
| 2026-09-10 | **The context gate strengthened after it missed three stale claims** | It read a single line, and the word making the claim had wrapped onto the next. Now reads the sentence, and counts "awaiting review". See *The context gate's own blind spot* |
| 2026-09-10 | **A CHECK constraint that passed on NULL** | `ars_rounds_form_has_fields` accepted the exact row it existed to refuse. Found by probe, fixed forward in `20260910144803`. See *The NULL that passed a CHECK* |
| 2026-09-10 | **Design foundation integrated** | Tokens read out of the Client-approved prototype into `src/app/globals.css`; Figtree self-hosted through `next/font/google`; panels, buttons, inputs, tables and pills moved onto the tokens. The prototype is committed to `design/` as reference and is never shipped. See *The design integration* |
| 2026-09-10 | **A font that loaded and never rendered** | `next/font` defines `--font-sans` on a class on `<html>`; `globals.css` defined a fallback for the same variable on `:root`. Equal specificity, and Next emits its class first, so the fallback won: Figtree downloaded on every page and nothing was set in it. The fallback now lives inside `var()`. Caught by reading the served stylesheet rather than the source |
| 2026-09-10 | PRs #17, #18 and #19 merged | The teardown fix, then the gate closure and resequence, then Phase 5a step 1. `/admin/courses` and `/admin/courses/[id]` confirmed live on the deployed URL, refusing anonymous callers |

| 2026-09-20 | **Paste-to-build process import** | An admin copies a standard prompt into any model along with an institution's admission-process document, and pastes the answer back. The parser reads it, shows a preview, and creates the whole process on confirmation. `/admin/courses/[id]/import`. **No migration, no new table, no new dependency.** Verified over HTTP, 35 of 35, against a production build and the hosted database. See *The process importer* |
| 2026-09-20 | The importer's own harness found two false passes before it found anything else | A probe asserting on the word "Application" passed against a page that had parsed nothing, because the copyable prompt contains that word in its own example. And a `\b` written into a regex through a Python patch became a literal backspace byte, so the hidden-field reader silently matched nothing and every action post returned 500. Both are the same class of error: a probe that matches prose rather than behaviour |
| 2026-09-18 | **ARS report database and mentor/student workflow** | Four report/late-stamp migrations are applied. Mentor queue/editor and student released-report view built, including weighted totals, configurable metric rows and optional narrative. Database probe 17/17; production-build HTTP workflow 12/12; baseline restored. **Admin template authoring is not built**, so this is not yet deploy-ready as a self-service feature |
| 2026-09-20 | **Multi-file ARS upload UI built, merged and deployed** | A file question uploads directly from the browser to the private `ars-uploads` bucket, attaches metadata under its stable field key, and can be replaced or removed only while the submission is a draft. Multiple questions in one form are supported. Migration `20260920150318` is applied; live Storage verification is 10/10; typecheck, lint, 226 tests and production build pass. PR #36 merged as `0e0f14f`; Production deployed it and a signed-in live capture confirmed a real file input with no placeholder |

### PDF upload, 2026-10-12

**Why.** The Client's mock papers arrived as PDFs (11 files: 4 Ashoka, 1 MESA,
6 MU), and the import only took pictures out of Word files, so every chart and
diagram would have been lost. PDF import is in scope (operating manual §4,
`question_imports` is "staging for Doc and PDF import"); guaranteed figure
extraction is not (Annexure B), so this is best effort and says so on screen.

**What.** `src/features/question-bank/pdf.ts` drives PDF.js (already a
dependency, for the viewer) and returns the same shape as `readDocx`, so
everything after the upload is shared. `pdf-text.ts` is the pure layout step:
text in PDF.js's order, each picture placed before the first line wholly below
it, so an option letter level with its picture comes first. `png.ts` encodes
PDF.js's decoded pixels as PNG with `fflate`. The upload field takes `.pdf`;
one retry per picture upload was added for both formats.

**Decided along the way.**
- Pictures smaller than 12 points either side are icons or rules and are left
  out; a picture drawn on 3 or more pages is a logo and is left out. Repeats are
  found by a hash of the pixels, because PDF.js names a picture per page.
- A PDF with almost no text is refused as a scan rather than imported empty.
- A chart the PDF *draws* (vector) has no picture to take; the admin is told to
  check picture questions on review. None of the 11 Client papers needed it as
  far as the counts show (every embedded image came out), but that is not proof
  there are no vector charts in them.
- Reading and PNG encoding run on the page's main thread: MU Mock 1 (44 pages,
  22 pictures) took 35 s in headless Chrome including uploads. A Web Worker
  would keep the tab responsive; not done.

**Verified** (local production build against the hosted database, counts back
to baseline each time):
- all 11 Client PDFs through `readPdf` locally: 136/136 pictures, largest PNG
  3.16 MB (limit 5 MB); MU Mock-6 left out 11 icons; text clean, MESA in full
- `scripts/verify/pdf-import.mjs` 11/11 with MU Mock 1 and with MU Mock 2 as the
  real paper (22/22 and 23/23 pictures accepted by the bucket)
- `scripts/verify/docx-import.mjs` 25/25 (no regression)
- `scripts/verify/pdf-import-browser.mjs` 6/6 in headless Chrome for MU Mock 1
  (22 pictures, 35.4 s), Ashoka Mock 1 (14, 8.9 s) and MESA Mock 2 (none)

**Found while verifying.** Uploads to the hosted project from this machine
sometimes fail with `fetch failed` or `ERR_HTTP2_PROTOCOL_ERROR` (1-2 of 22),
which is why each upload is now tried twice.

**Not verified.** Gemini reading a PDF-derived paper (billing is still off, and
a real paper must not go to the free tier), and a full mock built from one of
these papers: that needs the Client's settings and corrected keys first.

### Admin gaps, 2026-10-08 (Phase 6.6 and D8)

Built on `feat/admin-gaps` (`C:\Cospire\Cospire-admin-gaps`, port 3070) by
the stream C agent. Three local commits, not pushed, no pull request.

**1. Every ARS submission, for admins** (`/admin/ars-submissions`). No
migration: `ars_submissions_select_authorized` already lets an admin read
every row in their organisation, so the screen reads through the admin's own
session. Paginated 25 a page, newest first by primary key; filters by
process, by round (only rounds of the chosen process are offered or honoured)
and by status (draft, waiting, reviewed). A round filter uses
`ars_submissions_round_id_idx` and a status filter
`ars_submissions_org_status_submitted_idx`. Each row opens a read-only
detail (`/admin/ars-submissions/[id]`) that reuses the mentor's query
(`getMentorSubmission`, now with an `includeDrafts` option) and the mentor's
answers component (`SubmissionAnswers`, extracted from
`mentor-review-detail.tsx`); the "Mark reviewed" form is left out because only
the assigned mentor may review. Files open through five-minute signed URLs
created with the admin's session, never proxied. Drafts are listed and
openable, marked as drafts. A nav entry under Learning & assessment.

**2. The activity log and its flags** (`/admin/activity`). Migration
`20261008130000_activity_log.sql`, **written and not applied**:

- `public.activity_log`: `id`, `org_id`, `user_id`, `event_type` (`sign_in`,
  `sign_out`, `active`), `meta` jsonb (`session_id`), `ip` inet,
  `occurred_at` timestamptz. FK to `profiles (id, org_id)` **ON DELETE
  CASCADE**, deliberately unlike most references to profiles: profiles are
  never deleted in use, and RESTRICT would break the cleanup of every existing
  harness that signs in through the application. Indexed on
  `(org_id, occurred_at desc)` and `(user_id, occurred_at desc)`.
- RLS enabled; `revoke all` from `anon` and `authenticated`, then `grant
  select` to `authenticated`; one policy, `activity_log_select_admin`
  (`private.is_admin_of_org(org_id)`). No write grant and no write policy for
  anyone but `service_role`, so a student can neither read, insert, forge,
  update nor delete a row.
- `public.record_activity(p_user_id, p_event_type, p_ip, p_meta)`, security
  invoker, **execute granted to `service_role` only**. Files the row under the
  profile's organisation and skips an `active` row when the same session was
  seen from the same address in the last ten minutes. The throttle is in the
  database, so nothing sits in server memory.

The server writes through `src/features/auth/record-activity.ts` with the
server key (the test engine's precedent), after the response via `after()`, and
never throws: a log that cannot be written must not stop a sign-in. `sign_in`
from `loginAction` (session id read from the access token Supabase just
issued), `sign_out` from `logoutAction` (claims verified before the session
ends), `active` from `requireProfile`, once per request through React `cache`.
The address is the first entry of `x-forwarded-for`, which Vercel overwrites,
validated as an IP and otherwise stored as null; nothing the browser posts is
read. Until the migration is applied every write fails silently and
`/admin/activity` says the log is not set up, so the code is safe to deploy
first.

**The flags** (`src/features/admin/activity-flags.ts`, pure, 11 unit tests),
over the last `FLAG_WINDOW_HOURS = 24`:

- *Concurrent sessions*: two different Auth sessions of one account in use over
  an overlapping stretch. A session's rows form stretches, each from its first
  row to its last plus `ACTIVE_THROTTLE_MINUTES = 10`, ended by a sign-out and
  broken where rows are more than `SESSION_IDLE_MINUTES = 30` apart, so a
  laptop left signed in overnight does not overlap the next morning's phone.
  Two tabs share a session and never trip it.
- *Several locations*: more than `MAX_DISTINCT_IPS = 3` distinct addresses for
  one account in the window.

Both are prompts for an admin to look, not verdicts, and the screen says so.
The constants are the agent's choice and **want the owner's confirmation**.
`ACTIVE_THROTTLE_MINUTES` must match the interval in `record_activity`. The
screen reads the window in 1,000-row chunks up to 20,000 rows and says so if it
stops there. `activity_log` is typed by hand (an untyped client view in
`queries/activity-log.ts`, a cast `rpc` in `record-activity.ts`) until the
owner applies the migration and runs `npm run db:types`; both places say what
to drop then. Retention is unbounded: about 100 users at a ten-minute heartbeat
is a few thousand rows a day.

**3. D8: one importer, opened from an ARS aptitude round.** No migration. The
round builder's mock panel links to `/admin/mocks/import-paper?round=<id>`,
which names the round. Staging the paper writes `importBatchId` into the
round's config through the admin's own session; only an off-platform round is
marked, and anything else (a form round, a round this admin may not edit) is
refused and the review says so. The mark, not the URL, carries the link: the
review is many form posts long and none of them keep a query parameter. The
review finds the waiting round from the mark, names it, opens the build step
and preselects the round's process for access. Building the mock links it
with the existing `withRoundMock` and clears the mark; the mock page says
"linked to its ARS round". Linking or unlinking by hand also clears a stale
mark. Starting a second import from the same round moves the mark to the
newer batch, so the older one builds without linking.

**Verification.** `scripts/verify/admin-gaps.mjs` against a local production
build (`next start -p 3070`) and the hosted database: part A 13/13 (list,
three filters, junk filters, detail, 300-second signed URL served by Storage,
student and mentor refused both routes, signed-out sent to sign in) and part C
7/7 (entry link, named wizard, a text round refused and untouched, the mark
written, the review naming the round without it in the URL, the process
preselected, the mock linked with the mark cleared), counts back to baseline.
**Part B, 11 checks, has not run**: it needs the migration. It covers student
and mentor refused the screen, crafted rows flagging both ways and a clean
account not flagged, student and mentor reading nothing, the admin reading
through their session, a student refused insert (own and another's), the RPC,
delete and update, a sign-in through the application's own form recording
the address and session, and two page views writing one throttled row. Run
it after applying: `node --env-file=.env.local scripts/verify/admin-gaps.mjs
http://127.0.0.1:3070` against a fresh build of this branch. `mock-import`
26/26 and `ars-aptitude` 14/14 still pass on the same build. 577 unit tests,
typecheck, lint and build pass. Not clicked through in a browser.

### Mock-first import with duplicate detection, 2026-10-02 (Phase 6.2-6.4)

On `feat/mock-import`, **built at risk ahead of the clause 12 quote** by the
owner's decision of 2026-10-02. The decisions are D7-D24 in the main checkout's
untracked `docs/decisions/2026-10-02-decision-statement.md`.

- **6.2, marks on the mock (D19).** `mock_sections.marks`, nullable. Scoring,
  the attempt and result screens and analytics use
  `effectiveMarks(question, sectionMarks)` in `test-engine/scoring.ts`: the
  section's marks when set, the question's own otherwise. A DI passage always
  earns 0. Every mock saved before this has null, so its scores are unchanged.
  The builder takes one "marks per correct answer" for the mock, with a
  per-section override, and the mock document takes `Marks: 3` and
  `Section: QA | 40 | 3 marks`. `questions.marks` stays NOT NULL until the
  Client confirms D19 in writing.
- **6.3, duplicate detection (D22-D24), no model.**
  `private.question_text_key(body)` lowercases text and drops punctuation that
  is not inside a number. Letters, digits and maths symbols stay, so "7.2" is
  never "72". `questions.body_key` is a stored generated column, indexed by md5
  for equality and by GIN trigram for similarity.
  `public.find_question_matches(bodies, threshold)` compares a paper with the
  bank and with itself. The pure rules are in `question-bank/duplicates.ts`:
  - **same**: equal text, type, options in order, key and picture content.
    Linked automatically.
  - **repeat**: an exact repeat earlier in the same paper.
  - **possible**: anything else that matched. A person decides.
  - **new**: no match.
  - A DI set links only when every part matches; otherwise it is a new set.

  Pictures are compared by sha256 of their bytes, and only where the text is
  equal, because a Word upload gives every copy of a chart a fresh path.
  Verdicts are computed once at staging and stored in `parsed.duplicate`.
- **Review.** Each question shows its verdict. A flagged one offers "same
  question" (`linkImportAction`), "save as a corrected version of Qnnnnn"
  (`approve_question_import_into`, which updates in place and rescores through
  the existing triggers), or "approve as a different question". Every link
  target is checked on the server against what the verdict offered.
  **Approve all clean** (`approveAllCleanAction`) approves new, same and repeat
  rows in paper order and never a flagged one. Problems are re-judged against
  the current sections, not as stored at staging.
- **6.4, the wizard (D7-D9, D13-D15, D20).** One import screen, one step at a
  time, opened from the question bank or from Mock tests → Import a paper
  (`/admin/mocks/import-paper`, now the primary action). The paste route is
  always reachable: a `?paste=1` link from step 1, and a disclosure beside the
  Gemini button. The paper's section and a default difficulty are chosen once,
  at step 3. The review page offers to create sections the paper names and the
  bank lacks (`createPaperSectionAction`). Once every question is decided it
  offers **Build a mock from this paper** (`buildMockFromImportAction`):
  - settings and marks
  - overall timing, or per-section timing from the paper's own sections
  - who takes it: a programme's or ARS process's students, or picked students

  It calls the existing `save_mock`.
- **Not built:** opening the importer from an ARS aptitude round so the mock is
  linked automatically (D8). Today the round is linked by hand after the build.
  Removing marks from questions (the contract step of D19) is also not built.
### Phase 6.5, small committed items, 2026-10-03

Built on `feat/small-items`, in the worktree `C:\Cospire\Cospire-small-items` (port
3050), not yet merged. Three small, independent items from the 2026-09-21 call and
the Phase 6 plan, D10.

**1. The document watermark is now one small mark, bottom left, drawn once per
page**, in `src/features/documents/components/document-viewer.tsx`
(`drawWatermark`), replacing the rotated tiling. The identity text is unchanged
-- still composed server-side in `watermark.ts`, never from anything the client
sends. The comment above the function is rewritten to argue the new shape
honestly rather than defend the old one: a single corner mark is weaker
deterrence than tiling (a crop that misses the bottom-left corner escapes
attribution entirely), kept anyway because the Client asked for it on
readability grounds. The owner still owes Cospire the standing explanation of
what the watermark does and does not stop (see *Owner decisions* in
`CONTEXT.md`); this change does not alter that gap, only where the mark sits.

**2. A full-screen button on the document viewer**, using the real Fullscreen
API on the viewer element itself (not just the canvas host), so the exit
control and any loading/error message stay visible while full screen. The
button is hidden rather than shown-and-broken where
`document.fullscreenEnabled` is false, which is the correct feature-detection
story for iOS Safari (no Fullscreen API at all) -- not tested on an actual iOS
device, since none was available, but confirmed in a real desktop Chrome that
toggling the API correctly flips `document.fullscreenElement` to the viewer and
the button label to "Exit full screen". CSS additions in `globals.css`
(`.document-viewer:fullscreen`) remove the 75vh scroll cap while full screen,
since the viewer then owns the whole screen anyway.

**3. The stale "Aptitude preparation: not built yet" card removed** from the
Programmes page (`src/features/curriculum/components/courses-screen.tsx`). It
was stale because the question bank and test engine it said it needed are both
built now; the honest state is that aptitude prep is not a card on this page at
all, because it will land under a programme's own curriculum later (Phase 2,
still unbuilt) rather than as a placeholder here. The Video curriculums card is
untouched, since that one is still a genuine placeholder waiting on VdoCipher.
`scripts/verify/programmes-ars-split.mjs` asserted on the removed text as part
of a broader check that the page still says what the section is for; the
assertion is updated rather than deleted, so it still proves the remaining
placeholder is there and proves the stale one is gone, instead of just going
quiet on both.

**Verification.** `typecheck`, `lint`, `test` (537/537) and `npx next build`
all pass. Against a local production build (port 3050) and the hosted database:

- `scripts/verify/verify.mjs`: **35/36**. The one failure,
  "student B is refused the document" (HTTP 200 where 404 is expected), is
  **pre-existing and unrelated** -- confirmed by reading the response body,
  which carries `NEXT_HTTP_ERROR_FALLBACK;404` in the streamed RSC payload: the
  server did call `notFound()` correctly, but Next 15's streaming SSR had
  already committed the 200 status line before the error surfaced deeper in the
  stream, so the *page* 404s but the *HTTP status code* does not. This touches
  no file this change edited (`document-viewer.tsx` is pure client rendering;
  the guard lives in the route's `page.tsx`, untouched), and document access
  paths were explicitly out of scope for this work. Flagged for the owner
  rather than fixed.
- `scripts/verify/programmes-ars-split.mjs`: **19/19** after the assertion
  update above.
- `scripts/verify/loading-coverage.mjs`: **8/11**, all three failures
  **pre-existing and unrelated**: `/student/documents/999999999` expects the
  marker `skeleton--title`, but that route's own `loading.tsx` passes
  `title={false}` to `SkeletonPanel`, which never renders that class at all --
  a mismatch between the loading skeleton and the harness's marker that
  predates this work (neither file was touched here). The other two failures
  (`/admin/report-templates/import`, `/admin/ars/.../rounds/...`) are in
  screens this work never touched. Not fixed, since it is outside this task's
  scope; worth a follow-up.
- **Real-browser confirmation.** No browser automation exists in this
  repository (`scripts/verify/shot.mjs` strips every `<script>`, which is
  correct for what it checks but cannot render pdfjs-dist's canvas or prove a
  watermark is visually where the code says it is). This run drove an actual
  installed Chrome headless over its own DevTools Protocol by hand (a `/json/version`
  fetch for the WebSocket URL, then `Target.createTarget` /
  `Network.setCookie` with the harness's real session cookie /
  `Page.navigate` / `Runtime.evaluate` / `Input.dispatchMouseEvent` for a real
  click so the Fullscreen API's user-gesture requirement is satisfied /
  `Page.captureScreenshot`) -- JavaScript on, so the real client component
  rendered. It opened the two real test-document PDFs from
  `C:\Cospire\Test Documents\` (file 06, portrait, 3 pages; file 07, landscape),
  uploaded through the real upload-ticket/record-document Server Actions and
  granted to a throwaway student exactly as `verify.mjs` does, then deleted by
  the normal teardown. Screenshots (not kept; written under the gitignored
  `coverage/shots/` and not committed) confirmed: the watermark renders as one
  small, legible mark in the bottom-left corner of each page; clicking "Full
  screen" really calls `requestFullscreen()` on the viewer
  (`document.fullscreenElement.className === "document-viewer"` afterwards) and
  the button relabels to "Exit full screen"; and the landscape page fills the
  full screen width edge to edge with no clipping, in both the ordinary and the
  full-screen layout, with the watermark still visible in full screen. iOS
  Safari itself was not available to test; the hidden-button behaviour there
  rests on the standard `document.fullscreenEnabled` feature check rather than
  on a device test.
- Finding the two Server Action ids for `verify.mjs` needed a different grep
  than the README documents: `grep -roh 'createServerReference)("[a-f0-9]*"'`
  against `.next/static/chunks/app/admin/documents` found nothing in this
  build, because the two actions live in a shared chunk
  (`6589-664c3ccd47e74790.js` in this build, found via
  `grep -rl "createUploadTicket" .next/static/chunks/*.js`) rather than the
  route's own page chunk. Worth noting in case a future run hits the same dead
  end: find the chunk by the action's own function name, not just by the route
  folder.

### The exam screen, 6.1, 2026-10-03

Built on `feat/exam-screen`, worktree `C:\Cospire\Cospire-exam-screen`, branched
from `origin/feat/mock-import` (PR #69) because both touch `attempt-view.ts`.

**What the owner found.** Every move was a whole-form post: save, redirect,
re-render, and the route's `loading.tsx` skeleton flashing between questions.
The paper sat inside `RoleShell`, and full screen was only a button.

**What it is now.**

- `AttemptScreen` (server) hands the whole open section -- bodies, options,
  signed images, saved answers, never a key -- to `ExamSitting` (client) in one
  response. Sections not yet entered stay unreadable (RLS), so nothing beyond
  the open section is sent.
- `ExamSitting` keeps the current question in state and moves with no
  navigation; `?q=` follows through `history.replaceState`, so a reload opens on
  the same question. Each change is saved in the background through
  `saveResponseAction(attemptId, questionId, values, markedForReview)`: choices
  at once, typing after 800 ms, flushed on every move, on `pagehide` and when the
  tab is hidden; one queue, so two saves of one answer never land out of order.
  The bar says "Saving…" / "All answers saved", or that a save failed (retried
  every 3 s offline). A refused save (clock or section over) refreshes the
  page from the server.
- `saveResponseAction` checks every argument's type, writes through the
  student's own session, reads the question through RLS, validates with the
  same `readAnswer` as the form, and leaves the clock and the section window to
  the database triggers. **It reads no time from the browser.**
- The exam frame (`exam-frame.tsx`) replaces `RoleShell` for every state of a
  sitting -- question, next section, time up, confirm -- so nothing flashes the
  application shell. The layout follows Aditya's prototype: ink bar, section
  tabs, a timer box, question head with type and marking chips, DI passage
  beside the question, the palette in five statuses (answered, not answered,
  not visited, marked, answered and marked), submit in gold. "Not visited" is
  kept in the browser only (no migration): a question with a saved row counts
  as visited after a reload.
- Full screen is requested as the Start or Begin form is submitted (a browser
  allows it only inside a click); the server-action redirect is a client
  navigation, so it carries into the exam. Proctored attempts keep
  `ProctorWatch` unchanged (warn and log, never submit); others get an "Enter
  full screen" button in the bar. A phone attempt is labelled "Unproctored
  (phone)".
- The countdown starts from the server's own reading, so it shows the time
  even before hydration; at zero it still posts the form with `intent=timeup`,
  which `onSubmit` lets through, so the answer on screen is saved inside the
  grace and the server moves the paper on.
- With JavaScript, Submit and Next section open a dialog with counts; its
  confirm button waits for pending saves. Without it, `?confirm=` pages work
  as before.

**No-JavaScript path, kept.** The sitting is still one `<form
action={saveAnswerAction}>`: every button is a submit carrying `goto` or
`intent`, the inputs carry `name="answer"` and `name="review"`, and the server
renders the question named by `?q=`. New: `intent=review-next` (mark for review
and move to the hidden `next`). The harness drives all of it as plain posts.

**D12.** `PendingOverlay` (question bank, client, `useFormStatus`) covers the
page with a spinner and a sentence while a long form is in flight: Save mock,
Build this mock (mock import), Read it with Gemini, and Send for review (import
staging). Renders nothing without JavaScript.

**Not verified:** nothing here has been clicked in a real browser with
JavaScript -- in-place switching, the debounce, the dialog, full screen on
Start, and the save-state text are proven only by typecheck, build, and the
action calls the harness makes. Screenshots are server HTML with scripts
removed. Not built: per-question time (N5), the scheduled close (4.5, N6).

### The test engine, 2026-09-26 and 27

Built on `feat/test-engine`, in the worktree `C:\Cospire\Cospire-test-engine`.

**4.1 was corrected before it was applied.** The first draft let a student, with
their own session and no route involved, set their own score, answer after the
clock ran out by never pressing submit, start two attempts from two tabs past
`max_attempts`, answer questions outside their paper, and enter sections out of
order. All five are refused in the database now: triggers own the clock, the
submission stamps and the score; answers are refused after `started_at +
duration + 30s` and, in a timed section, outside that section's own window; an
advisory lock and a partial unique index allow one open attempt per mock.
The file was also renamed from `20260926T1030_` to `20260926103000_`: the CLI
reads only `<digits>_name.sql` and would have skipped it silently.

**What counts as the server.** `private.is_trusted_writer()` is true for the
secret key (scoring, written from `score-attempt.ts`), a direct connection with
no request claims (migrations, the console), and -- from `20260927090000` -- a
transaction-local `cospire.system_write` flag the rescore trigger sets for its
own statement. A student's request always carries `authenticated` claims.

**A sat mock is frozen.** `save_mock` rewrites every section on each save, which
would change the paper under a sitting student and orphan answers, so a mock
with any attempt cannot be rebuilt; the builder says why. That includes its
settings. A settings-only edit path is a possible follow-up.

**Sitting it.** `/student/mocks`, `/student/mocks/[id]`, `/student/attempts/[id]`.
Every move is a form post that saves first, so the paper works without
JavaScript. The countdown is decoration drawn from the server's deadline; at
zero it submits the question form with a hidden `timeup` button, so the answer
on screen is saved inside the grace. The screen moves on at the deadline itself,
not after the grace: moving on after the grace made the countdown fire again on
every reload for 30 seconds.

**Scoring** is §13.1 exactly, in `scoring.ts` (pure, unit-tested): no partial
credit on multiple-correct, TITA penalised only when the mock lists it,
unanswered kept apart from wrong (`is_correct` and `marks_awarded` both null),
marks summed in hundredths. A DI set is placed by the builder as its passage
**and** each sub-question, so layout and scoring both de-duplicate; without that
a sub-question appeared and scored twice.

**Proctoring (4.4)** records fullscreen exit, tab hidden, window blur, copy and
paste through the student's session, only while the attempt is open and only
on a proctored attempt of a mock with proctoring on, and shows a banner that
says the test has not ended. `/admin/mocks/[id]` lists every attempt with its
logged events; phone attempts show as unproctored.

**Rescoring.** A key, option, type or marks change clears the score of every
submitted attempt that answered the question and writes one `rescore_events`
row, in the edit's transaction. The app recomputes: after the question save
(`after()`), when a result opens, and when a mock's attempts are listed.

**Not built:** 4.5, a scheduled close of abandoned attempts. A `pg_cron` job was
written and refused by the agent's permission classifier as unauthorised
persistence; it waits for the owner. Vercel Cron on Hobby runs once a day.
Meanwhile an expired attempt closes as the timer's, at its deadline, when its
student next opens it.

**Harness lessons.** `scripts/verify/test-engine-sit.mjs` drives everything as
no-JavaScript posts. Three false failures cost time, all the harness's own: it
must post what a browser posts (checked radios and typed values, not only hidden
fields -- otherwise pressing Submit "clears" a saved answer); React separates
adjacent text with `<!-- -->`, so strip it before matching; and `notFound()`
under a `loading.tsx` answers 200 with the not-found page. A server action
called from client code is posted with a `Next-Action` header whose id is read
from `.next/static/chunks`. Stopping the `next start` wrapper leaves node on the
port; stop the process that owns it.

### The process importer, 2026-09-20

Built on the owner's instruction, for the Client to review the same evening.
An admin builds an ARS process by hand today -- a round at a time, a question at
a time. That stays and is unchanged. Beside it there is now a second route: copy
a standard prompt into whatever model the admin already has, give it the
institution's admission-process document, and paste the answer back here.

**It is the mechanism the founder already agreed**, on 2026-09-16, for question
import: a standard prompt run in a model the Client already pays for, with the
output pasted into a parser here, rather than an API integration billed per
call. Pointing it at ARS processes needs no Google account, no LLM account, no
key in the application and no per-call cost -- all four of which the Client still
owes. Question import now uses the same mechanism (2026-09-21), so they no longer
block Phase 3 either.

Four decisions were taken with the owner **before** any code was written, and
three of them are not what would have been guessed:

- **One paste builds every round of one existing programme.** The programme
  itself is still created by hand.
- **A preview is shown and nothing is written until it is confirmed.** This is
  also what Annexure A asks of the question importer -- an admin reviews before
  anything lands.
- **An import REPLACES the programme's rounds.** Not appends. This was the
  owner's explicit choice against the recommendation, and it is why the
  destruction guards below exist rather than being optional polish.
- **A timed aptitude round becomes a placeholder** carrying its full
  specification -- sections, question count, duration, negative marking -- stored
  as an `offline` round with `config.pendingFeature = "test-engine"`. There is no
  question bank and no test engine, so a round that pretended otherwise would be
  a demonstration of something that does not exist.

**What protects a live process from a bad paste.** Replacing is the most
destructive control an admin has in this application, so:

- Reading a paste touches no table at all. Only confirming writes.
- Confirming **re-parses the pasted text on the server**. The preview travels to
  the browser and back, and a Server Action is a public endpoint, so treating
  the returned preview as the thing to insert would let a crafted post write any
  rounds it liked.
- The delete is **one statement**, so it is all or nothing. Both
  `ars_submissions.round_id` and `ars_attempt_grants.round_id` are ON DELETE
  RESTRICT, so if any single round has been answered the whole delete is refused
  and the process is left exactly as it was. Verified over HTTP: a student's
  submission was created, the import was attempted, and it was refused with the
  process intact.
- Two rounds sharing a name are caught **before** anything is deleted. The
  database would otherwise refuse the second insert for
  `ars_rounds_name_unique_per_course` after the old process had already gone.
- The remaining gap, stated rather than hidden: a delete and an insert cannot
  share a transaction over PostgREST. If the insert failed after the delete
  succeeded the programme would be left with no rounds. Everything is parsed and
  validated before the delete so that insert has nothing left to fail on, and
  the screen says plainly what happened and that pressing Create again fixes it.

**The parser is lenient about names and strict about values.** A model told to
emit `instructions` will emit `prompt` or `description`; told `questions` it will
emit `fields`; told `select` it will say `dropdown`. All of those are accepted,
because a wrong name is a synonym. A question type this platform cannot render is
refused rather than guessed at, because a wrong value is a broken round. Prose
and ``` fences around the JSON are stripped, since models wrap their answers more
often than not, and a half-copied answer is told it looks cut off rather than
told it contains no JSON.

**Keys are ours, never the model's.** A field key is what an answer is stored
under, so asking a language model for stable identifiers invites two questions
silently overwriting one another's answer. Labels come from the model; `toKey`
derives the keys, with the same collision handling the hand builder uses.

**The prompt is generated from the schema**, not typed out as a literal: it lists
the field types from `fieldTypes` and the page limit from `maxStepsPerForm`. A
prompt that drifts from the parser is worse than no prompt, because the model is
then told to produce something this platform will refuse and the admin is caught
between the two.

### The shell and the form re-skin, 2026-09-20

The owner asked for the look to match the Client's prototype, and for the
prototype's left panel to exist. Both are done for the shell and for the ARS
form; the per-screen pass over the remaining panels is not, and is still the
open item it was.

**Where the values came from.** The prototype's markup was extracted rather than
guessed at: its pages are gzipped blobs inside the export, and the shell's
measurements were read straight off the inline styles -- a 232px rail in ink
with cream text, a 64px white title bar, 32px content padding, group labels at
10px tracked to .09em, and an active navigation item filled gold with ink text.
They are tokens and classes here, not inline styles.

**Why the form looked broken.** `round-form.tsx` emitted bare `<label>` and
`<input>` siblings with no wrapper and no class at all, into a grid. So a
four-page application rendered as one run-on line of boxes with the labels
sitting between them. Every field is now one `.field` block, label above
control, in a grid that gives long answers and choice lists the whole row.
Nothing about the data changed; the markup had simply never been written.

**Three real defects the screenshots found**, none of which any test would have:

- **`button, input { font: inherit }` was missing `textarea` and `select`.** Form
  controls do not inherit the page font on their own, so every textarea in the
  application -- the essay box, the importer's paste box -- rendered in the
  browser's default monospace. Fixed for all of them at once. The prompt and
  paste boxes are deliberately put *back* to monospace through `.input--code`,
  because they hold a prompt and JSON.
- **The sidebar email had `text-overflow: ellipsis` and no `white-space:
  nowrap`,** so the ellipsis never fired and a long address wrapped to three
  lines inside a 232px rail.
- **A grid track of `minmax(16rem, 1fr)` cannot shrink below 16rem,** so on a
  phone the column kept its width and the page scrolled sideways.
  `minmax(min(16rem, 100%), 1fr)` fixes it.

**What the rail deliberately leaves out.** The prototype's rail also lists
Curriculums, Mock tests and Mock Analytics, and shows a "View as" role switcher.
The three screens are not built, so listing them would make a demonstration look
broken at the first click; the switcher is impersonation, appears nowhere in
Annexure A, and this file already records it as prototype scope not to absorb.

**`.role-layout`, `.role-header` and `.account-summary` are gone.** The new shell
replaced them and nothing referenced them afterwards. They were removed rather
than left behind, because dead CSS carrying a comment about where it is used is
worse than no CSS.

**Headings still resolve to Georgia.** Recoleta Bold is the design's heading face
and the Client has still not supplied the web licence and woff2, so this is as
close to the prototype as it can get until they do.

### The question bank, 2026-09-21

Phase 3 started on `feat/question-bank`. The owner approved the plan and
settled four decisions the same day, all of which shape the schema:

- **Questions stay editable, even after a mock using them has been attempted.**
  The student's review screen shows the question as it reads now. No locking,
  no version table. A changed key, option set or marks value is left to the
  contracted rescore in Phase 4. This **supersedes** the "publishing/version
  snapshots" mitigation in the Critical finding below. That finding now
  reduces to "rescore on every change that affects a score", which Phase 4 has
  to do anyway.
- **Sections are a fixed list per organisation**, on one admin screen
  (`question_sections`), so the analytics cannot split "QA" from "Quant".
  Topics stay free text, and `save_question` snaps each one to an existing
  spelling within the section.
- **Clause 3.15 images:** import is paste-a-prompt now. Images that a Google
  Doc import would have extracted are added in the review screen by upload or
  clipboard paste. That falls short of 3.15's "no manual re-uploading", so it
  **joins the clause 16.1 written amendment** with the report and the process
  importer. The prompt will carry `[[image-N]]` markers so that a Google Docs
  image fetch (a Google account only, no LLM) can be added later without
  redesign. `question_imports.source_type` already accepts `google_doc`.
- **Notation is plain text with Unicode** (½, x², √, ≤), line breaks kept. No
  KaTeX dependency. Anything that needs typesetting goes in as an image.

**How the answer key is kept from students (the Critical finding).** It is
not on the question row. `question_keys` holds `correct_answer` and
`solution` and has **no student policy at all**. Column grants could not do
this, because admins and students both connect as `authenticated`. Phase 4
adds a student read, and only after the student's own attempt is submitted.

**Every scored question has a valid key, enforced at commit.** A deferred
constraint trigger checks both tables, so a key naming a removed option is
refused. The only way to write a question is `public.save_question`, a
SECURITY INVOKER function, so RLS still decides. It exists because PostgREST
commits each request separately and the question and its key must commit
together. `public.approve_question_import` wraps it with the staging-row
update, so a refused approval leaves no question behind.

**Annexure A says "admins and mentors" author questions.** Mentors can write
questions and keys. Sections, imports, approval and hard deletes are
admin-only.

**The first three migrations**, applied 2026-09-21 with `supabase db push --linked` after a `--dry-run` listed exactly these three:
`20260921120000_question_bank` (sections, questions, keys, `save_question`),
`20260921120100_question_images_bucket` (private bucket, 5MiB, images only,
authors of the org by path, no student policy) and
`20260921120200_question_imports` (staging, admin-only, a decision is made
once, staged content immutable).

**Verified so far:**

- **Against the applied schema, 41 of 41.** `scripts/verify/question-bank.sql` re-run after the push, rolled back as always. RLS enabled and forced on all four tables, with INSERT and UPDATE policies as well as SELECT; the bucket is private and holds its 4 `storage.objects` policies. Security advisor: the same two pre-existing Auth warnings and nothing new. Types regenerated. Live counts unchanged: 5 profiles, 7 courses, 2 documents, 0 rows in every question table.
- **Before applying, a dry run, also 41 of 41.** `scripts/verify/question-bank.sql` and migrations 1
  and 3 were run in one transaction against the hosted project through
  `supabase db query --linked`, then rolled back. Afterwards
  `to_regclass('public.questions')` is null, so nothing persisted.
- **What the dry run proves:** every missing tag is refused; a scored question
  without a key is refused at commit; a key naming a missing option, two
  answers on a single-correct MCQ, and removing the keyed option are all
  refused; DI rules hold, and moving a stimulus moves its set. A student and a
  rival admin read 0 questions and 0 keys and cannot edit. A mentor authors
  but cannot approve an import, and the refused approval leaves no question.
  Double approval is refused with no duplicate created.
- **The bucket migration was not in the dry run.** The CLI connection cannot
  create `storage.objects` policies (see *Two operational facts worth
  keeping*). It mirrors the proven documents bucket, and its policies stay
  **unverified** until an HTTP upload exercises them in PR 2.
- **53 unit tests** for the numerical normaliser and the question validator,
  covering 0.5, 1/2, .50, 0.50, whitespace, tolerance, negatives, pasted minus
  signs, thousands commas and exact big-integer comparison. **288 tests in
  total**, typecheck and lint clean.

**PR 2, authoring, built 2026-09-21.** Routes: `/admin/questions`,
`/admin/questions/new`, `/admin/questions/[id]` and
`/admin/questions/sections`, plus mentor copies of the first three under
`/mentor/questions`. The admin and mentor copies share one loader
(`components/routes.tsx`); the base path comes from the signed-in role, never
from the request. The editor handles all four types:

- single- and multiple-correct MCQs, with blank option rows ignored and two
  spare rows after each save, since there is no "add" button without
  JavaScript;
- typed answers, one accepted form per line, with an optional tolerance;
- DI sets, where a sub-question's section is locked to its set's.

Topics autocomplete from existing ones. Archiving a set archives its
sub-questions too. The question list shows standalone questions and sets;
sub-questions are reached through their set. Both Question bank nav items are
added in `src/features/auth/components/app-nav.tsx` (another feature's file,
flagged for review). New CSS rules sit at the end of `src/app/globals.css`.

**Images** upload from the browser straight to `question-images` under the
author's own session, by file or by pasting into the dashed zone. The form
posts only paths. Editing still works without JavaScript; adding an image
does not, the same trade the document upload makes. An image removed before
saving stays in the bucket as an orphan. That is harmless, and nothing
cleans it up yet.

**A defect found while writing the harness, fixed forward in
`20260921140000`:** `save_question` snapped a topic to an existing spelling,
and when editing, that existing spelling was the question's own. So
correcting "linear equations" to "Linear equations" silently saved the old
spelling. The snap now skips the question being edited. Applied, and the SQL
probe re-run at 41/41.

**PR 2 verified, 36 of 36**, by `scripts/verify/question-bank-ui.mjs` against
a local production build and the hosted database. Every form is posted
without JavaScript, and rows are counted, not errors trusted. It proves:

- the four roles land where they should, and a mentor cannot reach sections;
- sections: add, a case-duplicate refused, a mentor's post writes nothing;
- every type saved with the key stored apart; an edit changes question and
  key in place; the topic snap works across authors;
- a missing topic is refused with the typing kept; an uncomparable TITA
  answer is refused;
- a crafted post moving a sub-question out of its set's section is refused
  by the database;
- a student gets 307 on both copies with none of the text, writes nothing by
  posting the action, and reads 0 questions and 0 keys through the API;
- another org's admin sees none of it in the list, by id, or through the key;
- archiving and restoring a set carries its sub-questions.

**The image bucket's Storage policies are now verified over HTTP**, which
the SQL probe could not do:

- admin and mentor uploads are accepted;
- refused: a student's upload, a rival admin's upload into org 1, an admin's
  upload into org 5, and badly shaped paths;
- a mentor reads an image; a student, the rival admin and an anonymous
  caller are refused;
- a saved image renders through a signed URL;
- an author's delete removes the object and a student's delete removes
  nothing.

Cleanup left the live counts at 0 question rows, 0 image objects, 5
profiles, 7 courses and 2 documents. The screens were also photographed and
reviewed at 1440px and at phone width. That review found two wording
defects, since fixed: placeholders that read as pre-filled values, and
"(tita)" in lower case.

**Two local traps from this session.** Stopping a background `npx next
start` stops the wrapper and can leave the node server running on its port.
The next start then fails with EADDRINUSE, and a harness run silently hits
the old build. Check the port's owning process before trusting a run.
Separately, older `next start` servers from earlier sessions were found on
ports 3000 and 3001, left running. A captured page showing only the loading
skeleton is streaming, not a bug: the content arrives in hidden chunks that
a script moves into place, so a script-stripped capture has to replay
`$RC`/`$RS` itself.

**PR 3, the question importer, built 2026-09-21.** No migration: the
staging table and `approve_question_import` came with PR 1.

- `/admin/questions/import` has three steps: copy the prompt, paste the
  model's answer, send it for review. A list of earlier imports sits below.
  `/admin/questions/import/[batch]` is the review.
- **Admin-only**, as the `question_imports` policies already are.
- **Reading a paste writes nothing.** Staging re-parses the pasted text on the
  server and writes the whole batch in one insert. Each entry becomes one
  `pending_review` row.
- **A DI set is staged as its passage plus one row per sub-question**, linked
  by `parsed.parentPosition`. A sub-question opens for approval only after its
  passage is approved. It then takes the passage's question as parent and the
  passage's section, whatever the post says.
- **The type comes from the staged row, never the form.**
- **Approval** runs the ordinary editor, pre-filled with the parsed question,
  against `approveImportAction`. That validates like the editor and calls
  `approve_question_import`, so the question, its key and the row's decision
  land in one transaction.
- **Reject** marks one row. **Discard** deletes what is not approved and keeps
  every approved row as the record of where a question came from.

**The parser** (`import-spec.ts`) is lenient about names and strict about
values, like the ARS importer, and reuses its `extractJsonBlock`:

- it accepts a bare list, prose and code fences;
- MCQ answers can be written as a letter, "(b)", "Option C", the option's own
  text (tried first) or a 1-based number;
- multi-answers can be written "A, C", "A and C", "AC" or as a list, and an
  MCQ given two answers becomes multiple correct, with a note saying so;
- TITA answers can be a number, a list, or joined by "or".

It never guesses:

- no marks is left blank, unless the admin gives default marks for the batch;
- no answer is flagged, not worked out;
- an unknown type is staged as unreadable;
- a section is matched only by exact name, ignoring case, so "Quant" against
  a list holding "QA" is left for the admin to choose.

A `[[figure]]` marker from the prompt is removed from the text and becomes a
note to paste the image in. That is the clause 3.15 compromise recorded above.
The prompt (`import-prompt.ts`) is built from the parser's limits, and a unit
test parses the prompt's own example, so the two cannot drift apart silently.

**The shared editor gained three props** (`action`, `hidden`, `submitLabel`)
and per-instance element ids, because the review page shows several editors
at once. PR 2's harness re-run after that change: 36/36.

**PR 3 verified, 25 of 25**, by `scripts/verify/question-import.mjs`, on
the dev server and again on a clean production build. Every refusal is proven
by counting rows. It proves:

- mentors and students are turned away;
- a paste in prose and a fence previews all seven entries, and reading writes
  nothing; a non-JSON paste is refused;
- a mentor posting the stage action stages nothing, and staging writes 7
  pending rows in one batch with nothing in the bank;
- default marks fill only where marks are missing; the essay is staged as
  unreadable and the unanswered MCQ carries its problem; the figure is flagged
  and its marker removed;
- a student and a mentor read 0 staged rows through the API;
- approval writes the question, its key and the reviewer stamp; a second
  approval is refused with no duplicate; a mentor's approve changes nothing;
- a crafted type is ignored; a sub-question is refused before its passage and
  joins the set in the set's section after it;
- reject, then a second reject refused; discard keeps all four approved rows.

342 unit tests in total (27 for the parser). The review screen was
photographed and reviewed.

**Not tested with a real Cospire document**, because none has been supplied.
Its parse quality depends on the model and the document, which is the
pulled-forward "run one real document" item the delivery plan commits to.

**PR 4, the mock builder, built 2026-09-21.** It adds `mocks`,
`mock_sections` and `mock_questions`, with one implicit untimed section for an
overall-only mock or fully timed sections whose durations add exactly to the
full duration. Settings cover negative marking and its question types, attempt
limit, mobile access and proctoring. The admin picker excludes archived
questions and adds a DI set whole to one section. RLS is admin-only on all
three tables; no mentor or student policy exists in Phase 3.

The three migrations are applied: `20260921150000_mock_builder`,
`20260921150100_save_mock_transaction` and the fix-forward
`20260921150200_fix_mock_structure_trigger_target`. The first database probe
found that the shared trigger read `mock_id` from a `mocks` row; its transaction
rolled back, the fix-forward migration corrected it, and the re-run passed 9/9.
HTTP verification passed 10/10 with real sessions and no-JavaScript form posts;
cleanup returned to 0 mocks, 0 mock sections, 0 mock questions, 0 questions and
5 profiles. The authoring regression remains 36/36. Typecheck, lint, 342 tests
and a clean production build pass.

### Word upload: pictures out, numbered markers in, 2026-09-23

*What to build next*, item 1, built on `feat/doc-import`. An admin opens a
`.docx`; its pictures go into the existing `question-images` bucket; the paper's
text comes back with `[[figure:N]]` where each one sat. The admin pastes that
text into any model with the existing prompt, pastes the JSON back, and each
marker is resolved to image N before the usual review and approval.

**No model call anywhere in it**, so it works whatever the Client decides about
the Gemini cost. **No migration**: the bucket and `questions.images` already
exist, and `source_type` stays `'paste'` because the JSON still arrives by paste
-- only the figures now come out of the document.

**Extraction runs in the browser, and that is the load-bearing decision.** Every
upload in this project goes from the browser straight to Storage under the
author's own session, so the Storage policies decide and no file passes through
the application server (operating manual §8). Sending a 12 MB Word file to a
Server Action instead would proxy media through a Vercel function, whose request
body is capped at 1 MB by default and 4.5 MB by the platform -- which is the High
finding about payload limits, met head on. Raising that cap would also have meant
editing `next.config.ts`, a human's call under §6.1. So the Word step needs
JavaScript, the same trade the image field and the document upload already make;
without it the paste box still works and there is simply no Word step.

**What is flagged rather than guessed at**, as the owner settled on 2026-09-23:
EMF and WMF drawings, native Word charts, embedded objects, formats the bucket
does not accept, and anything over 5 MB. Each is still *numbered*, so the marker
in the text keeps its meaning and the admin is told which numbers to paste in by
hand. An image inside an answer option is attached to the question and the option
is still flagged for retyping -- images attach to a question as a set, so an image
that belongs in one option cannot be shown in its place.

**Three defects the tests found, none of which a build would have caught:**

- A table nested inside a table cell came out empty. `row` was one variable
  rather than one per table, so an inner `</w:tr>` cleared the outer table's row
  and the whole outer table was lost.
- `fig` sat before `figure` in the marker alternation, so `[[figure:3]]` matched
  on `fig` and the trailing `[^\]]*` ate the number. The marker still vanished
  from the text, so the only symptom was a figure that never attached to
  anything. The alternation is now ordered longest-first, with a comment saying
  why it must stay that way.
- Text was being collected from between tags as well as from `<w:t>`. Word writes
  no whitespace between elements, but a file that has been through any other tool
  does, and every line would have arrived indented with the XML's own
  indentation.

**Verified 25 of 25** by `scripts/verify/docx-import.mjs` against a local
production build and the hosted database. It builds its own `.docx` with
`zipSync` rather than carrying a binary fixture, and that document is awkward on
purpose: two PNGs, an EMF, a native chart, a data table and a paragraph left in
with track changes on. It proves the markers are numbered in document order, the
table becomes a text table, the deleted paragraph is absent, the EMF and the
chart are flagged; that an admin's upload lands and a student's and a rival
organisation's are refused with zero objects created; that each marker resolves
to the picture it named; that **a crafted post naming org 5's path or a traversal
path attaches nothing**; that a missing figure is a note and not a problem, so the
question can still be approved; and that approval carries the picture onto
`questions.images` while a student, a rival admin and an anonymous caller are all
refused the object.

**What it does not prove, stated rather than implied:** the React click handler
that joins the browser half to the server half. There is no browser automation in
this repository, so the harness imports the *real* `readDocx` -- through a
six-line `module.registerHooks` resolver that adds the `.ts` the application's
imports leave off -- and uploads byte-identically to the browser, then drives
everything downstream over HTTP. A harness that reimplemented the extraction
would prove only that the copy agrees with itself.

**398 unit tests**, up from 354. Typecheck, lint and a clean production build,
run in the `Cospire-doc-import` worktree so the dev server on port 3000 was never
touched.

### The Gemini path, and automatic routing, 2026-09-23

*What to build next*, item 2, built on the same branch as item 1 rather than
stacked behind it. **The owner reported that the Client has agreed the cost**,
which cleared the only blocker recorded against it.

**The routing the owner specified.** When a `.docx` is opened, the platform looks
at whether it has pictures and chooses:

- **No pictures**: the prompt to copy, exactly as before. Text costs nothing to
  paste, so there is nothing to pay a model for.
- **Pictures**: the platform sends the prepared text *and the pictures* to Gemini
  and places each figure itself.

The routing is automatic; the sending is one click. An API call spends the
Client's money, so it is not made merely because a file was selected.

**Why the text and the pictures, rather than the file.** Sending the whole
document would put the model back to guessing which question each picture
belongs to. The extracted text already carries `[[figure:N]]` exactly where each
picture sat, so the model only has to leave the markers alone and the platform
places them deterministically. Sending the pictures as well -- the owner's choice
of the three options put to them -- means the model can still read a scanned
table or an equation that exists only inside a picture.

**Where the answer lands.** In the same box the manual paste fills. Preview,
staging, review and approval are the code that already existed and was already
verified; this adds a way of filling that box, not a second pipeline. The admin
can also edit what Gemini returned before sending it on.

**The key is passed in, never read in `gemini.ts`.** `GEMINI_API_KEY` is read
only by the `"use server"` action, which cannot reach a client bundle. Keeping
`process.env` out of the module means there is no secret in it to leak even if it
were imported somewhere careless, and it leaves the module pure enough to test
without a running server. A unit test asserts the module's own source contains no
`process.env`, comments excluded. The alternative -- `import "server-only"` --
would have needed a `vitest.config.mts` alias, and config files are a human's
call under operating manual §6.1.

**Three things the module exists to get right**, each of which costs money or
accuracy otherwise: thinking is turned off (`thinkingBudget: 0`, because thinking
bills as output and the recorded probe spent 189 thinking tokens to answer in
14); the answer shape is forced by `responseSchema`, though it is still handed to
`parseImportedQuestions` afterwards, because a schema constrains shape and says
nothing about whether an answer key is right; and 503 is retried four times with
backoff, because it is the normal failure rather than the rare one.

**The schema is deliberately flat.** Gemini's schema has no union type, so
`answer` is always a string. The model is told to write "A, C" for two correct
options and "0.5 or 1/2" for two accepted typed answers -- both spellings the
parser already reads, so nothing new had to understand them.

**415 unit tests**, up from 398, seventeen of them for the Gemini client against
a stubbed `fetch`. Typecheck, lint and a clean production build.

**The live round trip is UNVERIFIED, and this is the honest state.** Every Gemini
model on the Client's key answered `503 UNAVAILABLE` for the whole session --
four retries over 27 seconds, and repeated attempts over an hour. The key itself
is valid: `GET /v1beta/models` returns 200 and lists 42 models, and a successful
call on this key is recorded earlier the same day. So this is a Google-side
outage rather than a configuration fault, and `scripts/verify/gemini-import.mjs`
is written to say so rather than to fail. What that outage did prove, as a check
of its own, is that an unavailable model reaches the admin as a sentence they can
act on rather than as an exception.

**The key is in nothing the browser is served**, checked on 2026-09-24 against a
local production build: none of the seven `_next/static` chunks contains the key
value. That was the other thing the script could not settle on its first run.

**Run `node --env-file=.env.local scripts/verify/gemini-import.mjs` when the API
is back.** That is the one outstanding verification, and the one thing between
this and a finished item 2. Re-checked on 2026-09-24, more than two hours after
the first attempt: still 503.

key, **only for mock ids taken from attempts their own session returned**. This
text contracts in `scripts/verify/` were kept. **Not verified:** any
always read through the signed-in user's own session, so RLS alone decides whose
Nav items were added for all three roles (array items only in `app-nav.tsx`).
route photographed at 1440px from a local production build against the hosted
bounded reads are argued, not measured.
could measure. The arithmetic is pure (`src/features/analytics/aggregate.ts`) and
`question_sections` for sections of questions they reach.
student home, ARS and documents screens photographed and render sensibly.
`?type=` links); documents and report templates as filtered tables with the
actions and a guide (the prototype's totals row left out: nothing counts
interaction in a real browser (clicks, JavaScript-on forms, pending labels),
attempts. The first run leaked one throwaway admin (the mentor assignment's
database with throwaway accounts (deleted afterwards, profile count back to
data comes back. The paper's structure and tags are different: a student cannot
not-found or an empty list, and an assigned mentor sees only their student's
Visual only: no query, Server Action, validation, RLS, route or data shape
`assigned_by` does not cascade); it was deleted by hand and the cleanup now
baseline.
description, actions and back link passed to `RoleShell`. `ShellSkeleton`
was not used; the list pages use the prototype's headings and ledes.
port 3060 and the hosted database, **46/46**. Two students sit two mocks through
scroll sideways after a fix (hidden header labels were escaping the table
scroll box; `.table-scroll` is now positioned). The phone check found that
marks, never a body, option, key or anyone's answer -- is read with the server
screen is compared with values worked out by hand in the script: scores 5, 2, 12
For those two roles the paper -- titles, placement, section, topic, difficulty,
topic as it does in the score. Time per question is not recorded anywhere, so
paper is read through the admin's own session. A reviewer who would rather have
prototype's line icons, a breadcrumb title bar, and the page heading in the
another student, an unassigned mentor and another organisation's admin get
`mock_questions` for mocks an assigned student has sat, and a student read on
process page with numbered round rows beside an at-a-glance rail; question
content area under a rust section eyebrow (read from the path by `PageEyebrow`
bank filter bar, tagged table and new-question type tabs (the existing
none of the `scripts/verify/` suites was re-run against this branch.
none is shown.
removes the assignment first. The second run was 46/46 with counts back to
(`mock-editor.tsx`, `mock-routes.tsx`, `mocks/[id]/page.tsx`, owned by
helpers live in `src/features/auth/components/` (`icon.tsx`,
follow-up for that branch.
pull request.
cell beside the printed number. The bar is `aria-hidden`; the number is what is
unit tested.
Built on `feat/admin-ui` in `C:\Cospire\Cospire-admin-ui` to the prototype in
migration applied by hand before any screen worked, for no difference a user
engine) does **not** link to the new breakdown yet; one link there is a small
pages are in-page anchors, so nothing needs JavaScript. Prototype sample data
bug; the desktop shots found three spacing bugs, all fixed. Mentor and
questions answered correctly, with an unanswered question counting against the
question 67%/0%, 67%/33% and 33%/67%; the DI passage not counted. Refusals:
`person-cell.tsx`) for a human to promote. The mock builder
operating manual section 1.4 makes mandatory, not the mock section. A DI passage
them); users as a people table; programmes and ARS processes as cards; ARS
*Section* is the question's bank section (`question_sections.name`), the tag
create forms below; workspace-styled error and 404 states. Tabs on record
`feat/test-engine`) was not edited and is styled by CSS only.
The student result page (`src/app/student/attempts/[id]`, owned by the test
the deployed URL, because the branch is unmerged. Scale was not load-tested; the
the app's own start and submit (so the app scores them), answers written through
The `ars-scheduling.mjs` CSS contract (`minmax(11rem` in `.field-row`) and the
radius, tinted tags and notices). The shell now has a grouped rail with the
order; average 6.33, median 5, top 12; the four distribution buckets; per
a deployed or preview URL, the round preview and import review with data, and
and 3; by-section, by-topic and by-difficulty rows; the trend; weakest-topic
each student's own session, one sitting from a phone. Every number on every
draws the same chrome and heading. Screens: overview as section cards, quick
toasts. On a phone the rail stays the existing horizontal strip.
Phase 4 step 5, on `feat/analytics`, branched from `feat/test-engine` at
changed, and no dependency, config or migration was added.
analytics, "View as" switcher and JavaScript-only dialogs, drawer menu and
read.
read `question_sections`, and a mentor cannot read `mocks` or `mock_questions`.
`package.json`, which is a human's call, so each chart is a bar inside a table
`5a9aafa` because it reads the attempt tables that branch adds. Not merged, no
| `/student/analytics` | Mocks submitted, questions attempted, correct, overall accuracy; the score trend (each mock's attempts in order, score and share of full marks); the five weakest topics |
| `/student/analytics/attempts/[id]` | One attempt: score of full marks, attempted, correct, wrong, not answered, accuracy; then by section, by topic, by difficulty |
| `/mentor/analytics` | The assigned students' submitted attempts, paged, with scores |
| `/mentor/analytics/attempts/[id]` | One attempt's breakdown, read-only |
| `/admin/analytics` | Mocks (submitted attempts, students, average) and students (submitted attempts), each paged 25 at a time |
| `/admin/analytics/mocks/[id]` | Attempts, students, average, median, top score, proctored and unproctored counts; the score distribution in equal buckets; by section, topic, difficulty across every attempt; per question, the share right and the share left unanswered; every attempt, linking to its breakdown |
| `/admin/analytics/students/[id]` | The student's overview, as the student sees it |
| `/admin/analytics/attempts/[id]` | One attempt's breakdown, naming the student |
**Why no migration.** The plan says "analytics as SQL aggregates". At clause
**Who sees what, and the one server-key read.** Attempts and responses are
**What changed.** Tokens re-tuned (12% ink line, slate muted text, 11px card
**Verified.** Typecheck, lint, 469/469 tests, production build. Every admin
**Verified.** `scripts/verify/analytics.mjs` against a local production build on
**Shared and cross-feature files.** `src/shared/**` was not touched. New
**Screens.** Eight routes, each with its own `loading.tsx`:
RLS decide this too needs one additive migration: a mentor read on `mocks` and
| Route | What it shows |
**Not verified.** Nothing in a browser: the pages were read as HTML, not looked
**Not built, on purpose:** the prototype's curriculum builder, mock delivery,
**Definitions.** *Accuracy* is correct out of attempted, as CAT reports it.
**Charts are plain HTML.** Recharts is named in the stack but is not in
3.1's scale a mock's responses are at most tens of thousands of small rows, read
`../design-previews/admin-workspace.html` (sources `../tmp/admin-prototype/`).
|---|---|
at, so layout at phone width and the look of the bars are unchecked. Nothing on
5), and ten screens at 390px with the document scroll width measured: none
### The admin workspace re-skin, 2026-09-27
### Analytics, 2026-09-27
is the pattern the test engine already uses to sign question images. An admin's
in pages of 1,000 by indexed columns; a SQL function would have needed a
is not a question; its sub-questions are. *Weakest topics* rank by the share of
in `app-nav.tsx`, so page and skeleton cannot disagree), with an optional


### Mocks built from documents that quote question IDs, 2026-09-26

Item 3 of *What to build next*, on `feat/mock-docs`, built to the design of
2026-09-22 in `meetings.md` rather than to a fresh one. **No migration**, and no
model call anywhere in it.

**The ID is a rendering of `questions.id`, not a new column.** It is a `bigint`
identity: the database issues it, never reuses it, and two admins importing at
once cannot collide, which is what made the founder's worry about a shared
allocation chat unnecessary. `src/features/question-bank/question-id.ts` formats
it as `Q` plus five digits and parses `Q42`, `q00042` and `Q-00042` as the same
question. It deliberately **refuses a bare `42`**: in a mock document a bare
number is a duration or a count, and in bank search it is a number inside a
question's own text. An id past `Number.MAX_SAFE_INTEGER` is refused rather than
silently rounded.

**Getting the IDs out.** The bank shows each question's ID in its own column, and
a copy box under the list holds every ID behind the *current filter* -- not just
the current page -- so "all hard DILR questions" is one copy. That query is
bounded at 2,000 and **says when it has hit the bound**, because an unbounded id
query is the screen that is fine at 500 questions and dies at 50,000, and a
silent truncation would build a mock quietly missing the rest. The end of an
import lists the IDs it created in the paper's order. A DI set appears once, as
its passage, which is the ID that brings the whole set into a mock. The copy
button is the only part needing JavaScript; the box itself can be selected and
copied, which is what the Client does out of a Google Doc today.

**The document is parsed directly.** `mock-document.ts` reads the fixed template
-- `Mock:`, `Duration:`, `Negative marking:`, `Attempts:`, `Allow mobile:`,
`Proctoring:`, then `Section: VARC | 40` lines with ID lists under them. It is
lenient about how a setting is written and strict about what it means, the same
bargain `import-spec.ts` makes: blank lines and rules of dashes are ignored,
labels are read in any case, `40 minutes` is 40, and `tita` is accepted as the
Client's own word for a numerical answer. Defaults match the builder's own
(one attempt, phones allowed, proctoring off, no penalty), and a penalty with no
types named takes real CAT's `{mcq, mcq_multi}` -- which the database also
requires, since it refuses a penalty with an empty type list.

**Every refusal carries its line number**, because "an ID does not exist" is
useless against a 60-line document: an unknown label, a setting written below the
first section or given twice, IDs above the first section, a section with no IDs,
two sections with one name, a malformed ID, the same question twice, minutes that
do not add up, and anything outside the builder's own limits. What the parser
cannot know is settled in `queries/resolve-mock-document.ts` against the bank: an
ID that names nothing (which is also what another organisation's ID reads as,
because `questions_select_author` scopes the query and nothing here re-implements
that scope), an archived question, a DI child's own ID -- answered by naming the
set's ID -- and a DI set with no sub-questions yet.

**One thing the first draft got wrong and the tests caught.** A refused section
line used to cascade: its questions then "came before the first Section line" and
its minutes no longer added up, so one typo produced three complaints, two of
them derived. A rejected section is now kept in place and excluded from the later
checks, and the timing arithmetic is skipped entirely while any section line is
still broken.

**It is all or nothing, and the preview writes nothing.** Reading a paste
resolves and shows the mock; confirming **re-reads the pasted document on the
server** rather than trusting the preview the browser posts back, because a
Server Action is a public endpoint. The confirm ends in the existing
`public.save_mock`, so there is no new write path, no new policy and no
migration, and every structural rule the builder is already held to is enforced
by the same deferred trigger. The result opens in the ordinary mock editor.

Where it lives: `/admin/mocks/import`, with its own `loading.tsx`, reached from a
second button on the mocks list.

**Verified 29 of 29** by `scripts/verify/mock-document.mjs` against a local
production build on port 3020 and the hosted database, with real session cookies
and every form posted through the no-JavaScript path. Each of the ten refusals is
proven by **counting mock rows before and after**, never by the absence of an
error. Cleanup returned the live counts to baseline: 0 mocks, 0 mock sections, 0
mock questions, 0 questions, 0 question keys, 0 staged imports, 1 question
section (id 39, pre-existing), 5 profiles, 8 courses, 2 documents.

**Two things the harness had to learn, both already recorded here and both hit
again.** The service key cannot write `questions` rows, so the archived-question
check archives through the admin's own session and asserts one row changed.
And a staged import row **cannot be seeded as approved at all**:
`private.guard_question_import_write()` forces every insert to `pending_review`
with no question and no reviewer, so an approved row exists only by being
decided. The first attempt seeded one with the service key, the row landed
pending, and the screen honestly reported 0 approved -- the check failed for the
right reason. It now inserts and then decides, through the admin's session.

**Not verified:** nothing has been driven against the deployed URL, because the
branch is not merged and preview deployments do not work (see *Active work* in
`CONTEXT.md`). Nobody has looked at the screen in a browser, so its layout is
unreviewed. And no real Cospire mock document has been through it, because none
has been supplied -- the same outstanding item as for the question importer.

### The harness that went stale in one rewording, 2026-09-25

PR #58 merged as `b2a4fb8` and `scripts/verify/docx-import.mjs` was re-run
against the deployed URL, as every feature here is. **24 of 25**, and the one
failure was the harness rather than the product: it asserted that the import
screen contained the words "open a Word file", and the step-1 heading had been
reworded to "open the Word file" when the screen was restructured for the Gemini
path in the same branch.

Two things worth keeping from it:

- **Assert on what a screen does, not on what it says.** The assertion now looks
  for `accept=".docx` -- the file input really offering a Word file -- which
  survives any amount of rewording and fails only if the control disappears.
  Prose in an assertion is a trap that springs later, on someone else.
- **Nothing would have caught this earlier.** CI never runs anything in
  `scripts/verify/`, and the second half of that branch re-ran only the new
  Gemini script, not the older Word one. **When a branch changes a screen, re-run
  every harness that touches that screen, not just the one written for the new
  work.** The failure was harmless here because the harness was run before
  anyone relied on it; the next one might not be.

Re-run after the fix: **25 of 25 against `https://cospire-roan.vercel.app`**,
live counts back to baseline.

### The 503 that was a billing checkbox, 2026-09-25

For three days every Gemini model on the Client's key answered
`503 UNAVAILABLE / "This model is currently experiencing high demand"`. It was
recorded here as a Google-side outage, and that was **wrong**.

Bursting the endpoint until it named its own quota settled it:

```
quotaMetric: generativelanguage.googleapis.com/generate_content_free_tier_requests
quotaId:     GenerateRequestsPerMinutePerProjectPerModel-FreeTier
quotaValue:  5
```

**The Google Cloud project behind the key has no billing enabled.** An unbilled
project is served on leftover capacity: it gets five requests a minute, and
whenever there is no spare capacity it is handed a 503 whose wording describes
Google's supply rather than the caller's account. One burst of seven calls
returned four 200s, one 429 and two 503s -- intermittent, not an outage, and
`status.cloud.google.com` lists no matching incident.

Three things worth keeping:

- **A 503 can be a billing problem wearing an outage's clothes.** The tells are
  429s interleaved with the 503s, and the quota metric naming `free_tier`. A
  genuinely bad key gives 400 or 403; a restricted key gives 403 with
  `API_KEY_*_BLOCKED`; a disabled API gives 403 `SERVICE_DISABLED`. None of those
  appeared.
- **`serviceTier: "standard"` does not mean paid.** Successful free-tier calls
  report `standard` in both the body and the `x-gemini-service-tier` header,
  while 429s from the same minute cite the free-tier quota. The earlier note that
  a 2026-09-23 success proved paid tier was reading the wrong field.
- **A new API key would have fixed nothing.** The key authenticates, lists models
  and generates content several times a minute. The fault is the project's
  billing, not the credential, so the key stays as it is.

**The fix is Cospire's to make**: link a billing account to the project that owns
the key, which `aistudio.google.com/apikey` names. Verify it by forcing a 429 and
reading the quota metric -- it must say `paid_tier`. The absence of 503s is not
proof, because 503s come and go by luck.

### A second provider, for testing only, 2026-09-25

Because the paid path could not be exercised, the model call was made
provider-agnostic. `MODEL_BASE_URL` switches the import to anything speaking the
OpenAI chat-completions shape -- Groq, OpenRouter, Mistral, Together -- and
leaving it unset keeps Gemini exactly as it was.

**It exists for testing and for nothing else, and that is a confidentiality rule
rather than a preference.** Free usage is free because the provider may train on
what it is given, and clause 13.1 makes the Client's content confidential. A real
Cospire question paper goes through the paid Gemini path or through no API at
all. The rule is written at the top of `model-call.ts`, where anyone adding a
third provider will read it, because no amount of configuration can enforce what
is *sent*.

What is shared, so the two cannot drift: the instruction, the figure order, the
limits, the retry policy and the failure wording, all in `model-call.ts`. What
stays provider-specific: Gemini's `responseSchema` and `thinkingBudget: 0`, which
the other providers do not have, and the OpenAI path's `json_object`, which they
all honour. A test asserts both providers send byte-identical instructions.

**430 unit tests**, up from 415. **The OpenAI-compatible round trip is
UNVERIFIED**: no free-tier key was available to this session. What *is* proven is
the dispatch -- pointing `MODEL_BASE_URL` at an unreachable host routes to the new
path and reports the configured provider's name rather than Gemini's.

### Where the 1.3 seconds actually goes, 2026-09-21

The owner reported the platform feeling slow and unresponsive: a click on a nav
item produced nothing for about a second, which reads as an unregistered click,
so the natural response is to click again. Measured before changing anything,
four requests per page, median:

| Page | Local production build | Deployed (Vercel) |
|---|---|---|
| `/login` (no data) | 43ms | 294ms |
| `/admin` | 113ms | 1,520ms |
| `/admin/users` | 278ms | 1,783ms |
| `/admin/ars` | 186ms | 1,718ms |

**The application is not slow.** It answers in 113-278ms *including every
database query*. The missing 1.2-1.5 seconds is the hosting: Vercel is in `bom1`
and Supabase is in Mumbai, so it is not a region mismatch, and the variance
(541ms to 3,659ms on the same URL) is the signature of cold starts on the
**Hobby** tier. Vercel Pro is already owed for the commercial-use clause; it is
also the fix for this number, and nothing in the repository will move it much.

Measured rather than assumed on the way: token verification is **not** a cost.
The project already uses asymmetric ES256 signing keys, so `getClaims()` checks
the signature locally in 2-5ms after the first call, and every page's queries
already run through `Promise.all` where they can.

**So the work was perceived speed, which is the part we control.** Sixteen
`loading.tsx` files, each drawing the real chrome and a skeleton shaped like
that route -- a table page shimmers as a table, a form page as fields. They also
switch link prefetching back on: Next only prefetches a dynamic route's loading
boundary, so with no loading file there was nothing to prefetch. A prefetched
skeleton now arrives in 23-157ms, which is what makes the click feel instant.

**Two consequences of streaming, both found by the harnesses rather than by
reading.** A `loading.tsx` sends headers before the page runs, so:

- **`notFound()` can no longer set the status.** An unassigned mentor opening
  another mentor's submission gets **200 with the not-found page** rather than a
  404. Checked directly against a submission carrying a known string: the
  unassigned mentor's response contains none of it and the assigned mentor's
  contains all of it, so nothing is disclosed. The gate now asserts on the
  content instead of the status, which is the property that was always meant.
- **`redirect()` degraded to a script**, and that one was a real defect. A
  signed-in student pointed at an admin URL received 200, a skeleton, and a
  redirect delivered by JavaScript -- so with scripting off they would have
  watched an admin skeleton shimmer for ever. **Role guards moved into
  `src/app/{admin,mentor,student}/layout.tsx`**, which render outside their
  segment's Suspense boundary and therefore still return a real 307. Verified:
  307 to `/student`, no redirect in the body.

That second one is why `getSessionState` is wrapped in React's per-request
`cache`. The layout and the page both call `requireRole` now, and without the
cache every screen would quietly pay for two token verifications and two profile
queries.

### Programmes and ARS split apart, 2026-09-20

A learning programme and an admission-readiness process had been the same
`courses` row since Phase 5a step 1, distinguished only by whether anyone had
hung ARS rounds off it. So the Programmes list showed processes, the ARS list
showed programmes, and the owner reported exactly that.

**One column, not two tables.** `courses.kind` is `programme` or `ars_process`.
Splitting the table would have meant rewriting the composite foreign key every
round hangs from, every policy that reaches through it, and every grant -- for a
distinction one word wide. The column is additive with a default, so it could
not break the deployed code in the gap between applying it and merging.

**The backfill rule, and the reason there is a way to undo it.** A course with
ARS rounds became a process; everything else stayed a programme. That is the
only rule true of the data as it stands, and it is stated as a rule rather than
a list of ids so it reproduces on any rebuild -- clause 3.9. It moved "Ashoka"
into ARS on the strength of one round called "ARS Template", which may or may
not be what the owner wants. **So a course can be moved between the sections**,
because a classification you cannot change is the same dead end as a list with
no way in.

**What each section can now do on its own.** ARS creates its own processes and
grants its own students. Before this it could do neither: its empty state read
"Create a programme first", and granting existed on exactly one screen in the
other section. That is why the first attempt at this -- replacing
`/admin/courses` with a static placeholder -- would have closed the flow
completely, with no way to create a process and no way to put a student on one.
The order matters: **make ARS self-sufficient first, reduce Programmes second.**

**Programmes keeps its list.** It carries the two placeholder cards the owner
asked for -- aptitude preparation and video curriculums, both marked *Not built
yet* -- above the real programme list, rather than instead of it. A purely
static page would have orphaned "Ashoka", "Mesa" and the two aptitude-prep rows:
still in the database, reachable from no screen.

**`kind` decides both the data and the destination**, so the two cannot drift.
It travels with every post as a closed set mapped to a literal path -- a form
may say which of two sections it belongs to and nothing more -- which is the
same open-redirect reasoning as `buildUsersHref` and `buildRoundsHref`.

**Two defects the verification found**, neither visible to typecheck, lint, 230
tests or a production build:

- **`createCourseAction` read `kind` for the redirect and never wrote it to the
  insert.** So every process created from the ARS screen was filed as a
  programme -- the exact conflation the column exists to end -- and the admin
  landed in ARS looking at a row that was not there. The redirect was right and
  the data was wrong, which is the hardest pairing to spot by eye.
- **A check that proved nothing.** "The student sees the process they were
  granted" passed against a process with no rounds, where there was nothing to
  see either way. It now creates a round first, so granting through ARS is shown
  to give real access rather than merely not erroring.

### The Phase 5a exit gate, closed 2026-09-20

Every piece of ARS had been verified on its own -- uploads 10/10, the importer
35/35, the report 17/17 and 12/12, scheduling 15/15 -- and the sentence the
phase is judged by had never been run as one sequence. "ARS works" was an
inference from parts. `scripts/verify/ars-gate.mjs` is that sequence, and it
passes **28 of 28 against `https://cospire-roan.vercel.app`**.

**One word of the gate has moved, and the script says so.** "Writes feedback"
was written when `ars_feedback` hung one row off one submission. The 2026-09-16
meeting replaced that with a report belonging to a whole process, so the mentor
step here is the review transition that releases the student's view; the
report's own path stays covered by `ars-report.sql` and `ars-report-ui.mjs`.
Recorded rather than quietly reinterpreted.

**What it drives, in order:** a programme with all four round shapes; the
student's process list; a written answer handed in and stamped by the server; an
upload into the student's own private folder, attached to a draft and handed in;
a two-page form saving page one as a draft and handing in on page two with both
pages' answers intact; the assigned mentor's queue showing all three; the mentor
opening one and reading it; the review transition stamping who and when; the
student seeing it reviewed; the mentor recording the off-platform round; and the
process run stamping itself complete.

**What it refuses**, which is the half that matters: a second student **holding
the same programme** sees none of the first student's submissions -- a student
without the grant would prove much less -- an unassigned mentor sees none of
them and gets a 404 opening one directly, and both are refused the uploaded file
**at its Storage path**, while the owning student and the assigned mentor can
read it. Row counts are asserted rather than the absence of an error, which is
the shape this project has been caught by twice.

**Two things the gate found on its first run.**

- **A file round cannot be handed in through the form alone.** `saveAnswers`
  skips file fields, because a plain post carries no bytes, so a required upload
  reads as missing until the upload action has attached it to a draft. The draft
  is created by that action, not by the form. The harness now does what the
  browser does. Not a defect -- but it means the file round has exactly one
  working order, and anything that changes `getOrCreateDraft` will break it
  silently.
- **The teardown leaked one profile per run.** `mentor_assignments.assigned_by`
  is ON DELETE RESTRICT, and the accounts were deleted in creation order, so the
  admin was removed while its own assignment still referenced it. The Auth API
  reports that in a return value the script was not reading, so it failed
  silently and the live profile count climbed 5, 6, 7 across runs. Assignments
  are now all deleted first and the delete result is checked. **The count in the
  cleanup line is the only thing that caught it.**

### The context gate's own blind spot, found 2026-09-10

Merging the ARS rounds pull request left three statements in this file
describing it as unmerged, and **`check-context.mjs` passed anyway**. The claim
read, with the number written here as `#N` for the reason given below:

```
...ARS rounds, is in **PR #N**,
open -- see *Phase 5a progress*.
```

The check tested only the line carrying the number, and the word making the
claim had wrapped onto the next one. Two of the three misses were the phrase
"awaiting review", which was not in its vocabulary at all.

Both are fixed. The check now unwraps the paragraph and then cuts back to the
**sentence** holding the mention, and "awaiting review" and "in review" count as
open claims.

Sentence scope rather than paragraph scope is deliberate, and the first attempt
got it wrong: scanning the whole paragraph convicted the older pull request of
the newer one's word, because "step 2 is in the open one" and "step 1 merged in
the other" sit in the same paragraph and always will.

**This section deliberately avoids writing the literal `PR #<number>` token.**
A document that discusses staleness trips a staleness detector, and the first
draft of this very passage failed the check four times over. Given the choice
between an exemption mechanism and writing "the ARS rounds pull request", the
prose gives way: an escape hatch in the check is a hole someone will later use
to silence a real finding.

The rule this leaves behind: **a safety net that reads one line is defeated by a
line break**, and prose in this file wraps at 80 characters everywhere. A missed
staleness is worse than a false positive here, because the whole point is that
nobody has to remember.

### The design integration, 2026-09-10

The Client supplied a visual prototype, and it was integrated **before** the
remaining features rather than after. The reasoning: there are 13 routes today
and Phase 4 alone will add the most complex UI in the product, so building those
against scaffolding and re-skinning later means building them twice, the second
time under deadline. Week 3 was also blocked on VdoCipher, so the foundation pass
filled a gap rather than displacing feature work.

**Nothing in the prototype was copied.** It is a visual-builder export: React 18
UMD from unpkg, assets base64-encoded into a manifest, markup escaped inside a
template string, and -- decisively -- **423 inline `style` attributes and zero CSS
classes**. There was no stylesheet to import and no component to reuse. The design
was read instead: token values were derived by counting what the prototype
actually uses, which is why the token set is deliberately small.

Full detail, including the extracted palette, is in `design/README.md`.

### Three things the Client should decide

None block the build. All three would be worse discovered late.

- **The heading font is not available.** Every heading in the design is Recoleta
  Bold, a licensed face whose files are absent from the export -- the prototype
  itself falls back to a system serif. The Client holds a licence and will supply
  the files. Until then `--font-serif` resolves to Georgia. **Weight 700 only** is
  needed; all thirty heading usages are Bold. It must be a *web* kit: a desktop
  or OTF licence does not permit `@font-face` embedding.

- **The type scale is small.** The prototype's body copy is 13px and its largest
  heading 24px -- a dense admin-tool scale. It has been applied faithfully rather
  than quietly enlarged, but 13px on a phone is a legibility question, and this
  is a student-facing product. The Client should answer it deliberately.

- **The prototype shows scope the agreement does not cover.** A **study streak**
  counter, **"mocks attempted" / "average score"** dashboard statistics, and a
  **"View as"** role switcher, which is impersonation. None appear in Annexure A.
  Build the design's look without absorbing its scope: each is a clause 12 change
  request if wanted, and none should arrive silently because it was in a picture.

### The NULL that passed a CHECK, 2026-09-10

`ars_rounds_form_has_fields` was written to stop a `form` round being created
with no questions, since that renders a page asking the student to submit
nothing. It read:

```sql
check (
  submission_mode <> 'form'
  or (
    jsonb_typeof(config -> 'fields') = 'array'
    and jsonb_array_length(config -> 'fields') > 0
  )
)
```

A `form` round carrying `{"prompt":"..."}` and **no `fields` key at all** was
accepted. `config -> 'fields'` is SQL NULL when the key is absent, so
`jsonb_typeof(NULL)` is NULL, `NULL = 'array'` is NULL, the AND is NULL, and
`false or NULL` is NULL -- and **a CHECK constraint passes when its expression is
NULL.** Only `false` rejects a row.

What made it easy to miss: `{"fields": []}` *was* refused correctly. The case
anyone thinks to test evaluates to a real `false`; the case nobody types
evaluates to NULL.

The rule worth carrying: **every CHECK over a nullable expression needs its NULL
case decided on purpose.** `... IS TRUE` collapses NULL to false, which is what a
constraint almost always wants.

Fixed forward in `20260910144803` rather than by editing `20260910144415`, which
was already applied and recorded -- editing it would have left a file that never
runs again and a database that disagrees with it.

### Two mistakes from 2026-09-10, both worth keeping

Neither cost anything. Both are the kind that would have.

**A verification probe gave a false pass.** The check that a student cannot grant
themselves a programme was written as `INSERT ... SELECT`, and under the student's
own RLS the SELECT matched zero rows — so it inserted nothing, raised nothing, and
reported "ALLOWED", which read as a policy hole. Re-run with a literal
`resource_id` and a row count, the write is correctly refused.

This is the same shape as the upsert bug in the documents slice: **the absence of
an error is not evidence of an effect.** Any probe asserting that a write was
refused must count rows, and must not let RLS on the *read* side of the statement
do the work.

**The CI context gate was run at the wrong moment.** `check-context.mjs` passed
locally, then failed on the branch that introduced it, because it was run *before*
committing — while "Last updated" was still true. The commit is what made the
header stale. **Run it after the commit, not before.**

### The teardown near-miss, 2026-09-08

Worth keeping visible, because the failure mode is one this project will meet
again.

`scripts/verify/teardown.mjs` deleted every row in `documents`, every
`content_access` row with `resource_type = 'document'`, and every corresponding
Storage object. It never filtered to the run that created them.

That was **indistinguishable from correct** when it was written. The 2026-09-02
baseline held zero documents and zero grants, so "delete everything" and "delete
what I made" described the same set. It silently became a data-loss bug on
2026-09-03, when the owner uploaded two real PDFs through the console — the very
run that confirmed the viewer renders in a browser.

Nothing failed, nothing warned, and the README instructed the operator to run it
every time. It was caught only by reading the script before running it and
noticing the live counts no longer matched the baseline the file recorded.

Two things follow, and both are cheap:

- **A cleanup routine scoped by "everything currently here" is a bug waiting for
  someone to add real data.** Scope by what the run created.
- **A recorded baseline that drifts is worse than none**, because it is what makes
  a destructive operation look safe. The baseline in this file and in the harness
  README is now 2 documents, 2 grants, 2 objects, and it must be re-measured
  rather than assumed before any future run.

## What Phase 0 added

- Foundation/config: `package.json`, `package-lock.json`, `.env.example`,
  `.gitignore`, `.nvmrc`, Next.js/TypeScript/ESLint/Vitest config, `README.md`
- Application: `src/app/**`, `src/features/auth/**`, Admin/Mentor/Student shells,
  placeholder feature directories, `src/shared/ui/**`, `src/shared/db/**`
- Database: `supabase/config.toml`, seed file, manual profile bootstrap SQL, two
  pgTAP suites, and three migrations:
  `20260828093807_foundation_identity_access`,
  `20260828102907_restrict_rls_auto_enable_execute`, and
  `20260828122059_protect_last_admin_and_sync_profile_email`
- Generated: `src/shared/db/types.ts`, generated from the live hosted schema and
  never hand-edited
- Local only, gitignored, never committed: `.env.local`, holding the browser-safe
  Supabase URL and publishable key. `DATABASE_URL` and `SUPABASE_SECRET_KEY` are
  deliberately left blank
- Workflow/docs: `.github/**`, `scripts/wt-new.sh`, `scripts/wt-done.sh`,
  `docs/branch-protection.md`, `docs/supabase-phase-0-runbook.md`,
  `docs/implementation-plan.md`
- Agent handoff: `AGENTS.md`, repository `CLAUDE.md`, and this file
- Navigation: local parent-workspace `C:\Cospire\.vscode\settings.json` hides
  generated/dependency folders and visually nests required root metadata under
  `package.json` without relocating tool-discovered files

## Curriculums before video, 2026-10-08

Stream B of the 8 October plan. Built on `feat/curriculum` (worktree
`Cospire-curriculum`, port 3060). Nothing here needs VdoCipher.

**Migration** `20261008120000_curriculum_items_and_programme_cascade.sql`,
**not applied** (the owner applies it):

- `sections` (`org_id`, `course_id`, `title`, `sort_order`), composite FK to
  `courses (id, org_id)` on delete cascade. A trigger refuses a section on any
  course whose `kind` is not `programme`.
- `curriculum_items` (`org_id`, `section_id`, `type`, `ref_id`, `title`,
  `body`, `sort_order`, `gating`), per manual §4. `type` check already allows
  `video`; the validation trigger refuses video rows until the `videos` table
  exists, and checks a document or mock `ref_id` exists in the same
  organisation. **Text items store their words in `title` and `body` on the
  item row**: a reading has no life outside the curriculum, so a separate table
  would add a join and another polymorphic reference for nothing; a check
  constraint keeps `title`/`body` set only for text and `ref_id` set only for
  the others. Triggers on `documents` and `mocks` delete items naming a deleted
  row.
- **The cascade (N11).** `private.student_has_document_grant` and
  `private.student_has_mock_grant` are redefined as their original direct-grant
  body **OR** `private.student_has_programme_item(type, ref_id)`: an active
  student holding a `resource_type = 'course'` grant (the value programme grants
  already use) on a course of kind `programme` whose curriculum contains the
  item. Every existing policy routes through those two helpers, so documents,
  the viewer's signed-URL mint, mocks, mock sections and questions (via
  `student_reaches_mock`) and `attempts_insert_own` all follow with no policy
  rewritten. Item grants still work alone as overrides. Storage: direct reads on
  the `documents` bucket are admin-only since `20260902201530`; a student's only
  route to the bytes is the signed URL minted after `documents_select_authorized`
  returns the row, so the cascade reaches it and no storage policy changes.
- `item_progress` (`student_id`, `item_id`, `org_id`, `percent`,
  `last_position`, `completed`, `completed_at`), PK `(student_id, item_id)`.
  Students insert and update only their own rows, only for document and text
  items in a programme they hold (`private.student_may_record_progress`);
  admins and the assigned mentor read; admins delete. **Test completion is
  derived, not stored**: a test item is complete when the student has a
  submitted attempt on that mock. Attempts are already the truth, and the cron
  auto-submit writes with the secret key, so a stored flag would need a trigger
  on `attempts` to stay right.
- RLS enabled and forced on all three tables in the same migration, with
  INSERT, UPDATE and DELETE policies as well as SELECT. Every helper uses
  `(select auth.uid())` and checks `status = 'active'`.

**Application.** `/admin/courses/[id]` shows the builder only when
`kind = 'programme'`: add, remove and reorder sections and items (Up/Down
buttons; a move renumbers the whole list, so a half-finished write still leaves
a valid order), and add a document or mock from a paginated picker (50 a page)
or a reading. `/student/programmes`, `/student/programmes/[id]` (ordered
sections, every item open, progress bar, complete/not started per item) and
`/student/programmes/[id]/items/[itemId]` (a reading with "Mark as read"), each
with its own `loading.tsx`. Opening a document posts a form that records
completion and redirects to the existing viewer (a GET must not write: Next
prefetches links); a test links to the existing mock screen. New tables are not
in `src/shared/db/types.ts`; the Supabase clients are untyped, so queries use the
same `as` narrowing the rest of the repo uses. Regenerate types after applying.

Outside `src/features/curriculum/`: one nav entry in
`src/features/auth/components/app-nav.tsx` and one link in
`src/features/student/components/student-home.tsx`.

**To confirm with the owner:**

1. A programme moved to ARS (`kind` changed) keeps its sections but stops
   cascading immediately. Refusing the move while a curriculum exists is the
   alternative.
2. Text items live on `curriculum_items` (`title`, `body`) rather than a
   `curriculum_texts` table.
3. `ref_id` stays polymorphic per the manual, validated by trigger. The
   alternative was nullable `document_id` / `mock_id` / `video_id` columns with
   real foreign keys.

**Verification.** Typecheck, lint, the unit tests (12 new in
`src/features/curriculum/curriculum.test.ts`: reorder, parsing, derived test
completion) and `npx next build` pass. **Not verified:** the migration has
never run anywhere; `scripts/verify/curriculum.mjs` (cascade opens a granted
programme's document and mock, wrong student refused, item override alone,
revoke closes the cascade, disabled student reads nothing, progress write-side
RLS, section on an ARS process refused, video item refused) is written and
**never run**; no browser click-through.

## UI audit and cleanup, 2026-10-10

Branch `feat/ui-cleanup`, worktree `C:\Cospire\Cospire-ui-cleanup`, port 3090.
The full audit, its method, every measurement table before and after, and the
ranked findings are in `docs/ui-audit-2026-10-09.md`. This is the short form.

**Measured, not guessed.** A traced `next start` (preloading
`scripts/verify/ui-audit-trace.mjs`) logged every Supabase call, so each route's
latency could be read as a chain of 40-90 ms round trips. A headless Chrome of
the agent's own, driven over the DevTools Protocol with Node's global
`WebSocket`, timed every screen and 41 client clicks, and 13 task flows were
driven by visible text. All against throwaway fixtures
(`scripts/verify/ui-audit-fixture.mjs`), torn down to the baseline each time.

**What it found and what changed**, by commit:

- `ca9e9a1` perf: the curriculum read as one embedded query with titles in
  parallel; admin programme and mock pages read the record beside their panels;
  analytics embeds section names; the attempt view (exam and result) sends
  attempt-only reads with the attempt; prefetches no longer each cost a
  `record_activity` round trip. Programme page depth 8 → 3, 505 → 195 ms.
- `c8b2d88` saves: **C1, critical** -- with JavaScript the page went blank
  after almost every save, because Next's boundary renders nothing while it
  follows the action's `redirect()`; reproduced on the deployed URL.
  `src/shared/ui/action-boundary.tsx` keeps the screen in view, dimmed and
  inert, and follows the redirect exactly as Next does. **C2, open** -- Next's
  client sometimes never follows the redirect at all (about 40% of "Remove
  access" clicks locally, 2 of 4 on the deployed URL; the action answers 303 in
  ~200 ms and no navigation is dispatched). Not caused by `revalidatePath`
  (removing it made it worse). Mitigated by a reload link on `SubmitButton`
  after 8 s.
- `02eaae4` the student home per the prototype (programmes with progress,
  *Next up*, reports); programme cards; progress strip; mock intro facts and
  section table; ARS Start versus Continue.
- `2fe30e1` plain headings in place of slogans; the admin overview lists every
  section; the mentor page is "Review queue" as its nav and skeleton say.
- `e234b38` heading order and labels on import screens, an exam `main`
  landmark, named and pending buttons, a favicon, the phone breadcrumb.

**Left, with reasons** (all in the audit document): C2; the admin programme
page's unpaginated student panel above the curriculum (a layout decision); the
rail redrawn on every click (moving it into the layouts conflicts with the
exam and result sharing one route); the round builder's heading jump; a few
copy inconsistencies.

**Traps worth keeping.**

- A save that "works" over HTTP proves nothing about the browser. Every
  harness here posts forms without JavaScript; the blank page only exists with
  it. Check a save in a real browser, or with `scripts/verify/ui-audit-flows.mjs`.
- `"Page not found"` is in every page's inline flight data, so a not-found
  check must strip `<script>` first.
- `next start` loads `.env.local` after a `--import` preload runs, so a preload
  must read environment variables lazily.
- `/student/ars/[id]` takes a **round** id, not a process id.
- Probing a grant toggle by "the first row" can hit a real student: the
  probe loop used for C2 toggled a real student's grant on a fixture mock; the
  grant went with the mock at teardown and the live counts matched the
  baseline. The fixture teardown now also deletes every grant its admin made
  and every grant on its own records.

## Defect C2, 2026-10-16

Branch `fix/save-completion`, worktree `C:\Cospire\Cospire-engine`, port 3040.
C2 in `docs/ui-audit-2026-10-09.md`: a save sometimes never completed on screen
although the server had finished the write. Started 2026-10-13, handed off at
the five-hour allowance with the cause located but unexplained, finished
2026-10-16.

**It was never a lost save and never a lost navigation.** Across 120 clicks at
baseline, 0 writes failed to land, and on every stuck click `location.search`
had already become `?notice=granted`/`?notice=revoked` with the row's pill and
button showing the new state. The screen was correct, frozen and unclickable:
`.action-boundary` stayed `aria-busy` and `inert`, with no console error,
exception or failed request in any run. So the audit's attribution ("Next's
client never dispatches the navigation") is wrong, and `ActionBoundary`'s
`reset()` was the thing that never took effect.

**The mechanism, instrumented rather than guessed.** `ActionBoundary` wrote its
own lifecycle to `window.__ab` and the reproduction read it back on every
click. On a stuck click the boundary caught the redirect, `FollowRedirect`'s
effect ran, `router.push` was dispatched and `reset()` was called — and the
boundary then re-rendered with `redirect: null` while `componentDidUpdate` and
`setState`'s callback **never fired**. The reset render is produced and then
discarded, because the update is entangled with the transition `router.push`
starts, that transition never settles, and nothing inside the boundary's
subtree commits again afterwards to carry the reset. On the clicks that did
work, one committed render (`didUpdate busy->busy`) appeared first and the
reset went through on its back. The ~8.4 s cluster of recoveries is that same
late commit arriving.

**Two fixes were measured and rejected before this one.** Resetting off
`useTransition`'s pending flag instead of inside the transition: 24/40 stuck,
no change. Resetting synchronously in the effect, before the navigation: it
remounts the children while React is still streaming the target in and throws
`TypeError: Cannot read properties of null (reading 'parentNode')` inside
react-dom's `$RS`, breaking the screen outright. Waiting for the URL to change
as a commit signal: 14/20 stuck, because a redirect to the URL already shown
changes nothing and the transition's pending flag never falls.

**The fix is to stop needing a reset.** `FollowRedirect` now calls
`window.location.assign(url)`, or `replace` for a replace redirect. The
document is replaced, so there is no state left behind to clear and no reset to
lose; `Boundary.reset` is deleted and its state is deliberately terminal. The
boundary still catches only redirect errors, still rethrows everything else,
still keeps the old screen dimmed and `inert` with its screen-reader status
line — and the browser keeps painting that screen until the new document
arrives, so the blank frame C1 fixed does not come back.

**What it costs.** Every save is now a full document load rather than a client
navigation: median 1.2 s to the saved state on screen (min 0.9 s, one outlier
at 8.9 s), against 0.7 s on the old client-router path when it worked and never
when it did not. The exam screen moves question to question through a
redirecting action too, so those moves are full loads as well; sitting a
sectioned mock end to end measured **14.7 s against 26.3 s** in the audit, so
in practice it is faster there, not slower. The owner's plan B — same-screen
saves returning their notice through `useActionState` instead of redirecting —
would keep client navigation, and is a much larger diff across every action.

**`next` 15.5.24 → 15.5.27 is on the branch and did not fix C2** (25/40 stuck
at both versions; 15.5.27 is the newest 15.5.x). It is kept only so the
before and after numbers sit on one version, and is the owner's to keep or
drop. Versions are pinned exactly: `npm install` writes a caret, which was
corrected with `npm pkg set` and a reinstall. The 8 s "Taking too long?
Reload" stopgap in `SubmitButton` is untouched.

**Full screen in the exam, measured 2026-10-16.** The owner held this branch
until a proctored sitting was shown to keep its full screen. It does, and the
reason is not the one the hold assumed. `scripts/verify/exam-fullscreen.mjs`
drives a real headless Chrome through a proctored sitting of a two-section mock
and scores every hop three ways: `document.fullscreenElement`, a token on the
window plus a count of document requests (either would change across a document
load), and the `proctor_events` rows for the attempt. Clicks go through
`Input.dispatchMouseEvent`, so Chrome counts them as a user gesture and
`requestFullscreen` is actually granted -- `element.click()` is refused and
would have proved nothing.

**A redirect from a Server Action never reaches `ActionBoundary`.** Measured on
the pre-fix build: Start, "Leave this section" and the final submit each
`redirect()`, and each stayed inside one document with the full screen intact,
including from a `?q=4` address where the redirect target is a different url.
React dispatches those actions and the client router follows their redirect
itself. The boundary only sees a redirect thrown during render, which is the
admin-console case C2 is about. So PR #80 did **not** cost the exam its full
screen at a section change, and the hold comment's second bullet does not
reproduce.

**One hop did lose it, and predates PR #80.** Time-up let the form post
natively -- `onSubmit` returned early so the answer on screen was saved inside
the server's grace -- and a native form post is a real browser navigation to a
new document. Measured pre-fix: `fullscreenElement` null afterwards, token
gone, and the student left sitting the rest of the paper outside full screen.
The fix is in `exam-sitting.tsx` only: flush the waiting answers through
`saveResponseAction` first, which is the same grace the native post relied on,
then move with `router.replace(?auto=1)`. Without JavaScript the button still
posts and the server still redirects, unchanged.

**No proctoring row is written for a move the platform made**, measured at 0
across Start, the section change and time-up, and a real exit still is: Escape
wrote exactly one `fullscreen_exit`.

**What was tried and rejected.** A `keepFullscreen` mode on `ActionBoundary`
(client router first, 2.5 s fallback to a document load) was built and measured
as not working -- 10 of 12 clicks still froze, because a component reading
`usePathname()`/`useSearchParams()` never mounts on a stalled click, so its
effects and its timer never run -- and was reverted. Plan B, having
`nextSectionAction` and `submitAttemptAction` return state instead of
redirecting, was then built, measured, and **also reverted**: it needed a
`revalidatePath` in each action and a flag on the no-JavaScript confirmation
screen to stop it asking the same question twice, and the measurement showed
the redirects it removed were never document loads in the first place. The
branch carries the one change the evidence supports.

**For the UI worker.** Nothing here depends on full screen surviving the Start
navigation, although today it does. When a mock opens in a window of its own,
full screen must be asked for by a click inside that window: `ProctorWatch`'s
banner already carries one for a proctored attempt, and `FullscreenButton` sits
in the exam bar for the rest. `FullscreenOnSubmit` on the Start button becomes
dead at that point and should be deleted with the change.

**Traps for the next agent.** `next build` failed once on `next/font/google`
with `TypeError: Cannot read properties of null (reading '1')`, a transient
font fetch, and the identical build then succeeded — retry before believing
it. `npm run build 2>&1 | tail -25` reports tail's exit code, not the build's.
Classify a click by whether the save showed on screen, never by whether signal
X fired: two earlier classifications scored the defect itself as a harness
fault. The 63% here against the audit's ~40% is the harness clicking faster
than a person, so only compare numbers within this harness.
## UI refresh slice 2, 2026-10-16

Part A of slice 2, on `feat/ui-refresh-2` from `4b1fbdc`. Slice 1 (PR #77) set
the rules and the tokens; this brings the remaining student screens onto them.
Almost none of it is new CSS vocabulary: `globals.css` already carried
`.panel`, `.card-grid`, `.course-card`, `.empty-state` and the rest, and the
student routes are thin shells, so the work is moving feature components onto
classes that exist.

| Change | Why |
|---|---|
| `.auth-card` and `.state-card`: `box-shadow` removed | Slice 1 is "no shadows" and `--shadow` is already `none`. These two were the last literal shadows on a student-visible page (login, and the error/not-found card). The headless browser pass found the second one |
| `.panel > .panel__header:first-of-type:last-child`: no bottom rule, negative bottom margin | A panel that is only a header -- the ARS report's title card -- drew the header's rule and then an empty white band of panel padding under it |
| `.card-grid--wide` added | `.card-grid--two` uses `auto-fit`, which collapses the empty track, so a student with one programme saw a card stretched across the whole page, reading as a panel rather than a card. `auto-fill` at a 26rem minimum gives two to a desktop row and one on a phone |
| Student **Documents**: the admin table replaced by a `card-grid` of `course-card--link` cards, with a `list-bar` count, a real `empty-state`, and `loading.tsx` reshaped to `SkeletonCards` | A student's library is short by construction and has two facts per row. A card is also one large target on a phone |
| Student **ARS round**: the back link moved into `RoleShell`'s `back` prop; the post-save confirmation is now `notice notice--success` with `role="status"` instead of muted body text | Every other student screen puts its back link in the same place, and a confirmation said in grey body text does not read as a confirmation |

Deliberately left: the `.dialog` and question-bank pending-overlay shadows.
Both are overlays over a backdrop rather than cards in the page flow.

**Not verified:** the confirmation *notice* itself, which needs a round actually
submitted in a browser; and the login and error pages in a browser, because the
audit harness only drives signed-in routes -- the shadow removal was confirmed
in the built stylesheet instead.

**A trap worth recording.** ShareLane's `run_check` runs
`npm --prefix Cospire run test`, so it tests the **main checkout**, not the
worktree the agent is working in. Checks for a branch must be run in that
branch's own worktree. Related: the claim guard resolves paths against the
shell's current directory, so an agent that `cd`s into its worktree and stays
there claims bare repo-relative paths (`CONTEXT.md`) that collide with every
other worker's. Run commands in a subshell from `C:\Cospire` and claim
worktree-prefixed paths (`Cospire-ui/**`).

### Still owed from slice 2

- **Part B:** the programme list needs `card-grid--wide` in place of
  `card-grid--two` (the CSS is already on this branch, the swap is one word),
  and the student mock list is still an admin-shaped table that should be a
  card grid.
- **A mock opening in its own window on Start** (decided, not built). The Start
  form carries no `target` in the HTML; a client component of the same shape as
  the existing `FullscreenOnSubmit` calls `window.open("", "cospire-exam", ...)`
  on submit and sets `form.target`, so with JavaScript off the attempt opens in
  the same tab. The submitted result page calls `window.opener.location.reload()`
  and then `window.close()`; the opener is same-origin, so no `BroadcastChannel`
  is needed and both calls no-op where there is no opener (same tab, or a phone).
  Switching back to the dashboard is an ordinary focus loss: warn and log, never
  auto-submit. Phone attempts stay `proctored = false`.
- **A short mock's countdown reaching zero** is still unverified in a browser.
  The mock has to be built with a client bearing the admin JWT
  (`admin.rpc("save_mock")`, as `ui-audit-fixture.mjs` does), not the service
  client, which the database correctly refuses.

### Slice 2 part B, same branch, 2026-10-16

- **Programmes:** `card-grid--two` replaced by `card-grid--wide`, and the empty
  case moved from a bare `panel-empty` line to a real `empty-state`.
- **Mock tests:** the admin-shaped table replaced by a card grid — title, then
  duration and attempts used, with the latest result and "Open →" on the card's
  bottom rule — plus an `empty-state` and `loading.tsx` reshaped to
  `SkeletonCards`.

Both touch files another worker is editing in its own worktree, so the diffs are
deliberately confined to markup and class names: no query, action or type was
changed, and the mock detail screen below the list is untouched.

Verified the same way: 14/14 student routes at 1440x900 and 390x844, 0 console
errors, 0 failed requests, 0 accessibility findings, 0 px phone overflow; both
screens read as cards at desktop and stack on a phone. 611 tests, typecheck,
lint and build pass.
## Video, Phase 2

VdoCipher video, built on `feat/video` (worktree `Cospire-video`, port 3010) and
live-verified on 2026-10-16 against the hosted database with the Client's own
trial account.

**Migration** `20261013120000_videos.sql`, applied 2026-10-13 with the owner's
go. Additive only:

- `videos` (`org_id`, `vdocipher_id`, `title`, `duration_seconds`, `status`,
  `created_by`), RLS enabled and forced, with select, insert, update and delete
  policies. Admins manage; a student reads through
  `private.student_has_video_grant` -- a direct `video` grant **or**
  `student_has_programme_item('video', id)`, so a programme grant opens the
  videos in it (N11).
- A delete trigger on `videos` removes that video's grants and any curriculum
  item still pointing at it.
- `video` branches added to `private.validate_curriculum_item` and
  `private.validate_content_access_resource`; `private.student_may_record_progress`
  admits `video` items.

**How a video plays.** `getVideoPlayback` reads the `videos` row **as the
signed-in user**, so the policy decides; only a returned row whose status is
`ready` leads to an OTP. The OTP request is server-side only
(`POST https://dev.vdocipher.com/api/videos/{id}/otp`, `Authorization:
Apisecret …`, ttl 300 s) and carries `annotate` as a JSON **string** holding one
moving `rtext` watermark whose text is `composeWatermark` from the documents
feature, so video and document watermarks read the same words: name · email ·
IST time. The browser gets only `otp` and `playbackInfo`, in the VdoCipher v2
iframe. Nothing in the client bundle names the secret or the API host.

**Screens.** `/admin/videos` (paginated library, add by VdoCipher id with the
title optional, "Refresh status", "Upload a video") and `/admin/videos/[id]`
(preview through the same access check). `video` is a buildable curriculum item
type with its own paginated picker; a student opens it at
`/student/programmes/[id]/items/[itemId]`.

**Upload from the platform** needs JavaScript, like the document upload:
`startVideoUploadAction` gets a signed storage policy from VdoCipher, writes the
row as `pre_upload` so an abandoned upload is visible rather than lost, and the
browser posts the file straight to VdoCipher -- no video byte through this server
(manual §8). The admin then presses "Refresh status" until VdoCipher reports
ready. No webhook: a button is enough at this scale, and a 2-second clip took
about 35 s and twelve refreshes to go from `processing` to `ready`.

**Progress.** `TrackedVideoFrame` loads the v2 player API, seeks to the stored
`last_position` on `loadedmetadata`, and reports the position every 15 s of play
and on pause and end. The server computes percent from `videos.duration_seconds`,
never from the browser, which may only report a position; percent never falls and
completion at 90% is one way. The programme percentage counts **completed items**,
so a video watched part way leaves it at 0% by design.

**Decisions.** `status` is our spelling of VdoCipher's three states
(`pre_upload`, `processing`, `ready`); `vdocipher_id` must be 32 lowercase hex
characters; students are not filtered on status, so a granted video that is still
processing says so rather than vanishing; direct `video` grants are accepted by
the database but have no screen, because students reach videos through
programmes (N11).

**What the live pass proved, and what it did not.** The detail is in the
verification log. Everything server-side is proved: the row's title and length
come from VdoCipher, the watermark VdoCipher is asked to draw names the viewer,
a student with no grant gets a 404 **and causes no OTP call at all**, the OTP
dies after its ttl (the Widevine license server answers 403 where it did not
before), progress and completion move. **Nothing has ever played.** Headless
Chrome has no Widevine CDM, so no frame decodes, the watermark has never been
seen on screen, and the player API's `timeupdate` and `loadedmetadata` paths are
still only read from VdoCipher's docs -- the progress action behind them was
driven directly instead. A sitting in a real browser is owed, on desktop and a
phone.
## A mock opens in its own window on Start, 2026-10-16

`feat/mock-window`. Pressing Start opens the exam in a window of its own, so the
dashboard stays where the student left it, and handing in closes that window and
refreshes the dashboard behind it. The exam screen's own styling is untouched.

**The two browser facts that decided the shape**, both measured in headless
Chrome against a production build rather than reasoned from the markup:

- **A server action ignores `form.target`.** React submits a server action with
  `fetch`, so the form is never natively submitted and its `target` is never
  consulted. Setting it opens the attempt in the dashboard tab and leaves an
  empty popup behind, which is worse than not trying. Observed: targets `1 -> 2`,
  the new one `blank`, the attempt on the dashboard target.
- **A click carries one transient user activation**, and full screen and the
  popup compete for it. `requestFullscreen()` consumes it, and the `window.open()`
  that follows is refused.

An earlier pass read the first fact as needing Start to become a native form
POST — a route handler, and a departure from "Server Actions for mutations" in
operating manual §8 — and stopped for the owner's decision. It does not. The
decision is withdrawn and **no convention changed**: nothing targets the form at
all. `OpenInOwnWindow` intercepts the **click**, in the capture phase, before any
submit event exists.

- Window opened: the click is cancelled, so this tab never submits and
  `FullscreenOnSubmit` never runs — the window is the containment and full screen
  is not wanted as well, which also dissolves the activation conflict rather than
  working around it. The new window loads the same mock screen with `?start=1`
  and submits the Start form itself, so the server action, the attempt limit and
  the phone check are exactly the ones already there, run under that window's own
  session and user agent.
- Window refused, or no JavaScript: the click is left alone, the attempt opens in
  this tab, full screen and all, unchanged.

`CloseOnSubmit`, on the result screen, reloads `window.opener` and closes the
window; `window.opener` being null is the test for every other way a result is
reached, so it does nothing on those paths. No `BroadcastChannel`: the opener is
same-origin, so a reload is the whole of it.

A phone gets a tab rather than a window, which is the degradation, and the
attempt is still recorded unproctored because the exam window carries the phone's
own user agent into the request. Measured, not assumed — see the verification
log. Switching back to the dashboard remains an ordinary proctoring focus loss:
warn and log, never auto-submit, unchanged from `main`.

**Still open for the owner.** The student does not see their result in the exam
window — it closes as soon as the result renders, and the refreshed dashboard
lists the new attempt for them to open. That is what was asked for; if the result
should be shown instead, point the opener at `/student/attempts/<id>` rather than
reloading it, which is the same one line.

**Traps worth keeping**, all three found by this branch producing confident false
failures, all three now guarded inside `scripts/verify/mock-window.mjs`:

- **A `next start` left over from an earlier session keeps the port.** The new
  one fails with `EADDRINUSE` into its log and the old one answers every request
  from its old build, so the page's chunk 400s and React never hydrates. The
  symptom is a `ChunkLoadError` and an error card where the screen should be, and
  it reads exactly like a hydration bug in the code under test. Check the server
  log said it started.
- **A headless Chrome left over from an earlier run keeps the debugging port**,
  and `launch()` then silently attaches to *that* browser rather than its own —
  the run drives another run's tabs and cookies and reports windows at paths it
  never visited. The port is now per-run and a port that answers is a refusal.
- **A click landing before hydration measures nothing**: the popup is opened by a
  listener an effect attaches. Without a wait the attempt opens in the dashboard
  tab and the run reads as a feature failure.
- `Runtime.evaluate` is not a user gesture unless `userGesture: true` is passed,
  and without a gesture every `window.open` is popup-blocked. That same fact is
  now used deliberately to test the refused-popup fallback.
- A `Network.setUserAgentOverride` applies to the target it is sent to and **not**
  to a window that target opens, so measuring a phone that opens a second window
  needs `--user-agent` on the browser itself. `launch()` grew an optional `args`.

**One real bug the type checker did not catch.** A helper exported from a
`"use client"` module and called in a server component crashes the server render:
every export of such a module is a client reference. `typecheck`, `lint`, `test`
and `next build` all passed with it in place; only the browser showed it, as
"Something went wrong". The URL is now built inside the client component.
## Abandoned attempts, 2026-10-16

Branch `feat/abandoned-attempts`, worktree `C:\Cospire\Cospire-engine`. N6,
step 4.5. One migration, one pgTAP test, no application code.

**The defect is a wrong record, not a risk.** An attempt whose clock ran out
but which nobody submitted stayed `in_progress` for ever: the student's results
list showed it running, the admin's attempts list showed it too, and it was
never scored. Nothing could be answered in it --
`private.guard_attempt_response_write` already refuses every answer past the
clock plus `private.attempt_grace()`.

**pg_cron, every minute** (owner, 2026-10-13). Vercel Cron on the Hobby plan
runs once a day, which would leave an abandoned attempt open for up to 24
hours, and Vercel Pro is not in place yet. pg_cron sits in the database that
already owns the clock and waits on nobody.

**It submits; it does not score.** Scoring is TypeScript
(`src/features/test-engine/score-attempt.ts`) because it needs the keys, the
section marks and the negative-marking rules, and there is deliberately one
implementation (Annexure A rescoring calls the same function). The sweep
therefore leaves `score` null, which is already this repository's "awaiting a
score" state: `rescoreAwaiting` drains it, and it is drained when the student
opens the result (`src/app/student/attempts/[id]/page.tsx`) or an admin opens a
mock's attempts list (`src/features/test-engine/queries/mock-attempts.ts`). A
swept attempt is scored by exactly the path a rescored one is.

**The expiry rule is the response guard's own**, not a second one that would
eventually disagree with it: the paper's clock
(`started_at + mocks.duration_minutes`), or every section of the mock entered
and each closed or past its own clock capped at the paper's end, both plus the
same 30-second grace. A section with no duration follows the paper's clock, so
its end *is* the paper's end and a mock carrying one never closes early --
which is what `paperState` in `src/features/test-engine/paper.ts` does on
screen. An unentered section is never treated as over, because the student may
still enter it. `submitted_at` is the moment nothing more could be answered,
not the moment the sweep noticed; `guard_attempt_write` was written for this
sweep from the start ("the expiry sweep may say the timer ended it, and when
the clock ran out") and clamps the value into `[started_at, now()]` anyway.

**No new table, so no new RLS.** The function is `security definer` with
`search_path = ''` and execute revoked from `public, anon, authenticated`, like
every other `private.` function here; it sets the transaction-local
`cospire.system_write` flag that `private.is_trusted_writer` reads, the same
pattern as `private.mark_for_rescore`. **No index was added:**
`attempts_open_idx` already exists for this sweep.

**What is not verified, and why.** The SQL has not been executed anywhere.
Docker is unavailable in this environment, so `npm run db:test` and
`supabase db lint` cannot run; `DATABASE_URL` in `.env.local` is empty, so
there is no reachable Postgres for even a read-only parse; and applying DDL is
the owner's step by policy. The 14 pgTAP assertions are written and reviewed
but never run, so the test file itself may need a correction. Each closing case
in it has its negative twin -- still inside the clock, a section not yet
entered, an untimed section alongside an expired timed one, and an attempt the
student submitted by hand -- because a sweep that closes early would end a real
student's exam, the same failure the warn-and-log proctoring decision exists to
avoid.
## The essay question type, 2026-10-16

Branch `feat/essay-question`, worktree `Cospire-engine`. The on-the-spot essays
in the full MESA and Ashoka mocks, decided by the owner on 2026-10-13 with no
quote needed.

**`essay` is a question type, not a feature of its own.** It sits in
`questions.type` beside `mcq`, `numerical` and `di_stimulus`, so it is authored,
imported, placed in a mock, sat under the section timer and reviewed by
everything that already handles a question. Two places differ, and only those
two are special-cased: an essay has no key, and a person awards its marks.

**The answer is `{ "text": "..." }`**, the same shape family as
`{ "options": [...] }` and `{ "value": "..." }`, validated by
`private.answer_fits_question` up to 20000 characters -- about 3000 words, past
any on-the-spot essay, and the ceiling `questions.body` already carries. The
exam screen writes it in a textarea with a live word count, saved by the same
background save every other answer uses.

**An essay keeps a `question_keys` row with a null answer.** `save_question`
writes one for every type but a stimulus, and that row is where the solution
lives, so the essay keeps the shape rather than `save_question` being changed.
`private.question_key_valid` now accepts "no answer" for an essay exactly as it
does for a stimulus, and refuses one that carries an answer.

**The awarded mark is its own table.** `essay_marks` holds the **marker's
input**, which has to survive every recomputation; `marks_awarded` on
`attempt_responses` is the **scorer's output** and is rewritten on every
rescore. They are different facts, and a table of its own also carries who
marked it and when, and lets the write be governed by its own policies instead
of widening a student-facing table. `attempt_responses_scored_together` is
widened so marks may stand without a verdict, because a person's mark is not
right-or-wrong; a verdict with no marks is still refused.

**Nothing new scores.** Awarding, changing or removing a mark clears
`attempts.score` (`essay_marks_awaits_score`), which is this repository's
existing awaiting-a-score state: `rescoreAwaiting` and the result screen drain
it, and `scoreAndStore` -- the one scorer, the same one the Annexure A rescore
calls -- reads `essay_marks` as an input.

**Pending is never wrong.** An answered, unmarked essay stores exactly what an
unscored answer stores, so the question's type is what tells them apart
(`isEssayPending`). The tally counts it as `pending`, leaves `correct` and
`wrong` alone, and accuracy is now taken over the answers that have a verdict --
which for a paper of auto-scored questions is every attempted one, exactly as
before. The student's result screen and the admin and mentor review both say
the score is not final while an essay is pending.

**"Choose 1 of 2" is the scorer's rule, with no column to model it.** A
section's essays are a choice: the student answers either, and if both are
answered the higher-marked one counts (`bestEssayPerSection`); a section with
one essay is the same rule with one entrant. **This is a decision for the
owner** -- if a mock ever needs two essays that both count, the upgrade path is
a `choice_group` column on `mock_questions`, which nothing here forecloses.

**Who may mark is RLS, not a route.** `essay_marks_insert_staff` and
`essay_marks_update_staff` admit an admin of the organisation or this student's
assigned mentor; there is no student write policy at all, so a student cannot
mark their own essay whatever a route does. `private.guard_essay_mark_write`
refuses a mark above what the essay is worth on that mock (the section's marks
when it sets them, the question's own when it does not -- decision D19), a
question that is not an essay in that paper, and an attempt that is not
submitted, and it stamps `org_id`, `marked_by` and `marked_at` itself. The
student reads the mark only once the attempt is submitted, the rule the answer
key follows.

**The importer** takes `essay`, `WAT` and `long answer` as type words, drops any
options or key a model invents for an essay with a note saying so, and the model
is told an essay has neither and that "answer any one of the following two" is
two essay questions.

**What is not verified.** The SQL has not been executed anywhere: Docker is
unavailable, so `npm run db:test` and `supabase db lint` cannot run, and
`DATABASE_URL` in `.env.local` is empty, so there is no reachable Postgres. The
migration and the 16 pgTAP assertions are written and reviewed but never run.
Nothing was exercised in a browser either, because the type does not exist in
the hosted database until the owner applies the migration: no essay has been
authored, sat or marked. The feature is verified by 626 unit tests -- 20 new,
covering pending, the never-penalised rule, the awarded mark in the score, the
best-of-two choice, the per-section grouping, the ceiling, an unanswered essay,
reading a typed answer, the tally's treatment of pending and marked essays, and
the importer -- and by nothing else. Three existing tests had used `"essay"` as
their stand-in for an *invalid* question type and now use `"sonnet"`.

## Load test, 100 concurrent, 2026-10-17

Clause 3.1 commits to 100 concurrent users and the risk table says that promise
"lacks measurable performance criteria". This branch fixes the criteria and
measures them once, against the deployed application on the plans in use today
(**Vercel Hobby, Supabase Free**), then closes the item.

No `src/` change. One new harness, `scripts/verify/load-100.mjs`, plus the
results in `docs/context/verification-log.md`, the write-up in
`docs/context/completed.md` and the risk row in `CONTEXT.md`.

## The workload

100 students sit the **same** mock at the same time, each one driven over HTTP
the way a browser drives it: sign in, the mock list, the mock, Start, answers
saved by `saveResponseAction` over the `Next-Action` protocol while moves
between questions stay client-side, one reload mid-paper, then submit and the
result page.

- Ramp 10 → 50 → 100, each step a full sitting of a 3-minute paper, at least two
  minutes quiet between steps. Stops after any step whose error rate is above
  10% rather than pressing on.
- Half submit themselves. The other half let the clock run out, split again
  between the browser's own time-up submit and going quiet so `pg_cron`'s
  `close-expired-attempts` closes them.
- Five questions, three MCQ and two numerical, three marks each, one penalty
  mark on the MCQ types only. Answers are deterministic per student, so the
  expected score is arithmetic rather than a read-back.

## Thresholds, and what they are measured against

| Measure | Pass |
|---|---|
| Error rate (5xx, timeouts, refused actions) | under 1% |
| Answer save, p95 | under 1 s |
| Page load, p95 | under 2 s |
| Lost answers | 0 — every save the client saw succeed is in `attempt_responses` |
| Scoring | every attempt submitted and scored, each score equal to the answers sent |
| Timer | a save after the clock plus its 30 s grace is refused, under load |

## Traps this harness knows

- **A submit must be posted from a freshly fetched page.** The no-JavaScript
  question form carries the question's own answer field, so replaying a stale
  copy of the page posts it empty and *clears* the answer already saved. The
  first draft lost question 1 for every self-submitting student and read as a
  lost-answer defect in the application; it was the harness.
- **Scores are expected from the answers the client saw accepted**, not from
  what the script meant to send, with a separate check that every intended
  answer was accepted. Otherwise a dropped save shows up as a wrong score
  instead of a lost answer.
- **`saveResponseAction`'s id only appears in the chunks the exam screen
  serves**, so one extra student starts one attempt to read the id the deployed
  build is using; that attempt is deleted before the ramp begins.
- **A sample row cannot be reclassified by indexing `samples`**: the database
  probe appends to the same array from a parallel loop, so `record()` hands back
  the row.
- **`db-probe`** is a trivial query against Supabase every two seconds during
  the step, which is the only way from outside Vercel to tell a slow function
  from a busy database.

### Results, run `load1792256950698`, 2026-10-17, against `https://cospire-roan.vercel.app`

Vercel Hobby (functions served from `iad1`, Washington) and Supabase Free
(Mumbai). Teardown printed "counts back to baseline".

| Step | Sat at once | Error rate | Save p95 | Page p95 | Correctness |
|---|---|---|---|---|---|
| 10 | 10 | 0.00% | 1,817 ms | 2,862 ms | all pass |
| 50 | 30 | 1.76% | 1,350 ms | 3,513 ms | all pass |
| 100 | 30 | 6.10% | 1,955 ms | 4,535 ms | all pass |

**Correctness passed at every step:** 0 lost answers (48, 144, 145 confirmed
saves all present), every attempt submitted and scored, every score equal to
the answers sent, a save after the clock plus grace refused under load, and the
`pg_cron` sweep closing every abandoned attempt.

**Speed failed at every step, and not because of load:** 10 students already
saw a 1.8 s save p95. The functions run in `iad1` while the database is in
Mumbai, so each Server Action crosses the world several times (`db-probe` from
the client to Supabase: p50 95 ms). Next: set the Vercel function region to
`bom1` and re-run.

**Every error was a Supabase Auth sign-in refusal** ("Request rate limit
reached", 20 at step 2, 70 at step 3), so steps 2 and 3 only seated 30 students.
The hosted setting already matches `config.toml` (`sign_in_sign_ups = 150`,
`supabase config push` reports auth up to date); the refusals look like a burst
cap of about 30 simultaneous sign-ins from one address, then a slow refill
(inferred from the numbers, not confirmed in Supabase's documentation). The
harness fires all sign-ins in the same second from one machine; a real room
signs in over minutes. Next run signs students in over about a minute first.
Advice for the Client meanwhile: students log in a few minutes before a timed
mock starts.

### Re-run, 2026-10-18, functions in `bom1` (#93), sign-ins spaced (run `load1792318131987` series)

All 100 students signed in (2.2 s apart, before the ramp) and every sitting
reached an attempt.

| Step | Error rate | Save p95 | Page p95 | Start p95 | Submit p95 | db-probe p95 | Correctness |
|---|---|---|---|---|---|---|---|
| 10 | 0.00% | **350 ms** | **1,218 ms** | 1,008 ms | 1,725 ms | 153 ms | all pass |
| 50 | 0.00% | **688 ms** | 4,842 ms | 3,436 ms | 6,738 ms | 402 ms | all pass |
| 100 | 0.00% | 1,930 ms | 9,845 ms | 8,444 ms | 14,529 ms | 1,215 ms | all pass |

**Correctness passed completely at 100**: 0 errors, 480 confirmed saves all
present, 100/100 scored and every score equal to the answers sent, late saves
refused, the sweep closed all 25 abandoned attempts.

**Speed:** moving the functions to Mumbai made 10 students 3-5x faster and
inside every threshold. At 50 and 100 the **database** is the limit: the
trivial `db-probe` query rose from 153 ms to 1,215 ms p95, which is the Free
plan's shared compute saturating, not the application. Next: Supabase Pro (owed
anyway for backups and storage), then re-run; if 100 is still slow, the next
compute size and/or slimming the start, result and submit paths.

Teardown removed every test row; `activity_log` read one above baseline because
a real admin was active on the site during the run (10:20 UTC), not test data.

An earlier run (`load1792243651396`) was killed mid-ramp when the worker's
session ended and left 102 accounts behind; they were removed with a one-off
script mirroring the harness's teardown, and the database returned to its
baseline (profiles 7, questions 10, mocks 1).
## A mock has a draft state, 2026-10-17

D41, on `feat/mock-drafts`. Migration `20261017100000_mock_drafts.sql`, **written
only**; the owner applies it.

### Half of D41 was already built

D41 asks for two things, and only the first was missing:

- **Locked after the first attempt.** `private.guard_sat_mock_structure`
  (`20260926103000_test_engine_attempts.sql`) fires on insert, update and delete
  of `mock_sections` and `mock_questions` and refuses the write once any attempt
  exists. Because `save_mock` always deletes and rewrites every section, that
  refuses the whole builder save -- duration and sectional timers included -- and
  `saveMockAction` already turns the `42501` into *"Students have already sat this
  mock, so it can no longer be changed."* Nothing was rebuilt; the probe proves it
  still holds.
- **Marks stay correctable.** A key, option, type or marks change on the question
  clears the affected attempts' scores and writes a `rescore_events` row
  (`20260927090000`). Untouched, and proven on a question inside a sat mock.

### The draft state

- `mocks.status text not null default 'draft'`, check `draft|published`, every
  existing row backfilled to `published` in the same migration. A plain column
  rather than a `published_at`: nothing asks when it was published.
- **One door.** `private.student_has_mock_grant` is where every student read of a
  mock ends up -- `mocks_select_student`, `mock_sections_select_student` and
  `mock_questions_select_student` reach it through `private.student_reaches_mock`,
  and `attempts_insert_own` calls it directly -- so AND-ing
  `private.mock_is_published(...)` into it closes the mock list, the mock page, a
  direct URL and starting an attempt together. **No application query changed:**
  `listStudentMocks` already states that RLS is the filter.
- `student_reaches_mock`'s second arm ("or this student has an attempt on it") is
  left alone on purpose, so a student who has sat a mock keeps their result.
  Unpublishing a mock with attempts is refused, so that arm cannot return a draft.
- A `test` curriculum item carries its own title, so the student arm of
  `curriculum_items_select_authorized` had to drop it as well; filtering the mock
  alone would have left the draft as a visible row in a programme's curriculum.
- **Unpublishing a sat mock is refused in the database**
  (`private.guard_mock_publish_change`), because it would hide students' own
  results. `setMockStatusAction` maps the `42501` to a sentence on the editor.
- `save_mock` is **not** redefined. It never mentions `status`, so a create takes
  the column default and an edit leaves the status alone -- one less 100-line
  function to drift from its live definition, which was the defect in PR #84's
  migration.
- No index on `status`: nothing queries by it, and the admin list shows both.
  (It was there in the first draft, and `create index` after the backfill inside
  one transaction fails with `55006 pending trigger events` -- worth knowing
  before adding an index beside a DML statement in a migration here.)

### The screens

`/admin/mocks` tags a draft; the editor gains a status panel saying in words what
a draft is invisible to, with one Publish / Return to draft button in a form of
its own (the builder's own save is refused outright on a sat mock, and publishing
must not be refused with it). No new route, so no new `loading.tsx`.

### Apply before merging

`listMocks` and `getMock` now read `status`, so the deploy needs the column:
apply the migration (purely additive) and run `npm run db:types` before the merge,
as `feat/video` did. Between applying and deploying, a mock created by the
then-deployed screens is a draft with no publish button -- nothing a student can
see changes, and it is publishable as soon as the deploy lands.
## Delete, 2026-10-17

D42 and D54, on `feat/delete`. Migration `20261017110000_delete.sql`, **written
only**; the owner applies it.

### The shape

- **`public.delete_content(type, id, typed_name)`**, `SECURITY DEFINER`, the one
  way in. It resolves the caller's organisation from an active admin profile and
  refuses anything else with `42501`; a row in another organisation is `P0002`,
  "not there", because saying which would disclose that it exists. The whole
  delete is one statement block in one transaction, so there is no half-done
  delete. `authenticated` may execute it and nothing else.
- **`public.content_delete_preview(type, id)`** returns the counts the
  confirmation screen states. Also `SECURITY DEFINER`: a count filtered down by
  a missing read policy would understate what is about to go, and a confirmation
  screen that understates is worse than none.
- **The typed name is checked twice**, in `deleteContentAction` and in
  `delete_content`, so a post that never rendered the confirmation screen is
  still refused. Both normalise whitespace **and nothing else** --
  `collapseName` in TypeScript and `regexp_replace(btrim(name), '\s+', ' ', 'g')`
  in SQL -- because a name one accepts and the other refuses is an
  unexplainable error. A unit test pins the pair together.
- **`deletion_cleanups`** holds the half that cannot be done in SQL: the storage
  path, or the VdoCipher id. The row is written inside the delete's transaction,
  so the file cannot be lost if the HTTP call afterwards fails; `/admin/delete`
  lists anything pending with its last error and a Try again button. RLS is
  enabled and forced, with a policy for all four verbs and nothing granted to
  `anon`.

### What goes, and what deliberately stays

| Deleted | Goes with it |
|---|---|
| Mock | attempts, and through them responses, attempt sections, proctor events and essay marks; `mock_sections` and `mock_questions`; grants; its curriculum items |
| Document | grants, curriculum items, the `item_progress` rows on them, and the storage object |
| Video | grants, curriculum items, their `item_progress` rows, and the video in VdoCipher |
| Programme | its sections, their curriculum items, their `item_progress` rows, and its grants |

Not deleted, on purpose: **questions** (the bank is shared, so a mock takes its
paper rows and never a question); **`rescore_events`** (they name a question, not
a mock, the question outlives the mock, and deleting them would erase the record
Annexure A requires -- no orphan is possible, every column still points at a row
that is there); and **the documents, videos and mocks a programme points at**.
Programme completion stays right because the items themselves go and
`item_progress` cascades from them, so nothing is counted against an item that
no longer exists.

### Three things found while building it

- **The cascade was already half there, and had a hole.** `courses` and `videos`
  removed their own `content_access` grants on delete; `documents` and `mocks`
  removed their curriculum items but **not** their grants, leaving a grant row
  naming a freed id. `private.cascade_curriculum_items_on_delete` is extended
  here rather than the grant delete being written into `delete_content`, so it
  holds however the row is deleted.
- **Order is forced by the existing guards.** `attempts.mock_id` is ON DELETE
  RESTRICT and `private.guard_sat_mock_structure` refuses to delete a
  `mock_sections` row while any attempt exists, so attempts have to go first and
  the mock then cascades cleanly.
- **An ARS round links a mock inside its own `config` JSONB** (D8), which no
  foreign key can protect. Deleting the mock would leave the round pointing at
  nothing, so it is refused with `23503` and the preview names the round for the
  screen to quote. Rewriting someone else's round was not ours to do.

### What is not verified

The screens have never run. `content_delete_preview` and `delete_content` do not
exist in the hosted database until the migration is applied, so the Delete link,
the counts on screen, the typed-name refusal through the form and the retry
screen are all unexercised. **Supabase's `storage.protect_delete()` trigger
refuses a direct `DELETE` from `storage.objects`** ("Use the Storage API
instead"), so no SQL probe can prove a file goes -- only the running application
can, through `.remove()`. The VdoCipher half *is* proven: a throwaway video was
created, deleted with the exact call `deleteVideo` makes, and then answered 404.

## The owner's mock notes, 2026-10-19

The owner's mock notes of 2026-10-19, with the answers to the questions asked:

1. Import: only the copy buttons; the prompt and document text boxes are hidden.
2. "Start again" links become buttons.
3. Paper settings fields align.
4. One back link on the review screen, styled.
5. Once every question is decided, the build panel sits at the top; panel restyled.
6. The "question IDs this import created" panel is removed everywhere (IDs stay in the bank).
7. **Sections follow the document** (owner): a mock always keeps the paper's
   sections in the paper's order, whatever the timing. One overall timer = free
   movement across sections; a timer per section = sat in order, locked once left.
   The parser reads each section's minutes from the paper and prefills them.
   Supersedes the 2026-09-21 rule "one implicit untimed section or fully sectional".
8. The last question has a submit button (last of an earlier section: next section).
9. Leaving a proctored test shows a popup, not a banner. Still warn and log only.
10. A student's mock page shows their analytics once they have sat it (student only).

### Also done

- The manual mock editor and the ID-list mock document follow the same rule:
  titled sections are kept under an overall timer; no titles = one "All
  questions" section as before. Over 10 paper sections under an overall timer
  still collapse to one block (the editor shows 10 slots).
- The parser reads a top-level `"sections": [{ "name", "minutes" }]` (prompt
  rule 14, Gemini schema) and stamps `sectionMinutes` on each staged question;
  the build step prefills the minutes and preselects per-section timing when the
  paper timed every section. Forcing one section at staging drops the minutes.
- Free mode with several sections: the section tabs move between sections
  (`type="button"`, so Enter still saves and moves on) and the palette shows the
  current question's section.
- The import pages' back links are header buttons; the in-page duplicates and
  the step trail's double numbering are gone.
- `ui-audit-fixture.mjs` publishes its mocks (stale since D41 drafts).

### Migration

`20261019100000_untimed_sections_follow_the_paper.sql`: expand only, **not
applied** to the hosted database. Until it is, building an overall-timer mock
with more than one section is refused ("structure"); everything else works.

### Verification, 2026-10-19

- typecheck, lint, 648/648 tests, production build: pass.
- `coverage/mock-notes/shots.mjs` against the ui-audit fixture on a local
  production build (hosted database), 11/11: analytics on a sat mock's page;
  "Save and go to next section" on a section's last question; the proctor popup
  opens and closes; copy button only, no prompt box; "Start again" is a button;
  build step above the review with 40 min prefilled and per-section timing
  chosen; no question-ID panel; one header back button. Screens judged by eye.
  Teardown: counts back to baseline, seeded import rows 0.
- **Not verified:** sitting a mock with several untimed sections (needs the
  migration), the "Save and submit" label on a paper's very last question (same
  code path as the section one), a real Gemini call returning `sections`.

## UI refresh slices 1 and 2

Moved from `CONTEXT.md` on 2026-10-21, unchanged.

All of slice 1's questions are settled (D25-D31 in the untracked
`docs/decisions/2026-10-12-decision-statement.md`):

- **Inter** for body and headings, platform-wide; the exam screen's own styling
  stays CAT-like and untouched.
- **The original colours**: ink rail `#182b50`, cream page `#faf5e6`, navy
  primary buttons, gold for progress and the current nav item, rust for
  emphasis and danger only.
- **The AfterBoards card shape**: 20px cards, no shadows, pill primary buttons,
  larger type, one motion curve. The sidebar keeps its line icons.
- **No gamification, no illustrations, no emoji.** Never copy AfterBoards' logo,
  wording, orange or the licensed MADE Gentle font.

Slice 2 (desktop first, D52) merged as #85; a mock opens in its own window on
Start (#87; popup refused or no JavaScript falls back to the same tab, full
screen kept). **Owner:** the exam window closes as the result renders, so the
result shows on the refreshed dashboard; showing it in the exam window is one line.


## Bulk student creation and emailed links, 2026-11-06

Clause 2.1 and Annexure A; Technical Brief 5.3. Branch `feat/bulk-students`.

- **Upload** (`/admin/users/bulk`, third card on Users): a CSV whose first row
  names the `name` and `email` columns (matched loosely, any order; Excel's
  byte-order mark handled), up to 100 students. `readStudentSheet`
  (`src/features/admin/bulk-students.ts`, tested) applies the single-user name
  and email rules (`validateIdentity`, split out of `validateNewUser`), and
  flags repeats within the sheet; the action then refuses any address that
  already has an Auth account, in any organisation. **Any problem creates
  nobody** and lists the rows to fix.
- **Creation:** `inviteUserByEmail` two at a time (each about 2.6 s, Resend
  allows 2 a second; `maxDuration = 300` on the page), then every profile in one
  insert through the admin's own session client. Any failure deletes every
  identity the upload made (profiles cascade) and says how many invitation
  emails had already gone out.
- **Emailed links:** both templates (`supabase/templates/invite.html`,
  `recovery.html`) link to `/auth/confirm?token_hash=...&type=...`, a page with a
  Continue button, so a mail scanner opening the link spends nothing. The button
  runs `verifyOtp` server-side, then `/auth/set-password` (the single-user
  password rule) and the dashboard. A used or expired link lands on
  `/login?error=link_expired`, which points at **Forgot your password?**
  (`/login/reset`, the same answer whether or not the address exists).
  `otp_expiry` goes from one hour to a day so an invitation survives overnight.
- **Shared code:** `/auth/confirm` added to the middleware's public paths
  (`src/shared/db/supabase/middleware.ts`), the only way a signed-out visitor
  can reach it.
- **Single creation is unchanged**: it still sets a password and sends nothing.

### What is not verified

- The compensating delete after a failure part-way through an upload: no way
  was found to force one against the hosted project.
- The new templates, until `config push` after the deploy; a real invitation
  clicked from an inbox; a full class of 100 against Vercel's time limit.
## UI cleanup pass, 2026-11-06

Branch `feat/ui-cleanup`. Guided by the public `plugin87/ux-ui-agent-skills`
repository (its rule files on accessibility, components and spacing), read as
reference only: nothing from it was installed, run or copied. The Client's look
(Inter, navy and cream, the AfterBoards card shape; D25-D31, D52) is unchanged.
No behaviour, query, action, migration or policy change.

- **Focus visible at 3:1.** Gold on white or cream is 1.6:1, so: text inputs
  take an ink border on focus under the gold halo (as the ARS builder already
  did); the card links (`.course-card--link`, `.home-row`) and bare checkboxes
  use the rust ring every other link uses; rust on the ink rail is 2.2:1, so
  rail links and buttons ring in gold (8.7:1). Screens with the sticky title
  bar get `scroll-padding-top` so a focused control is not hidden under it.
- **Text contrast at 4.5:1.** Placeholders `#8e96a5` (3.0:1) to `--muted`
  (5.0:1); `.section-label`, the builder's hints and field details and the
  preview's empty line from ink at 45-55% to `--ink-70` (5.2:1); the ARS round
  number from `#8290a4` to `--muted`.
- **Loading is not disabled.** A pending `SubmitButton` kept the disabled
  dimming (0.45: `.button:disabled` outranked `.button--pending`). It now keeps
  full strength with a small CSS spinner beside its pending label (still
  disabled against a second submit; the spinner stops under reduced motion).
  The exam's confirm button uses `SubmitButton`, so it shows this too.
- **Names, labels and hierarchy** (audit M6, the last one left): the round
  builder's sections are `h3`, not `h4` under an `h2`; its two "✕" buttons say
  "Remove question" / "Remove this section" to a screen reader; the preview's
  disabled controls are tied to their labels.
- **One action, one variant.** The in-row "Remove" buttons (round builder,
  ARS rounds list, curriculum items, report template components) use the rust
  danger variant, as the other removals already did. Grant/remove-access
  toggles are unchanged (reversible, and a column of rust would shout).
- **A hidden overflow shows itself** (audit L6): the phone nav strip has a
  light shade at the edge that has more behind it, CSS only.
- **Targets and motion:** pagination links are at least 24px tall; the home
  rows' hover lift stops under reduced motion like the other lifts.
- **Empty states:** the curriculum builder's empty document and mock pickers
  say where to make the first one.

**Deliberately not applied** from that repository: a native-`<select>` ban
(needs a custom listbox component, a behaviour change), no one-sided borders
(the builder's gold rule is the Client's look), its type scale and 2.5x display
ratio, mobile-first CSS (D52 is desktop first), dark mode, design-token JSON and
its gate scripts, its no-em-dash copy rule, and danger styling on reversible
access toggles.

## Form conditions and answer checks, 2026-11-07

Branch `feat/ars-mu-r1`. For the Masters' Union application (owner's decisions,
2026-11-07: only what the student-facing portal shows; the code's "Required"
marks enforced; phone, email, result and year checked; no review, no dates).

- **Conditional sections** (`showWhen` on a section: an earlier question on the
  same page `equals` or `notEquals` a value). Hidden by CSS `:has()` in
  `round-form.tsx`, so it reacts as the student picks and still works without
  JavaScript; a browser without `:has()` shows everything. The server drops a
  hidden section's answers on save (uploads kept) and skips its required
  fields on submit. This reverses the 2026-09-18 "no conditional fields" call.
- **A note section:** a section with a description and no fields is valid.
- **Field checks** (`answer-checks.ts`, tested; moved out of
  `submission-actions.ts`): `format` email or phone (Indian mobile, stored as
  ten digits), `min`/`max` on numbers and on a `month_year`'s year, `pastOnly`
  dates (India's date), `scoredBy` (a result read against its marking scheme:
  Percentage 0-100, CGPA 0-10, Grades like A1; other schemes free text),
  `maxSizeMb` on a file (below the 50 MB bucket limit).
- `month_year` now renders as `<input type="month">` (it was a plain text box).
- **The import** reads all of these; a condition or a result names its question
  by label, the most recent one on the page. The round builder cannot set
  them but keeps them, since it never rewrites an existing field.
- **MU R1** is a private import file, `Context/ARS - Masters' Union - R1
  import.json`: 4 steps, 36 questions, read from the portal's own code.

## Upload from the curriculum builder, 2026-11-10

Branch `feat/programme-uploads`, PR #116. Owner's request: uploading a video or
document should happen from the programme's curriculum builder, landing in the
library and in the chosen section in one step, instead of uploading in Videos or
Documents first and then picking it in the builder.

- No migration. The existing upload flows stay as they are (video: VdoCipher
  policy, row first as `pre_upload`, browser posts to VdoCipher; document:
  signed Storage URL, object first, row second). Each takes an optional
  placement `{courseId, sectionId}`.
- The section is checked against the programme **before** anything is uploaded,
  so a bad placement never leaves a stray library entry.
- One helper, `appendCurriculumItem` (`src/features/curriculum/append-item.ts`,
  not a `"use server"` file, so it is not a public endpoint), puts an item at the
  end of a section. The builder's own Add uses it too. RLS and
  `private.validate_curriculum_item` still decide what may be inserted.
- If the library row is written but the item is refused, the upload still
  completes and the builder says the file is in the library but not the section.
- Picking an existing video or document from the library stays.
- A document uploaded from a programme returns to the programme from the form
  (`window.location.assign`), not by a Server Action redirect: called from the
  submit handler, the redirect back to the page it was on was swallowed (row and
  item written, page never moved, no message). Found by the headless check.
- The new unit test caught a real defect first: the forms send the programme id
  as a number and `parsePositiveId` reads strings, so every upload from the
  builder would have been refused.

**Not verified:** a real browser; a real video placed end to end (see the
verification log, 2026-11-10).

**Left on the Client's VdoCipher account:** "Probe video 1794294142909", id
`ee90134230a74d149dba4610cfe79114` (no library row). VdoCipher refused every
delete with 423 "Write actions are temporarily paused". Delete it with
`DELETE /api/videos?videos=<id>` once VdoCipher allows writes again.

**Not in this branch:** creating a test from the builder, and a programme
importer.

## MU mocks, 2026-11-10

Data only, no code. The owner's settings: the document's own mock titles,
sections and question order; one 2-hour clock with free movement between
sections (no sectional timer); one attempt; proctored; phones allowed; no
negative marking; drafts until the owner publishes.

- **MU Mock 1 to 7**, mock ids 1-7, from bank questions 1034-1348: 45 questions
  each, in three untimed sections of 15 in document order (Quantitative
  Aptitude, Logical Reasoning, Data Interpretation). A set's passage sits just
  before its first question (every DI section has four sets; Mock 4's Logical
  Reasoning has two).
- Saved through `save_mock` as the organisation's admin by a one-off local
  script (`coverage/question-import/mocks.mjs`, gitignored). Instructions:
  "Switch between sections anytime. No negative marking."
- **Verified** by a read of the hosted database: seven drafts, 120 minutes,
  penalty 0, one attempt, phones allowed, proctoring on, 3 sections with no
  section time, 45 questions each, no grants. Every question's bank section
  matched the document's heading.
- **Not verified:** none has been opened or sat in a browser.

## Instructions before a mock starts, 2026-11-10

Branch `feat/mock-instructions`, PR #118.
Owner's request, 2026-11-10: "Attempt mock" went straight into the exam in the
new window. It should open the new window on an instructions page, with a
button there that starts the test. Also: the exam screen still showed the old
"C" mark instead of the Cospire logo.

### Owner's answers

- The clock starts at Start test on the instructions page, not when it opens.
- The mock's page in the dashboard becomes a short summary with the button.
- No "I have read" tick, only the button.
- An attempt already in progress skips the instructions and resumes.
- A phone opens the same page in a new tab (or the same one), then Start.

### What changed

- New route `/student/mocks/[id]/start` (with its own `loading.tsx`): the
  instructions in the exam's frame, `MockInstructionsScreen`. The Start form
  (`startAttemptAction`, unchanged) lives only there, so nothing is written to
  `attempts` until Start is pressed. An open attempt redirects to itself.
- `/student/mocks/[id]` shows the fact chips and an "Attempt mock" link
  (`AttemptLink` in `own-window.tsx`): it opens the start page in the exam
  window; with the popup refused or no JavaScript it is a plain link. The old
  `?start=1` auto-submit is gone.
- A refused start (`phone`, `limit`, `failed`) returns to the start page.
- `StudentMock` carries `proctoringEnabled`, for the proctoring line.
- The exam bar and both exam skeletons show `/cospire-wordmark.png`.
- No migration, no policy change, no shared code.
- **Not shown: the number of questions.** A student cannot read `questions`
  before an attempt, so a set's passage cannot be told from a question without
  a database function. Duration and sections are shown.

### Verification

- `typecheck`, `lint`, `test` (666), `build`.
- `scripts/verify/test-engine-sit.mjs` on a local production build (3070)
  against the hosted database: **55/55**, counts back to baseline. It reads the
  instructions and starts every paper from `/start`, and a phone is refused
  there. The script had been failing since mocks gained a draft state (its
  student saw no mock); it now publishes its fixtures.
- `ars-aptitude.mjs`, `exam-fullscreen.mjs` and `ui-audit-flows.mjs` had their
  start steps repointed and were **not run**.
- **Not verified:** anything in a browser. The window opening on the
  instructions, full screen from Start test, the logo's size in the exam bar,
  the phone tab.

## The feedback board, 2026-11-11

Branch `feat/feedback`, PR #119.
Owner's request, 2026-11-11, after the Client call: a place on the portal where
anyone on the Client's side logs a thought (a title, the thought, urgent or
not, screenshots) with **no login**, and a second link where the owner sees
every thought, answers it and sets a status. An email to the owner on each new
thought. One thought, one answer; no threads.

### How it works

- One route, `/feedback/[code]`. The code is compared (constant time) with
  `FEEDBACK_CLIENT_CODE` and `FEEDBACK_OWNER_CODE`; anything else is a 404. A
  code under 24 characters counts as unset, so the page is off until both are
  set. Changing a code kills the old link.
- **The Client's link** shows the form and every thought with its status and
  the owner's answer. **The owner's link** shows every thought with a status
  select and an answer box.
- `feedback_thoughts` and the private `feedback` bucket (images, 5 MB) have
  **no policies**: RLS on and forced, no grants to `anon` or `authenticated`.
  Nobody is signed in, so no policy could say who may read; the server
  (`src/features/feedback/store.ts`, secret-key client) is the only way in, and
  every action checks the code itself.
- Screenshots go browser to storage on a signed upload ticket (no media through
  the app server); they are shown through ten-minute signed URLs.
- At most 20 new thoughts an hour, board-wide. That also bounds the emails,
  which share Resend's daily allowance with student invitations.
- The email goes through Resend's HTTP API with `RESEND_API_KEY` to
  `FEEDBACK_NOTIFY_EMAIL`. Best effort: a thought is saved either way.
- The page sends no referrer and is marked noindex, since the URL is the key.

### Shared code touched (owner asked for a page with no login)

- `src/shared/db/supabase/middleware.ts`: `/feedback` added to `publicPaths`.
- `.env.example`: the three new names.

### State

Migration `20261111100000_feedback_thoughts.sql` **applied 2026-11-11** by the
agent on the owner's word (`supabase db push`, the one pending migration): RLS
on and forced, 0 policies, no `anon`/`authenticated` grants, bucket private.
The owner set `FEEDBACK_CLIENT_CODE`, `FEEDBACK_OWNER_CODE` and
`FEEDBACK_NOTIFY_EMAIL` in Vercel. `scripts/verify/feedback.mjs` 18/18 on a
local build. **Not verified:** the notification email, and anything in a
browser (pasting a screenshot, the form itself).

## Shared modules, Phase 1 (migrations), 2026-11-18

Shared modules (D61), **Phase 1 only: the migrations**, built to
`docs/design/shared-modules.md` (agreed, #123, decisions of 2026-11-13). Merged
in #124 on 2026-11-18, after an independent Opus review approved it.

### State

The five migrations were **applied 2026-11-18** to the hosted database by the
coordinating agent with `supabase db push`, after that review. Then
`scripts/verify/modules.sql` ran against the hosted database: **69/69 checks
passed**, rolled back, no rows left (`modules` 0, `section_modules` 0). Postgres
17.6. `src/shared/db/types.ts` is not regenerated in Phase 1; it needs the
Phase 2 code and is regenerated there.

- Owner: Claude, 2026-11-18. Owned files: `supabase/migrations/202611181*`,
  `scripts/verify/modules.sql`.

### Migrations

| File | Does |
|---|---|
| `20261118100000_modules.sql` | `modules`, `section_modules` (RLS forced, admin 4 verbs, student SELECT); `sections.kind` + one mocks section per programme; `curriculum_items.module_id`, `section_id` nullable, exactly-one-parent check; mocks-section triggers; `private.student_reaches_module`; `student_has_programme_item` and the `curriculum_items` SELECT policy gain the module path |
| `20261118100100_item_progress_course.sql` | `item_progress.course_id` (FK, on delete cascade), backfill, fill trigger, NOT NULL |
| `20261118100200_item_progress_course_key.sql` | PK becomes `(student_id, course_id, item_id)`; legacy unique `(student_id, item_id)` kept |
| `20261118100300_item_progress_course_policies.sql` | `private.course_has_item`, 3-arg `student_may_record_progress`; insert/update policies use it |
| `20261118100400_attempts_course.sql` | `attempts.course_id` (FK, on delete set null (course_id)); `guard_attempt_write` checks the programme, counts `max_attempts` per programme, fixes `course_id` |

### Departures from the design (all for expand and contract)

- **Fill trigger on `item_progress`:** the deployed actions send no `course_id`;
  the trigger fills it from `item -> section -> course` so NOT NULL holds.
  Dropped in the contract step.
- **Legacy unique `(student_id, item_id)` kept** beside the new PK: the deployed
  upserts use `onConflict: "student_id,item_id"`, which errors without it. So,
  until the contract step drops it, one progress row per student per item: true
  per-programme rows for a shared item start only then. `modules.sql` simulates
  that drop inside its rollback.
- `attempts_one_open_idx` (one open attempt per student per mock) left as is;
  Phase 2 decides.
- `delete_content` (D54) not extended to modules. Its programme preview does not
  count module-item progress (the course FK cascade does delete it). Phase 2.

### Verification

- All six files parse with `libpg-query` (PostgreSQL 17 grammar); PL/pgSQL bodies
  not parsed, before the apply. The hosted database is 17.6 (read-only check),
  with 0 `item_progress` rows at that time.
- `scripts/verify/modules.sql`: 69/69 against the hosted database after the apply,
  rolled back. See `docs/context/verification-log.md`, 2026-11-18.

### Phase 2 (next)

Module screens must not ship before the contract step.

- App code writes `course_id` on `item_progress` and attempts.
- Types regenerated (`npm run db:types`).
- The contract migration drops `item_progress_student_item_legacy_key`,
  `item_progress_fill_course` and the 2-arg `student_may_record_progress`.
- The delete preview's `progressRows` (`supabase/migrations/20261017110000_delete.sql`,
  line 215) counts by `course_id`. Its join through `sections` misses module items,
  which have no section.

## Shared modules, Phase 2 (contract step), 2026-11-18

Shared modules (D61), Phase 2: the app writes and reads progress per programme,
and the expand-step scaffolding from Phase 1 is removed. No screens.

### State

Branch `feat/modules-2`. Migrations `20261118100500` to `20261118100700` are
**written, not applied**: the coordinator applies them right before merging.
`src/shared/db/types.ts` regenerated from the live schema (Phase 1 applied; the
two new migrations change no column, so the types hold after them).

### Code

- `record-progress.ts` and `record-video-progress.ts` send `course_id` and upsert
  on `student_id,course_id,item_id`; the video action takes `courseId` first, passed
  down from the programme item page through `VideoPlayer` and `TrackedVideoFrame`.
  `getResumePosition(courseId, itemId)`.
- `readProgress` reads `course_id` on progress rows and submitted attempts and splits
  them with `progressByCourse` (pure, unit tested): a row counts only in its own
  programme, a test only for an attempt with that `course_id`. Attempts with a null
  `course_id` (direct grants, every attempt before this) count in no programme.
- A test item links to `/student/mocks/<id>?course=<programme>`; the mock page,
  its start page and the start form carry it; `startAttemptAction` inserts
  `course_id` (checked by `guard_attempt_write`, never trusted). Without `?course`
  an attempt is a direct-grant one, `course_id` null. `getStudentMock` lists only
  the attempts of that context, matching how the database counts `max_attempts`.
- `attempts_one_open_idx` kept per student per mock (Phase 1 left it to Phase 2):
  an open attempt from another context is resumed by `startAttemptAction`'s
  existing open-attempt lookup rather than a second paper being started.
- **Review fixes (#125).** (1) Attempt-limit bypass: a student reaching a mock only
  through programme P could use P's attempts, then start it from the plain mock
  page into the null bucket. `20261118100700` makes `guard_attempt_write` refuse
  a null `course_id` from an untrusted writer without a direct `content_access`
  mock grant; `startAttemptAction` with no `?course` uses null for a direct grant,
  else the one held programme containing the mock (`resolveAttemptCourse`, pure,
  unit tested), else refuses with "open it from the programme". (2) Hidden running
  attempt: `getStudentMock` always includes the open attempt whatever its
  programme, and the home "Continue" and Mock tests links carry `?course=` of the
  open attempt (`mockPageHref`).
- `scripts/verify/modules.sql` is a Phase 1 snapshot: after the contract step its
  legacy-key and null-attempt probes no longer hold. `modules-2.sql` supersedes it.

### Migrations

| File | Does |
|---|---|
| `20261118100500_item_progress_contract.sql` | Drops `item_progress_student_item_legacy_key`, the `item_progress_fill_course` trigger and its function, and the 2-arg `student_may_record_progress` |
| `20261118100600_delete_preview_progress_by_course.sql` | Replaces `content_delete_preview`: a programme's `progressRows` = `item_progress where course_id = p_id` (was a join through `sections`, which misses module items). Otherwise the 20261017110000 body |
| `20261118100700_attempts_null_course_needs_direct_grant.sql` | `guard_attempt_write`: a `course_id` null attempt from an untrusted writer needs a direct mock grant. Otherwise the 20261118100400 body |

### The window between apply and merge

The old code still deployed upserts progress with `onConflict: "student_id,item_id"`
and no `course_id`. Once `20261118100500` is applied that upsert fails (42P10, no
matching unique index) and saves nothing until the merge deploys: opening a
document still opens it (the error is ignored), "Mark as read" returns to the
programme with `?progress=failed`, and video position reports fail silently.
After `20261118100700`, the old start action (no `course_id`) is refused for a
mock reached only through a programme ("could not be started"); direct-grant
mocks, every mock students sit today, are unaffected. Nothing else changes:
reads, documents, videos and the delete flow work.
The new code works against the database before or after the apply.

### Verification

`scripts/verify/modules-2.sql`: 16/16, spliced and rolled back, against the hosted
database; fails unspliced at its first check, and without `20261118100700` at the
null-programme probe. See the verification log, 2026-11-18.
Not run over HTTP or in a browser.

### Next

Module screens (library, module page, programme page with subjects and attached
modules, student module pages); `getCurriculum` does not yet read module items.

## Shared modules, slice 3 (admin module library), 2026-11-18

Branch `feat/modules-3`, to `docs/design/shared-modules.md` section 5 (admin). Phases 1 and 2 are live.

- **Library** `/admin/modules`: paginated (25), title search, "used in N programmes" (distinct programmes, so two subjects of one programme count once: `programmesByModule`), create form; linked from the admin nav and the admin home. Code in `src/features/modules/**`, thin routes in `src/app/admin/modules/**`, each page with its own `loading.tsx`.
- **Module page** `/admin/modules/[id]`: rename, ordered items (video, document, test, reading) with move and remove, programmes it is attached to (read-only; attaching is slice 4), add from the library pickers. It reuses the curriculum builder's `Hidden`, `MoveButtons`, `RefSelect` (now exported), `planMove`, `listPickerPage` and a shared `loadItemTitles` extracted from `getCurriculum`.
- **Upload-from-builder not adapted:** the video and document upload actions carry a programme `Placement` and redirect to `/admin/courses`; adapting them touches two other features. Upload to the Videos or Documents library, then add it here.
- **Duplicate**: title plus " (copy)" (cut to 200) and all items in order; attachments are not copied; a failed item copy deletes the new module.
- **Delete** (migration `20261118110000_delete_module.sql`, **not applied**): `content_delete_preview` and `delete_content` replaced with their live bodies plus kind `module`, same security settings and grants. Preview returns `attachedTo` (programme titles) beside the counts; allowed while attached (decision 4). Delete removes the module, its `section_modules` rows and items (and their progress) by cascade; library content stays. The screen shows "Attached to N programmes: ..." and the existing three steps and typed name apply.
- **Verification:** `scripts/verify/modules-3.sql` 16/16 against the hosted database with the migration spliced in (rolled back); unspliced it fails at its first check. The `sections(course_id, courses(title))` embed was confirmed to resolve over REST. Typecheck, lint, 691 unit tests, `next build` pass. Not run in a browser or over HTTP as an admin.

## Shared modules, slice 4 (programme page: attach modules), 2026-11-18

Branch `feat/modules-4`, to `docs/design/shared-modules.md` section 5 (programme page). No migration: `20261118100000` already holds the unique key (`section_modules` PK), the partial unique index for one mocks section and the triggers.

- **Subjects** are sections of kind `subject`: add, rename and add, remove and reorder unchanged; the builder relabels them "subject". Video, document and reading forms offer subjects only; `addItemAction` refuses a non-test item aimed at the mocks section with a sentence (`mocks-tests-only`) before the trigger has to.
- **Attach** (`src/features/modules/actions/attachment-actions.ts`): a searchable (`?mq=`), paginated (`?mpage=`, 25) picker over the library, a subject select, attach to the end. A second attach of the same module to one subject is the PK violation (23505), shown as "already attached" (`attachFailure`). Detach and Up/Down reorder by `section_modules.sort_order` (`planMove`, sequential like the item builder).
- **Each attached module** shows its title (link to `/admin/modules/[id]`) and item count (`modules(curriculum_items(count))` embed, `listAttachedModules`).
- **Subject tests:** direct items in a subject work as before.
- **Full mocks:** "Add full mocks" creates the single `mocks` section (second attempt: 23505 shown as "already has"); it takes test items only and no modules. Its page controls reuse the section move/remove.
- **Not done:** the student side (subjects, modules, a Mocks tab) is a later slice; the student programme page still lists a mocks section as a plain section. Upload-from-builder offers subjects only.
- **Verification:** `scripts/verify/modules-4.sql` 11/11 against the hosted database (rolled back). Typecheck, lint, tests, build pass. Not run over HTTP or in a browser as an admin.

## Shared modules, slice 5 (student side), 2026-11-18

Branch `feat/modules-5`, no migration. The student programme page lists its subjects in order (kind `subject`); each subject shows its attached modules as cards with an items-complete meter, then its direct items. The programme's `mocks` section is a separate "Full mocks" block after all subjects whatever its sort_order. New page `/student/programmes/[id]/modules/[moduleId]` (with its own `loading.tsx`) lists the module's items in order; each opens the existing item views, so progress is written with this `course_id` and a test starts with `?course=`. It is a 404 unless the module is attached to that programme and RLS shows it; access is never re-checked in app code. Progress counts only this programme's `item_progress` rows and attempts (`progressByCourse`), so one module shows independent progress in two programmes; an item reached twice in one programme counts once (`uniqueItems`). The programme list cards and the programme total include module items. Pure logic (`summariseProgress`, `uniqueItems`, `splitSections`) is unit-tested in `curriculum.test.ts`. The reading/video item page also finds items inside attached modules; its back link goes to the programme, not the module (changed in slice 6). Not seen in a browser.

## Shared modules, slice 6 (polish and wrap-up), 2026-11-18

Branch `feat/modules-6`, no migration. An item opened from a module page returns to it: the link carries `?module=<id>` (`studentItemHref`), the item page accepts it only as a positive integer naming a module attached to that programme (else the programme is the way back, no error), and the reading and video back links, the document-open and "Mark as read" forms (hidden `moduleId`, parsed with `parsePositiveId`) and their redirects (`studentReturnHref`, including `?progress=failed`, which the module page now shows) all go to `/student/programmes/[id]/modules/[moduleId]`. The module page is revalidated after a write. **Upload from a module page: not done.** The video and document upload actions, their client forms and ticket checks all take a `{courseId, sectionId}` placement validated by `sectionInCourse`; a module target is not a small change to them. Items still go into a module from the library pickers. `CONTEXT.md` now records the build as complete; still owed: the owner's browser click-through, the programme importer, sub-topics, the Client's DSAI answer and the ShareLane chunks.

## Shared modules, audit fixes (slice 7), 2026-11-18

Branch `fix/modules-audit`, no migration. The mock page with no `?course=` now resolves the programme as `startAttemptAction` does (`courseForPlainStart`, moved to `queries/student-mocks.ts`: a direct grant is the null bucket, else the single held programme), so a mock reached only through a programme shows that programme's attempts instead of "0 used". `mockPageHref` carries the latest attempt's `course_id`, open or submitted. The attempt count on the mock card and page counts within one programme bucket (`attemptsIn`, `attemptsCourse`), as the database guard does; before, the card summed all programmes ("2 of 1"). Detach and reorder of an attached module check the subject belongs to the programme in the URL (`sectionInCourse`, as attach does). Pure logic is unit-tested in `attempt-course.test.ts`.

**Accepted limits** (whole-build audit):

- Detaching a module keeps its progress rows; re-attaching restores them.
- Deleting a programme moves its attempts to the null bucket.
- Duplicating a module is not one transaction; a rare failure leaves an empty "(copy)".
- The OR join in the grant helpers is not index-friendly: fine at 100 users, rewrite as a UNION if the library grows.

## Student home fixes, feat/home, 2026-11-23 (D62-D66)

Home drops the "Student" eyebrow and "Next up"; lists every programme and each
ARS process the student holds as cards, with Documents, Mock tests and Analytics
as small links (the sidebar no longer has them). Sidebar: Home, Explore other
courses (placeholder, N20 open), Help pinned at the foot (placeholder; next
slice makes it a ticket form); ARS appears in the rail only with an ARS grant
(`studentHasArs`, session-read, RLS decides). Video completes at length minus
45 s (90% when 90 s or shorter), in `isWatched`, applied only by
`planVideoProgress` on the server. Programme page marks the first incomplete
module "Recommended next". VdoCipher iframe passes only otp and playbackInfo, so
no speed control is disabled by us; the player's own menu is expected to offer
it, not verified in a browser. No migration.

## End-to-End bundle grant (D62), 2026-11-23

Branch `feat/bundle`, no migration and no new table. An End-to-End enrolment is
the two existing `content_access` grants (`resource_type = 'course'`), the
programme's and the ARS process's, written as **one** INSERT statement, so both
land or neither does. `grantBundleAction` (in
`src/features/curriculum/actions/set-course-access.ts`) runs as the signed-in
admin's own client, so `content_access_insert_admin`, the role trigger and the
organisation check apply to both rows; it also reads both courses and refuses
unless one is a `programme` and the other an `ars_process` (the database checks
the organisation, not the kind). It writes `on conflict do nothing`, which needs
no UPDATE grant, so a grant the student already holds is skipped and the other
still written. The form ("End-to-End enrolment", student + ARS process, "Grant
both") is on a programme's page only. Revoking stays per grant, on each list.

**Bulk student creation** takes an optional programme and/or ARS process for the
whole class: the ids and kinds are checked before any invitation goes out, the
grants for every student go in one statement after the profiles, and a refusal
falls into the existing undo (every invited account deleted). No service key is
added: the admin client was already used there, for Auth only.

Not built: a stored bundle definition (nobody needs a named bundle; two selects
cover it). Not seen in a browser.

## One review queue, 2026-11-23

Owner's decision D65: help tickets and question reports share one admin queue.

- **Table** `support_reports` (migration `20261123100000`): `org_id`, `reporter_id` (defaults to `auth.uid()`), `kind`, `page` (1-500), `comment` (1-2000, not blank), `status` (default `open`), `resolved_by`/`resolved_at` (both set exactly when resolved, by a trigger from the session; reopening clears them), `created_at`, `updated_at`. Composite FKs to `profiles (id, org_id)`; indexes `(org_id, kind, status, created_at desc, id desc)` for the inbox and `(reporter_id, created_at desc)`.
- **RLS, enabled and forced.** A student inserts only their own row, in their org, open, and reads only their own; an admin of the org reads and updates; mentors and admins file nothing, mentors read nothing, nobody deletes. Column privileges do half: `authenticated` may insert only `org_id, reporter_id, kind, page, comment` and update only `status`, so a status named on insert, a resolver written directly or a rewritten comment is a 42501.
- **Student side.** `/student/help` holds a ticket form; the page the student came from (the `Referer`, cut to path and query) is stored with it. The button (`src/features/support/components/report-button.tsx`) is mounted in `RoleShell` for students only and opens a dialog that records `location.pathname + search` and a comment. **Where it is not:** the exam window (instructions, sitting) draws `ExamFrame`, not the shell, so it never covers the exam's controls; a document or video in full screen covers it. A question id is not captured: the result screen shows every question on one page with no per-question address, so the student names the question in the comment.
- **Admin side.** `/admin/support`, "Help & reports" under Management: option cards for Help tickets and Reported mistakes, kept as tabs; open by default, any status on the filter; Mark resolved / Reopen per row.
- **Not built:** email to the owner (Resend's free 100 a day is shared with invitations, and student reports have no cap); a rate limit on reports (100 users).
- Types: `support_reports` is typed locally in `src/features/support/support.ts`; regenerate `src/shared/db/types.ts` after the migration is applied.

## Prototype v9, 2026-12-13

**Source of truth for the look:** `Cospire prototype v9 (13 Dec meet).html`, kept
outside the repository in the parent folder (`C:\Cospire\`). The Client approved
it on 2026-12-13, with one exception: the font. **Keep Inter** until the Client
picks a font; the owner will say when.

**Owner's rulings, 2026-12-13:**

- Follow v9 wherever v9 and earlier decisions disagree. In particular, Mock tests
  and Analytics are top-level student menu items, which reverses the 2026-11-29
  "inside the course" note.
- Build all three roles now: student, admin and mentor.
- Build the admin and mentor **Inbox** from data the platform already stores.
  Anything v9 shows that has no data behind it is listed below, not faked.

## How the work runs

Claude (Opus) plans, writes the briefs, reviews every diff and runs the checks.
Sonnet 5.5 subagents write the code. There are no migrations and no
`package.json` changes.

| Phase | Who | Scope | Where |
|---|---|---|---|
| 0. Foundation | 1 agent | Tokens retuned to v9, the navy rail and v9 menus for all three roles, title bar, shared primitives (button, card, pill, table, tabs, empty state, page header), sign-in / reset / set-password, the error and not-found pages, skeletons | `Cospire-design` |
| 1a. Student | 1 agent, in parallel | Every `/student/**` screen, including the mock instructions, exam and result | own worktree off `feat/design` |
| 1b. Admin | 1 agent, in parallel | Every `/admin/**` screen; the Inbox replaces Overview | own worktree off `feat/design` |
| 1c. Mentor | 1 agent, in parallel | Every `/mentor/**` screen; Inbox, My students, Readiness reports | own worktree off `feat/design` |
| 2. Integrate | Claude | Merge 1a-1c into `feat/design`; typecheck, lint, test, build; open the PR | `Cospire-design` |

Each area agent styles its own screens in its own stylesheet. `globals.css`, the
shell and `src/shared/ui` are frozen after Phase 0.

## v9 screens with no data behind them (owner to decide)

Each is left out of the screen, not faked.

- **Mentor essay marking (likely an existing defect, not new):** a mentor's session
  has no SELECT policy on `mocks`, `mock_sections`, `mock_questions` or
  `questions`, so essays cannot be listed in the mentor Inbox and the essay panel
  on a mentor's attempt screen probably shows nothing. Mock titles show as "Mock
  attempt" for mentors for the same reason. Fix: a migration giving assigned
  mentors read access (owner to decide).
- **Mentor:** a "note to student" on a submission (no feedback table; only "Mark
  reviewed"); the date an off-platform round was held; private notes; "colleges
  applying to"; course progress % and last activity (activity_log is admin-only);
  interim reports; a mentor Help page (support reports are student-only).
- **Admin Inbox:** dismissing an account flag (flags are computed, not stored);
  reply-by-email and the question text on reported mistakes (a report stores only
  a page path and a comment); device and city on flags.
- **Admin lists:** students enrolled, item counts and Live/Draft on courses; item
  counts on modules; "students with access" on documents; attempts so far on mocks
  (attempts allowed is shown); round trail and student count on ARS cards; the
  live student preview beside the question editor; the mock builder's "at a glance"
  card and one-timer toggle; weight sliders on report templates.
- **Student:** college logos; "next item" text and item durations; the Explore
  catalogue and "Ask to join" (no catalogue of courses not held); mentor note and
  mentor card on ARS rounds; the SOP word counter and autosave; Strengths / To work
  on / Next steps summary cards on the report (they sit per component); grouping
  mocks by full / sectional / topic (no kind in the data); "revisit these topics"
  and time per question on results.

## Phase 0 (foundation), written 2026-12-13, not yet committed

Done in the working tree of `Cospire-design`:

- Tokens in `globals.css` retuned to v9 (white ground, `--canvas` #f1f3f8 behind
  the cards, navy ink, sky accent, `--moss` green, `--clay` red, `--ashoka` blue).
  Old names (cream, gold, rust, sage, paper-*, tint-*) now alias the v9 values.
  Font untouched: Inter via `--font-sans` / `--font-serif`.
- Shell: 248px rail, v9 menus for all three roles (`app-nav.tsx`), no top bar and
  no eyebrow (v9 has neither), page header is `.page-intro`, optional rail counts
  through `RoleShell navCounts`, skeleton matches. The current rail item is the
  tab that merges into the canvas, which is what v9's final stylesheet renders
  (its base rule is a sky pill, overridden in v4.1).
- Buttons, tags/pills, tables, tabs, forms, notices, dialog, empty state restyled;
  v9 pattern classes (.card, .row, .k, .g2-4, .stat, .num, .bar, ...) documented at
  the end of `globals.css`. `EmptyState` and the line drawings are in `src/shared/ui`.
- Sign-in, reset, set-password, confirm, error and not-found restyled.
- `/mentor/students` and the `/mentor/reports` list page are in the mentor menu
  but are not built yet (mentor agent).
- `scripts/verify/ui-audit-cdp.mjs` reads `.app-breadcrumb__here`, which no longer
  exists; that manual script needs its selector changed before its next run.

## Verification

- **Phases 1a-1c merged into `feat/design`** (mentor, admin, student, no conflicts):
  typecheck and lint clean, `npm run test` 739/739 in 56 files, `npm run build` ok.
- **Real browser, 2026-12-13:** production build on port 3090 with the
  `ui-audit-fixture` throwaway data (hosted database, torn down afterwards);
  `ui-audit-browser.mjs screens` over 53 signed-in screens of all three roles at
  1440px and 390px: no console errors, no failed requests, no horizontal overflow
  on a phone. The fixture sat a mock over HTTP through the new screens (started,
  answered, submitted, scored 5). An in-progress exam was screenshotted at both
  widths: server timer, sections, palette, mark-for-review, submit all render.
  New mentor pages (My students, a student, Readiness reports) render with data.
- **Defects found in the screenshots, sent back:** student ARS card (two chevrons,
  misaligned summary, truncated round names, stacked score); floating "Report a
  mistake" covering the last row; admin Create button chevron; admin course page
  ~4,800px tall with every add form open.
- `scripts/verify/ui-audit-fixture.mjs` started its mock at `/student/mocks/[id]`;
  the start form has lived at `/start` since before this branch. Fixed.

- Phase 0: `npm run typecheck`, `npm run lint` clean; `npm run test` 731/731.
  Nothing viewed in a browser.

## Prototype v10 feedback, 2026-12-16

The owner's "Final Feedback" on v9, with `cospire-prototype-v10.html` (in `C:\Cospire\`, outside the
repository) as the target. Diffed against v9 and carried into the app:

- Greeting in title case ("Good Afternoon, Priya") on the student home, the mentor inbox and the admin inbox.
- Card hover back to v10's light `--linen-2`; v9's darker `#e4e8ef` is gone. The row title still underlines on
  hover, because v10 keeps that rule.
- The sidebar avatar is navy `#2c4677` with yellow `#ffc24b` initials for mentors and admins; students keep the
  light blue one, as in v10.
- ARS timeline on the student process page: done dots `#4271c7`, the done line `#9dbcf0`, the pending line
  `#dbe6fa`, the current dot outlined in `#4271c7`.
- The back arrow is 22px with stroke 2, down from 28px.

Not carried over: v10's pill outline (`.tl .pill`), because the app's pills are tinted, not outlined; and v10's
responsive block (`.card.flush` scrolling sideways, tablet rail width, tabs without wrapping), because a flush card
that scrolls would clip the row menus that open inside it. Checked: typecheck, lint, 75 tests in the touched
features; not yet seen in a browser.


## fix/solution-figures (#143, merged 2026-12-18)


Walkthrough 4h: `[[figure:N]]` in a solution stayed as text and its picture was lost (12 MU Mock 1 solutions).

- Decision (owner, 2026-12-18): own column, not markers in text, and never `questions.images`
  (those are signed during the attempt and would leak the answer).
- Migration `20261218120000_question_key_solution_images.sql`: `question_keys.solution_images jsonb`, checked by
  `private.question_images_valid`; `save_question`, `approve_question_import(_into)` take
  `p_solution_images default null` (null keeps existing), old signatures dropped to avoid ambiguous overloads.
  Written by Opus. **Applied to hosted 2026-12-18** (`supabase db push`, owner approved); types regenerated.
- App (DeepSeek worker, Gemini 4 Hydrogen review via agy: no defects; Opus glance): import-spec scans the solution,
  import-actions attaches and passes paths, editor and import review edit them via `image-field`, result screen signs
  them server-side through shared `signAttemptImagePaths` in `attempt-view.ts`.
- Verified: typecheck, 809 tests, eslint on changed files. Not verified: migration on a database, MU Mock 1 end to end.
- Verified 2026-12-18: parsing `C:\Cospire\MU-Mock-1-model-answer.json` gives 49 items, 12 solutions with
  `solutionFigures` (figures 5-22), 0 markers left in solution text. Not verified: picture upload and display
  (needs a browser, PDF pictures are extracted client-side).
- To finish: import MU Mock 1 in a browser and check Quants Q4 picture on review and on a student result.

## fix/import-quick (#144, merged 2026-12-18)


Quick bugs from `C:\Cospire\ADMIN-WALKTHROUGH-2026-12-18.md`, all in the question import.

- 4b done: import warnings follow the paper's numbering, e.g. "Logical Reasoning, Q1 (16th overall)"; numbering
  restarts per section and counts DI sub-questions individually (the paper does: "DI Q15"). DI set row reads
  "<section>, DI set before question N". No section given -> "Question N".
- 4g done: `normaliseSectionName` in `import-spec.ts` maps Quants/Quant/QA -> Quantitative Aptitude, LR -> Logical
  Reasoning, DI -> Data Interpretation, VARC/Verbal -> Verbal Ability and Reading Comprehension (case-insensitive);
  LRDI/DILR and unknown names kept as given. Matching to the bank's own list and the "create new section?" prompt
  are part of the 4f confirm step, after launch.
- Built by DeepSeek worker; Gemini 4 Hydrogen review via agy: no defects; Opus fixed DI sub-question numbering
  (the brief had it wrong). Verified: typecheck, 836 tests, eslint.
- 3a done: "Start again" remounts the import screen under a new React key (all state resets) and replaces the URL
  with the clean start route; `?paste=1` applies to the first round only. Opus, unreviewed by Gemini.
- 5a done: `build-mock-options.ts` counts a DI set's live sub-questions per section and the panel shows
  "15 questions (4 sets)". Opus.
- 4j folded into item 6: the jitter is `approveImportAction` redirecting to its own page with `?notice=`, which
  re-shows the skeleton; same defect as the mock editor saves.
- 3e done: removed the "Takes about a minute... billed to the Client's own Google account" box and the PDF figure
  note (pdf.ts notes now empty; extraction unchanged).
- 3d done: `figurePlacement` in `import-review.ts`; step 3 shows "N figures in the paper, M placed" and names any
  unplaced figure. It reads `solutionFigures`, which arrives with PR #143: merge #143 first, or a solution-only
  picture shows as unplaced (true until #143, since it would be lost). Worker + Gemini review; Opus glance.
  Verified: typecheck, 840 tests, eslint.
- 3b done: `readPdf` takes an optional `onProgress(done,total)` per page; the upload field shows a native progress
  bar with "Reading page 3 of 12", then "Saving pictures 2 of 5". Word files show text only (no page count).
  Worker + Gemini review (no defects) + Opus glance. Verified: typecheck, 840 tests, eslint. Not seen in a browser.


## feat/build-all integration (P1-P7, M1-M5), written 2026-12-19

Integration branch for `HANDOFF-2026-12-18-build-all.md`. Everything below was built on lanes off this branch, reviewed (Gemini, then one rework) and merged back here; the owner opens the one pull request to main. Running notes as they stood, then the last two lanes.

Integration branch for HANDOFF-2026-12-18-build-all.md. Lanes branch from here, get one Gemini review
(orchestrator/review.sh with chunks/REVIEWER.md), one rework, then Astra merges them back here.
Owner gets a few large PRs instead of one per primitive.

Merged in: P1 layers (#147), P2 save pattern (#149), P3 ScrollPanel (#148), P4 SummaryCard (#150).
Their PRs can be closed in favour of this branch, or merged in order first; either way this branch contains them.

- `WorkPopup` (`kind: "work"` in PanelFrame, exported from panel.tsx / index.ts): ~90vw x 90vh, blurred dim scrim,
  optional `steps` slot, scrolling body, sticky footer; opened by `?panel=` like Panel/Modal (Back closes, refresh keeps).
- Unsaved changes: PanelFrame tracks input/change; Esc, close button and scrim ask "Discard your changes?" via
  `Dialog` (which now uses `useId()` for its title id); state resets when the URL changes under an open panel.
- Drawer fixed at 480px (`min(480px, 100vw)`); guard `src/shared/ui/layers.test.ts`.
- One layer at a time: one `panel` param, so opening another replaces it.
- DeepSeek V4 Pro worker; Gemini 4 Hydrogen review x2 (7 findings fixed, then 1 more fixed by Opus).
  Verified: typecheck, 845 tests, eslint. Not verified in a browser.
- Rework 2 (full-context Gemini review): dirty flag clears only via `usePanelSaved()` (called by the save pattern on a successful in-place save) or on unmount; resets only when the `panel` value changes; first-field focus skips hidden/disabled controls. Verified: typecheck, 845 tests.

Build-all P2: shared save pattern (ActionState, ActionToast, useSaveAction) lifted from #145; a successful in-place save calls usePanelSaved(). Verified typecheck, 851 tests; Gemini full-context review NO DEFECTS.
Stacked on feat/layers (P1); merge after it.

Chunk dev-p3: the shared `ScrollPanel` primitive (walkthrough 4i, 7) — a panel whose list scrolls inside
itself while header and actions stay fixed, with an optional narrow index column.

- Files: `src/shared/ui/scroll-panel.tsx` (server component), `scroll-panel-index.tsx` (client component,
  `"use client"`), `scroll-panel-status.ts` (pure types + `indexStatusClass`), `scroll-panel-status.test.ts`,
  one export line in `src/shared/ui/index.ts`, CSS under `/* ScrollPanel */` at the end of `src/app/globals.css`.
- The no-index path is a server component; only the `index` column needs JS, so it is split into a client file.
- Works without JS: index entries are `<a href="#id">` anchors, so the browser scrolls natively; with JS the
  click is intercepted and only the panel's own list is scrolled (never the page), and the clicked entry gets
  `aria-current`. Active is click-driven and starts null (no scroll-spy; the chunk did not ask for one).
- Status colours reuse tokens: ok → `--moss` (done), error → `--clay`, warn → `--sky`. **Decision:** there is
  no amber/warn token in the v9 palette (`grep --ok/--warn/--danger` finds only `--danger` = clay and moss);
  `--sky` is the only remaining distinct accent, so warn uses it to stay visually apart from ok and error.
  One-line change if the owner wants a different colour.
- Tested: `indexStatusClass` unit test (the test environment is `node`, no JSX transform, so no render test —
  consistent with `reorder.test.ts`/`panel-href.test.ts`). Not yet run in a browser.
- Gemini 4 Hydrogen review: 6 findings, fixed by the worker; Opus review: status read as plain words. Verified: typecheck, 845 tests, eslint. Not seen in a browser.
- Second rework (scoped lookup, mobile stacking, focus padding) and a third Gemini pass; Opus fixed the last real ones (no tabindex on focusable targets, warn-dot contrast, empty id, min height). Left: scroll padding polish.

Build-all P4: SummaryCard + SummaryCardGrid matching the D6 demo; Edit opens drawer/modal/WorkPopup via PanelLink (panel, extra, kind, panelTitle); h2 by default; blank lines skipped. Verified typecheck, 845 tests; Gemini reviews x3.
Stacked on feat/layers (P1); merge after it.

## P6 and P7 integration, 18 Dec
- One Gemini review per feature and one Sol rework. P6 passed 857 tests, P7 passed 869. Both passed typecheck, changed-file ESLint and context checks.
- P6 shares QuestionDisplay with the exam. Static markup and answer controls matched the original after whitespace normalization. Viewer navigation preserves panel parameters and updates optimistically. Check keyboard focus, exam parity and D7 timings in a browser when wiring M1.
- P7 asks for missing marks and section choices. P5 must create the named section from sectionlessSection when the bank is empty and mount a fresh step per paper. No data writes here.

## Admin migrations, 18 Dec
- 49d49da includes M3a learning content, M3b ARS and reports, M3c users and support, M5 home, and the first M4 mentor/student pass. All 873 tests, typecheck and production build passed on the combined tree. Changed-file ESLint passed after removing the duplicate support import and unused redirect.
- Kept the in-place support and cleanup actions together in the admin inbox. ARS process creation now uses the shared course action so validation stays in the drawer. Review corrections include keyboard access to confirmations, removal feedback, bounded lists, and direct links to creation panels.
- M4 rework 30bb828 retains failed inputs, restores focus and shows completion feedback on ARS submission and report release. Some mentor question editors and nested lists still need the D7 audit.
- P5 merged at 2854ecc. Combined typecheck, ESLint and 879 tests passed. Headless Chrome fixture exercised correction, recovery, approval focus and Back to Read without a repeat read. This is an in-memory shell. M2 owns route integration and durability.
- M1 (`lane/m1`, 2026-12-18) reviewed against D4, D5, D6 (`demo-mock-flow/index.html`) and walkthrough rows 5, 7 and 7a, then merged into `feat/build-all`. Review fixes on `lane/m1` before merge: unanswered-question warning on the Questions summary card (`countMockUnanswered`), keeping the Access drawer open with `ActionToast` per grant/revoke, Cancel + dirty-state cleanup when editing a question inside the viewer/preview, clearing `?q=` when opening bank selection, `mcq`/`mcq_multi` default negative-marking types, finite-number guard and match colour on sectional totals, and a sidebarless skeleton for `/admin/mocks/[id]/preview`.
- M2 and D7 guard underway. No authenticated browser timings or JS-disabled checks yet. M6 waits for owner confirmation of Gemini billing.

### M2 imports and row 1a (`lane/m2`, 2026-12-19)

- All four imports now run in the P5 `ImportFlow` popup (`WorkPopup`, one URL per layer, Esc asks before discarding): question-bank paper (`/admin/questions?panel=import`), mock from a paper (`/admin/mocks?panel=import-paper`), mock from a document of IDs (`?panel=mock-ids`), bulk students (`/admin/users`, `BulkStudentsImport`). The old pages (`/admin/questions/import*`, `/admin/mocks/import`, `/admin/mocks/import-paper`) and their loading files are deleted; those URLs now 404 (`next.config.ts` is the owner's, so there is no redirect).
- **Durable staging with no migration.** `question_imports` rows are immutable (`guard_question_import_write` blocks editing `raw`/`parsed`), so the read is staged once (with duplicate verdicts), the popup URL carries `batch=<uuid>` (`history.replaceState`), and a refresh or reopen resumes at the first step after Read (`ImportFlow` takes `initial`). Corrections the admin makes live in the browser until approval, where the server re-validates every question (`validateQuestion`) and calls `approve_question_import[_into]`; approval is idempotent per row. Corrections made before approval are lost on a refresh; the staged read is not. CSV (students) and mock-from-IDs paste are not staged: nothing is written until approval.
- Files: `question-bank/paper-import.ts` (pure: flags, status, defaults, `applyMissingAnswers`), `queries/paper-batch.ts` (load a batch), `queries/paper-approve.ts` (`approvePaperRows`, `buildMockFromBatch`), `actions/import-actions.ts` (`readPaperWithModelAction`, `stagePaperAction`, `approvePaperAction`, `approveMockPaperAction`, `discardPaperAction`), components `paper-import`, `paper-fix`, `paper-review`, `paper-mock-settings`, `paper-import-host`, `mock-document-import`. The model read is one seam (`reader.read` / `readPaperWithModelAction`) for M6; the copy-and-paste route is the fallback and still works.
- Walkthrough rows: 3 (no separate page), 4d (instant pending state, in-place step swap, no redirect and skeleton flash), 4b (warnings grouped, jump links naming section and paper number), 4i (fixed header, own `ScrollPanel` with a narrow index of question number and status), 4k (flagged apart from clean), 4j (one shape across the four). Row 4: "not valid JSON" now says where the answer stopped (`describeBrokenJson`, "the answer stops after question 38"). Paper settings appear only for the mock imports, inside the flow.
- Row 1a: an empty admin home (no courses or no questions, nothing in the inbox) shows "Set Cospire up", a five-step checklist (import questions, build a mock, create a course, add students, give access) with done steps struck through (`setupSteps` in `admin/inbox.ts`, counts in `loadAdminTotals`). The greeting already used the admin's profile name; on the hosted database one admin's profile name begins with "Cospire", which is data to rename in Users, not code.
- Also merged: `lane/d7-guard` without its `.github/pull_request_template.md` (the owner's): `same-screen-actions.test.ts` maps each route to its action modules and fails if an action redirects to its own route; `mock-actions.ts` fixed for it.
- Not done: Gemini reading (M6, waits for billing); no browser or D7 timing check (no `.env.local` in the worktrees, so nothing ran against the hosted database); the figure-flag step trusts "Keep it as it is" without a picture; paper duplicates offer only "add as different" or "leave out" (no link to an earlier paper's question).

## Course builder: alignment and in-place actions (feat/course-builder, 2026-12-19)

Admin course (programme) curriculum builder: alignment 3C and dead ends D4, D5, D6, D8 (owner decisions, 2026-12-19).

### Scope and files

- `src/features/curriculum/components/curriculum-builder.tsx`
- `src/features/curriculum/components/curriculum-panels.tsx`
- `src/features/curriculum/actions/curriculum-builder.ts`
- `src/features/modules/components/module-picker.tsx`
- `src/app/admin/courses/**` (only if needed; unchanged)
- `docs/context/branches/feat-course-builder.md`

Read-only imports: `src/features/modules/**` (attach/create actions, messages).

### Decisions

- **3C:** the Full mocks card header before the section exists is wrapped in
  `card__head-actions` with an `aria-hidden` 2.25rem spacer after "Add full mocks",
  so the button lines up with the subjects' "Attach module" button (each subject
  row ends in the 2.25rem `RowMenu`).
- **D4:** removed the Test option from the subject "Add item" panel. Subjects hold
  modules; existing mock items on subjects stay untouched and `addItemAction`
  still accepts them if submitted.
- **D5:** Full mocks > Add test with no mocks now links straight to the mock
  builder at `/admin/mocks?panel=new-mock` ("Build a mock").
- **D6:** Full mocks > Add test with no Full mocks section now shows an
  "Add Full mocks section" `SubmitButton` form wired to `addMocksSectionAction`,
  adding it in the same click. The panel then shows the D5 state.
- **D8:** Attach module with an empty library shows a name field + SubmitButton
  ("Create and attach") right in the panel. New action
  `createAndAttachModuleAction` (curriculum actions) validates the subject belongs
  to the course and is not the mocks section, inserts the module, appends the
  `section_modules` row; if the attach fails the new module is deleted. It
  returns existing message codes (`title-invalid`, `create-failed` from module
  messages; `module-attached` / `module-attach-failed` / `mocks-no-modules` from
  curriculum messages) so no shared message file had to change. When the card
  was opened without a subject (`?panel=attach-module` with no `?section=`), the
  create form offers a subject select; with no subjects at all it keeps the exact
  link `/admin/modules?panel=new-module`.
- **Not touching topic tests:** the mock picker was left alone; `mocks.is_topic_test`
  is not referenced (another chunk adds it; the mock picker will need to exclude
  topic tests then).
- **Review fix:** `Pager` now takes a `panel` prop; the mocks pager passes
  `"add-test"` (its Previous/Next links stay in the Add test panel) and the
  video/document pagers pass `"add-item"`.

### Verification

- `npm run typecheck`: first run failed with TS2345 on `finish(..., "create-failed")`
  (`create-failed` is not in `curriculumMessages`); fixed by returning
  `{ error: "create-failed" }` directly. Final run passed.
- `npm run lint`: passed (`eslint . --max-warnings=0`).
- `npm run test`: passed, 74 files / 1039 tests.
- `npm run build`: passed (Next.js 15.5.27; existing CSS warning on admin.css:544
  unchanged).
- Not run: a browser or HTTP click-through of the course builder screens. No
  migration, no database probe; the new action uses the existing modules /
  section_modules RLS policies.
- Usage check at checkpoint: five-hour 52% left, weekly 80% left.
- After the review fix (Pager panel prop): `npm run typecheck`, `npm run lint`,
  `npm run test` (74 files / 1039 tests) and `npm run build` all passed again.

## Dead ends D7, D10, D13 (feat/dead-ends, 2026-12-19)

Task: remove dead-end messages that tell an admin to go elsewhere, by linking
straight to the exact place (owner rule, 2026-12-19). Worktree:
`C:\Cospire\Cospire-dead-ends`, branch `feat/dead-ends` from `origin/main`.

### Owned files
- `src/features/ars/components/round-builder.tsx`
- `src/features/delete/components/delete-screen.tsx`
- `src/features/delete/queries/delete-preview.ts` (delete query the screen needs)
- `src/features/question-bank/components/mock-editor.tsx`
- `src/features/question-bank/list-params.ts`
- `docs/context/branches/feat-dead-ends.md`

### Changes

### D7 — ARS round builder, no mock tests yet
- `round-builder.tsx`: the Mock test card's empty-options hint now links
  straight to `/admin/mocks/new` (the new-mock screen route under
  `src/app/admin/mocks/new`) instead of plain text "Build one under Mock tests
  first."
- Returning to the round after creating the mock was not added: the new-mock
  redirect in `src/app/admin/mocks/new/page.tsx` drops query params and the
  create action redirects to the mock editor; both are outside this chunk's
  owned files. The spec calls returning "ideally", so the direct link is the
  smallest working change.

### D10 — Delete a mock linked to an ARS round
- `delete-preview.ts`: `DeletePreview` gains `blockedRounds: { courseId, id, name }[]`.
  When the preview RPC reports `blockedBy` for a mock, `getDeletePreview` reads
  the linked `ars_rounds` rows through the admin's own session
  (`config->>mockId = id`, ordered by id, limit 20). RLS scopes to the org.
- `delete-screen.tsx`: the linked-round notice now renders each round's name as
  a link to `/admin/ars/<courseId>/rounds/<roundId>`; falls back to the RPC's
  `blockedBy` text if no round row could be read.

### D11 — Mock built but ARS link failed
- `mock-editor.tsx`: `built-link-failed` is no longer a plain string in
  `buildErrors`. A server component `LinkFailedNotice` looks up the round that
  still waits for this mock's import batch: reads `batch_id` from
  `question_imports` for the mock's question ids, then reuses
  `findImportRound` (`src/features/ars/queries/round-import.ts`). It renders a
  link to `/admin/ars/<courseId>/rounds/<roundId>`, falling back to `/admin/ars`
  if no round is waiting.

### D13 — Question bank section in use
- `list-params.ts`: `buildSectionsHref` accepts the refused `sectionId` and
  encodes the in-use error as `error=in-use:<id>`; `parseSectionError` reads
  that form (plain `in-use` still parses, so existing tests and old links
  work); new `SectionErrorState` type.
- `section-actions.ts`: `deleteSectionAction` passes its parsed `sectionId` to
  `fail` on the `23503` path so the in-use redirect names the section.
- `sections-screen.tsx`: for `in-use:<id>`, the error notice renders a link to
  `buildQuestionsHref("/admin/questions", { sectionId })`, i.e.
  `/admin/questions?section=<id>`, labelled "Open the questions in this
  section". No page route change needed: the page already passes
  `parseSectionError(...)` straight through.

These two files (`section-actions.ts`, `sections-screen.tsx`) were outside the
original owned list; the orchestrator approved editing them for D13 on
2026-12-19.

### Verification
Run in `C:\Cospire\Cospire-dead-ends` after the D13 change (no dev server was
running):
- `npm run typecheck` — passed
- `npm run lint` — passed
- `npm run test` — 74 files, 1039 tests passed
- `npm run build` — succeeded (Next.js 15.5.27; first build showed the
  pre-existing autoprefixer warning in `admin.css`, second build clean)

Not verified: browser click-through of D7, D10, D11 or D13; no HTTP/SQL probe
was run against the hosted database.


### D11 reverted by the orchestrator (after Sonnet review)
Nothing in `src` emits `notice=built-link-failed`: `paper-approve.ts` discards `linkImportRound`'s result, so the message cannot appear. The linked notice (a `question_imports` query per render) was removed as code for a path that never runs. Real fix, if wanted: make `paper-approve.ts` surface a failed link, then link to `/admin/ars/<courseId>/rounds/<roundId>`.
D13 caveat: the filtered link shows active questions only; archived questions also block removal (needs a race or a crafted request to hit).

## Module admin: review findings and in-place upload (feat/module-admin, 2026-12-19)

Branch `feat/module-admin` from `origin/main` (`8569c3c`, 2026-12-19). Worker
scope: `src/features/modules/**` (except `components/module-picker.tsx`),
`src/app/admin/modules/**`, `src/features/curriculum/queries/list-picker.ts`
(finding 2 only), this notes file.

### Done

- **1. Remove-item warning.** `getModuleItemImpact` (new
  `queries/get-item-impact.ts`) runs only when the remove modal is open. It
  lists the module's attached courses once each, with distinct students holding
  an `item_progress` row for that item in that course (`itemImpactCourses`,
  `describeItemImpact` in `modules.ts`). The modal shows the sentence in a warn
  notice when students have progress, a `callout` otherwise. Query uses the
  admin's RLS client (`item_progress_select_staff` covers admins) and is
  indexed by `item_progress` item join; limits 2000 attachments and 5000
  progress rows.
- **2. Test picker wording.** `module-detail.tsx` now says "Any mock or topic
  test" (dropped "published"); `list-picker.ts` untouched. The Test panel's
  behaviour is left to the separate topic-test chunk.
- **3. Text reading editing.** New `updateReadingAction` updates title/body of
  a `type = 'text'` item scoped to `module_id`, with `normaliseTitle` /
  `normaliseBody` validation and new `reading-saved` / `reading-invalid`
  messages. Each text item row has a pencil `PanelLink` opening the v9
  `edit-reading` drawer (`?panel=edit-reading&item=<id>`, dropped on close),
  prefilled and editable in place.
- **4. Wording.** `duplicated` message says "not attached to any course".
  Module detail summary already said "No courses use this module yet."
- **5. Plurals.** `plural(count, noun)` in `modules.ts`; used for item and
  course counts in `module-detail.tsx`.
- **Minor.** Removed unused `moved` message. `attachment-actions.ts` now has
  one `sectionKindInCourse` query helper; `attachModuleAction` and
  `sectionInCourse` both use it. Deleted library rows get
  `missingItemTitle(type)` ("Deleted document/video/test/reading") instead of
  "Unavailable"; the row's remove button remains.

### Upload in place (2A / D1 / D2)

Approved scope extension: `curriculum.ts`, `append-item.ts`,
`documents/components/upload-form.tsx`,
`documents/actions/create-upload-ticket.ts`,
`documents/actions/record-document.ts`,
`video/components/video-upload-form.tsx`, `video/actions/videos.ts`.

- `Placement` is now a union of `CoursePlacement {courseId, sectionId}` and
  `ModulePlacement {moduleId}`; `parsePlacement` refuses a mixed target and
  keeps the course-section shape unchanged. `appendCurriculumItem` inserts
  `module_id` items at the end of the module when given a module target, and
  validates the module belongs to the admin's org (`moduleInOrg`,
  `placementInOrg`).
- `createDocumentUploadTicketAction` and `startVideoUploadAction` re-check the
  admin (`requireRole`) and placement org membership before any transfer;
  `recordDocumentAction` re-checks the module org before writing the library
  row and returns module-specific upload notices.
- `UploadForm` and `VideoUploadForm` accept optional `moduleId` alongside the
  existing `programme` path; with no module they behave exactly as before.
  Module uploads land in the library and append to the module, revalidating
  `/admin/modules/[id]`; course uploads still revalidate
  `/admin/courses/[id]` with the same messages.
- Module Add-item drawer's Video and Document options now render
  `VideoUploadForm moduleId={module.id}` and `UploadForm moduleId={module.id}`
  below the library picker; empty states say "Upload one below." instead of
  pointing at the Videos/Documents admin screens.
- Test panel remains untouched beyond finding 2's wording (separate chunk).

### Verification (2026-12-19)

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run test -- --run src/features/modules/modules.test.ts
  src/features/modules/attachments.test.ts` — 2 files, 21 tests passed (new
  tests for `plural`, `missingItemTitle`, `itemImpactCourses`,
  `describeItemImpact`, reading messages, course wording, removed `moved`,
  and `parsePlacement` union cases).
- `npm run test` — 74 files, 1047 tests passed.
- `npm run build` — succeeded (47 routes; existing autoprefixer warning in
  `admin.css` and workspace-root lockfile warning unchanged).
- `node scripts/check-usage.mjs` once reported the usage endpoint rate-limited
  (`UNKNOWN`, exit 1); earlier checkpoint showed five-hour 48% left / weekly 79%
  left, well above the 7% stop.
- Not run in a browser / over HTTP; no database migration. Module upload UI
  reuses the tested browser-to-storage/VdoCipher flow from #116; server-side
  placement/org checks are compile- and unit-tested only.

## Student course flow: subjects and the subject study screen (feat/student-flow, 2026-12-19)

Task, 2026-12-19: AceIPM-style student course flow. My courses -> course opens
to its subjects (+ Full mocks card only when the course has a mocks section).
A subject opens one study screen: outline sidebar (progress bar, collapsible
module groups with type icons and ticks) + right item pane; top bar Previous and
Complete and Continue (marks the current item done and moves to the next item
across module boundaries, tests included). Old module/item routes redirect into
the subject screen. Model unchanged by this branch (the orchestrator added
migration `20261219110000_item_progress_tests.sql` so `test` items may also
store `item_progress`).

### Findings: auto-completion code paths

- Video: `src/features/video/actions/record-video-progress.ts` wrote
  `completed: next.completed` from `planVideoProgress` (watched at duration-45s
  or 90% for <=90s videos). Changed to preserve the row's existing completed /
  completed_at and only write percent + last_position.
- Documents: `openDocumentItemAction` in `record-progress.ts` called
  `recordComplete` on open. Removed; opening a document no longer records
  completion (and the legacy action is deleted with its old components).
- Tests: previously `isItemComplete` in `curriculum.ts` derived a test's tick
  from a submitted attempt in that programme. Changed: every item type, tests
  included, now reads stored `item_progress` only. Tests cannot be ticked
  without "Complete and Continue". Migration `20261219110000` (orchestrator,
  applied to hosted) admits `test` in `private.student_may_record_progress`.

### Decisions

- Video stays at percent/last_position; watch% no longer sets completed.
- Complete and Continue upserts `item_progress` (completed true, completed_at,
  percent 100) for every item type including tests, only when not already
  completed, then redirects to the next item in the subject's flat sequence
  (modules in order, then subject-level items).
- `ProgressInput` / `progressByCourse` now carry stored rows only; the student
  queries no longer read attempts for curriculum progress.
- Test items in the player show the existing test card (seam component
  `src/features/curriculum/student/test-item-pane.tsx`) and the same top-bar
  "Complete and Continue" as every other item.
- Sidebar collapse uses native `<details>`/`<summary>` (server rendered; no
  client JS needed). Only small client bits are buttons/fullscreen controls.
- Dead student item/module screens and helpers removed (StudentModuleScreen,
  StudentReadingScreen, ItemRow/ItemRows, ItemCrumbs, StudentVideoScreen,
  StudentDocumentItemScreen, MarkItemDone, getStudentModule/ModuleView,
  markTextReadAction, openDocumentItemAction, item-outline.tsx,
  studentReturnHref) and their stale entries in same-screen-actions.test.ts.

### Verification

Run on 2026-12-19 in `C:\Cospire\Cospire-student-flow` after the review fixes:

- `npm run typecheck` — pass.
- `npm run lint` — pass (0 warnings).
- `npm run test` — 75 files, 1047 tests pass.
- `npm run build` — pass, all routes compiled after the review fixes.
- Not run in a browser, not run against the hosted database. No migration
  authored by this branch.

### Changes

- `src/features/curriculum/queries/student-programmes.ts`: `getStudentSubject`;
  readProgress now reads item_progress only; dead ModuleView/getStudentModule
  removed.
- `src/features/curriculum/curriculum.ts` (+ tests): completion is stored
  item_progress for every type; attempts no longer tick tests; progressByCourse
  takes stored rows only; removed studentReturnHref.
- `src/features/curriculum/student/**`: `subject-sequence.ts` (+ test),
  `subject-player.tsx`, `subject-sidebar.tsx`, `subject-item-pane.tsx`,
  `test-item-pane.tsx` (seam), `subject-player.module.css`.
- `src/features/curriculum/components/student-programme.tsx`: course screen is
  only the subject cards plus a Full mocks card when a mocks section exists;
  StudentFullMocksScreen; dead legacy screens removed.
- Routes: `/student/programmes/[id]` course subjects; new
  `/student/programmes/[id]/subjects/[subjectId]` player (+ loading) and
  `/student/programmes/[id]/mocks` list (+ loading); old module/item routes
  redirect into the subject player; course loading uses `card-grid` like the
  screen.
- `src/features/curriculum/actions/record-progress.ts`: only
  completeAndContinueAction remains; announces completion for tests too, no
  test skip; legacy document-open and mark-read actions removed.
- `src/features/video/actions/record-video-progress.ts`: watch% still saves
  percent/last_position, no longer sets completed.
- Deleted: `src/features/curriculum/components/mark-item-done.tsx`,
  `src/features/student/components/item-outline.tsx`,
  `src/features/video/components/student-video-screen.tsx`.
- `src/features/documents/components/student-document-screen.tsx`: only the
  library document screen remains.
- `src/features/auth/same-screen-actions.test.ts`: removed the four stale
  student programme action entries.

Migration `20261219110000_item_progress_tests.sql` (orchestrator, applied to hosted 2026-12-19 with the owner's approval) adds `test` to `private.student_may_record_progress`. `scripts/verify/curriculum.mjs` now expects test progress to be stored; not re-run against hosted.

## Module topic tests (feat/topic-test, 2026-12-19)

Branch `feat/topic-test` based on `feat/module-admin` (PR #165) plus
`b95595e feat(db): mocks.is_topic_test for module topic tests`. Migration
`20261219100000_mocks_topic_test.sql` is applied to hosted; `mocks.is_topic_test`
boolean not null default false with check `not is_topic_test or proctoring_enabled = false`.

### Scope (owner decisions 2026-12-19)

- A module's Test item is a topic test: a `mocks` row with `is_topic_test = true`,
  reusing exam screen, scoring, copy-prompt import, result screen and retakes.
  Proctoring off, one section, no visible timer (duration_minutes = 1440, countdown
  hidden in exam screen; server timer untouched), max_attempts 100, published.
- Mocks are no longer offered in module Add item. Existing mock items stay.
- Topic tests hidden from admin Mock tests list, course Full mocks pickers, ARS
  round mock picker (`is_topic_test = false` filters).
- Module > Add item > Test drawer offers two ways: manual (title -> existing mock
  editor route `/admin/mocks/[id]` to add/write questions) and from a document
  (existing copy-prompt paper import flow in mode `topic`, appending to the module).
- Question metadata mandatory untouched; RLS untouched.

### Plan / choices

- Reuse `/admin/mocks/[id]` editor route for topic tests (no new page/loading).
  `getMock` returns `isTopicTest` and `moduleId`; editor relabels, hides status
  toggle/timer panel, forces topic-test invariants server-side in
  `saveMockPartAction` (duration 1440, proctoring off, one section).
- New pure helpers in `question-bank/topic-test.ts` (+ tests): defaults, ready
  check, section merge.

### Running log

- Read CONTEXT/AGENTS/CLAUDE/completed sections; starting implementation.
- Built topic-test pure helpers and tests (`topic-test.ts`, `topic-test.test.ts`):
  defaults (proctoring off, 1440 min, 100 attempts, one untimed section),
  settings ready check, section merge (one untimed section).
- Manual path: `createTopicTestAction` (`question-bank/actions/topic-test-actions.ts`)
  creates via existing `save_mock`, flags `is_topic_test = true` + publishes,
  appends a `test` curriculum item with `appendCurriculumItem` (module org checked),
  cleans up the mock on failure, redirects to existing `/admin/mocks/[id]` editor.
- Document path: `PaperImportHost`/`PaperImport` mode `topic` (`import-topic`),
  copy-prompt only; settings step is title only with topic defaults; approval
  `approveTopicPaperAction` -> `buildTopicTestFromBatch` (shared `buildBatchMock`,
  one untimed section, published, unproctored, 1440/100) -> append to module,
  delete mock if append fails.
- Editor reuse: `getMock` returns `isTopicTest` + `moduleId` (curriculum_items
  placement) and merges sections for topic tests; `MockEditor` labels "Edit topic
  test", back to module, hides status toggle/timer panel, adds "Write a new
  question" link, `MockSettingsFields` hides proctoring toggle and duration.
  `saveMockPartAction` forces duration 1440, proctoring off, one section, refuses
  timing edits; `setMockStatusAction` filters to non-topic tests.
- Module Add item > Test replaced: no mock picker; manual title form + "Import from
  a document" (`?panel=import-topic`). Existing test items keep working; test rows
  link to editor (`refId` added to `ModuleItem`). `listPickerPage("mocks")` now
  filters `.eq("is_topic_test", false)` (course Full mocks/add-item).
- Hidden: `listMocks` admin Mock tests list, `listPickerPage` mocks picker,
  `listMockOptions` ARS round picker (+ `setRoundMockAction` refuses topic test).
- Exam: `attempt-view` selects/returns `is_topic_test`; `AttemptScreen` passes
  `hideTimer`; `ExamSitting` omits the countdown box; server timer/scoring
  untouched. Result + solutions: existing `ResultScreen` already opens straight
  after submit from `attempts/[id]`; reused unchanged.

### Review fixes (Sonnet FAIL -> rework)

- `paper-approve.ts`: topic tests skip the twin lookup, so
  `buildTopicTestFromBatch` always creates a fresh row; `approveTopicPaperAction`
  only ever deletes the row this call created if the module append fails, and a
  repeat approval appends a separate topic test instead of duplicating an
  existing one. Normal mocks keep their twin dedupe.
- Students no longer see the topic-test timer: `student-mocks.ts` selects
  `is_topic_test` and returns `StudentMock.isTopicTest`; `student-mock-screens.tsx`
  hides the minutes chips/list item, the timer bullet and the "timer starts on
  Start" hint for topic tests; `result-screen.tsx` hides the duration chip.
  (Exam sitting countdown was already hidden.)
- Kept `mergeTopicTestSections` as a small server-side guard that a topic test
  stays one untimed section; all creation paths create one section.

### Verification (2026-12-19)

- `npm run typecheck` — passed.
- `npm run lint` — passed.
- `npm run test` — 75 files, 1056 tests passed (including new topic-test.test.ts
  and topic-test cases in mock-actions.test.ts).
- `npm run build` — first run failed in `next/font` Google loader
  (`Cannot read properties of null (reading '1')`, font download/proxy glitch);
  removed `.next` and re-ran: succeeded, 47 routes, only the pre-existing
  autoprefixer + workspace lockfile warnings.
- `node scripts/check-usage.mjs` — first run 5h 32% left / weekly 77% left; at
  the next checkpoint the endpoint was rate-limited (`UNKNOWN`, exit 1). Not
  below the 7% handoff threshold; no handoff file written.
- Not run in a browser or over HTTP against hosted DB; no migration in this chunk
  (column already applied). Folder note: manual path lands in existing mock
  editor `/admin/mocks/[id]`; no new page/loading added.
- Re-run after review fixes: `npm run typecheck` passed; `npm run lint` passed;
  `npm run test` 75 files / 1056 tests passed; `npm run build` succeeded (47
  routes, same warnings only).


Migration `20261219100000_mocks_topic_test.sql` (orchestrator, applied to hosted 2026-12-19 with the owner's approval). Known: a manual topic test is published with zero questions until the admin adds some; re-approving one batch makes a second topic test.

## Topic tests inline in the subject screen (feat/topic-inline, 2026-12-19)

Task, 2026-12-19: a module topic test opens inline from the student subject
study screen. Card in the right pane shows the title, question count, Start
test (or Retake / Continue) and View result for the latest submitted attempt;
Start opens the existing exam screen in the same tab with no separate window,
no proctoring UI, no timer display and no section tabs. After submit the
existing result screen shows with a "Back to <subject>" link returning to the
same subject screen with the same `?item=` selected. Normal mocks unchanged.

### Running log

- Read CONTEXT.md, AGENTS.md, CLAUDE.md, completed.md write-ups (Student course
  flow, Module topic tests, Instructions before a mock starts), and the student
  subject player + test-engine routes/components.
- Built `src/features/test-engine/return-to.ts` (+ `return-to.test.ts`):
  `safeReturnTo` accepts only relative `/student/programmes/...` paths (same
  origin, no control chars/whitespace/backslashes, no `//`, no traversal),
  `subjectIdFromReturnTo`, `withQuery`.
- `student-mocks.ts`: `getTopicTestCard(mockId, courseId)` reads title,
  is_topic_test, question count (`mock_questions` count under RLS) and attempts
  in the programme bucket; `getSubjectTitle(subjectId)` for the back label.
- `test-item-pane.tsx`: async card. Topic tests show title, question count,
  Start test / Retake / Continue test (form posting `startAttemptAction` with
  `returnTo`) and View result for the latest submitted attempt (with `returnTo`).
  Non-topic/legacy test items keep the old "Open test" link/content.
- `attempt-actions.ts`: `startAttemptAction`, `saveAnswerAction`,
  `nextSectionAction`, `submitAttemptAction` read/validate `formData.returnTo`
  and preserve it on redirects; start failures for a returnTo form return to the
  subject with `?testError=...` (closed set shown in the card). No returnTo is
  sent by normal mocks.
- `attempts/[id]/page.tsx`: reads `returnTo` only when the paper is a topic test
  and the path validates; looks up subject title for "Back to <subject>"; passes
  to `ResultScreen` and `AttemptScreen`.
- `result-screen.tsx`: topic test with returnTo gets the subject back link and
  drops the normal "Attempt again" action (card carries Retake); normal mocks
  keep the Mock tests link and Attempt again.
- `attempt-screen.tsx` / `exam-sitting.tsx`: hidden returnTo on exam/confirm
  forms, browser URL updates preserve it, topic tests with one section pass no
  section tabs. Server timer/scoring/attempt creation unchanged.
- `subject-player.tsx`, `subject-item-pane.tsx`, subject page: pass subjectId and
  closed-set `testError`.

### Review fixes (Sonnet FAIL)

- `result-screen.tsx`: when an inline topic-test return path is set, `here` now
  carries `?returnTo=...`, and the Overview Solutions link, solution pager/jump
  `link()` and ReportForm `page` all use a helper that appends `&` rather than a
  second `?`; opening Solutions or switching tabs keeps the subject back link.
- `test-item-pane.tsx`: start form includes `<TouchFlag />` (as the normal start
  form does) so an iPad in desktop mode is stored unproctored.
- `test-item-pane.tsx` / `getTopicTestCard`: Retake hidden at `maxAttempts`
  (Continue still shown for an open attempt, View result still shown); dropped
  the unused `allowMobile` field from `TopicTestCardData` and its query.

### Verification (2026-12-19)

- `npm run typecheck` — pass.
- `npm run lint` — pass (0 warnings).
- `npm run test` — 77 files, 1072 tests pass (new return-to.test.ts).
- `npm run build` — pass, 47 routes, only the pre-existing autoprefixer +
  workspace lockfile warnings.
- `node scripts/check-usage.mjs` — 5h 21% left / weekly 75% left at last
  checkpoint; above 7%.
- Re-run after review fixes: `npm run typecheck` pass, `npm run lint` pass (0
  warnings), `npm run test` 77 files / 1072 tests pass, `npm run build` pass
  (47 routes); usage 5h 17% left / weekly 75% left.
- Not run in a browser or against the hosted database. No new pages/loading
  added (no migration, no package/shared edits).

### Bank options in the duplicate comparison (#162, 2026-12-19)

**fix/import-bank-options** (merged #162, 2026-12-19): the possible-duplicate card in Fix flagged now shows the bank question's options beside its text (`bankOptions` loaded in queries/paper-batch.ts); before, only the text was loaded, so the bank side looked optionless.

### Security audit and hardening (2026-12-22)

**fix/security-audit**: a full audit on the owner's request. The report, with
what remains open, is private (`Context/2026-12-22 security audit.md` in the
parent folder). What changed:

- **Two-step login for admins**: `/auth/two-step`, checked in `requireProfile`, so
  every admin screen and action has it; `20261222110000_admin_two_step` applies
  the same rule in the database. Merged in #177, then **switched off the same day until go-live** (owner): the
  app asks only with `ADMIN_TWO_STEP=on`. *Insufficient MFA options* in
  `supabase.md` has the steps.
- **Migrations, all applied 2026-12-22**: `20261222100000_least_privilege_grants`
  (a new table or function in `public` starts closed and needs a `grant`),
  `20261222100100_ars_object_paths_must_be_the_submitters`, and the one above.
- **Auth settings, pushed 2026-12-22**: 10-digit email codes, one email a minute
  per address, a recent sign-in needed to change a password, TOTP on.
- **Dependencies**: `next` 15.5.31, `fflate` 0.8.4, `vitest` 4.1.12, transitive
  patches. `npm audit`: 0. Three more CSP directives; the reset form no longer
  answers differently for a known address.

### Import pictures and unseen warnings, 2026-12-26

Picture placement on MUSAT DSAI Mock 1 (2026-12-26). The importer moved two
correctly attached charts (Data Interpretation Q1, Q2) onto Logical Reasoning.

**Causes**
- `line-kind.ts` did not read "Section 3: Data Interpretation (10 questions)"
  as a heading, nor "Directions for Question 1:" as directions.
- Repeated "Answer key" / "Solutions" lines never advanced to the next section.
- `paperFlag` shows one flag per question, and any save set `seen`, which also
  dismissed the "We moved Figure" warning, so it could vanish unshown.

**Changes**
- Both line shapes are read; a repeated solutions line with numbering back at 1
  opens the next section's solutions; a one-question directions chart stays on
  its question.
- `PaperItem.pictureChecked` is set only from the picture screens (or a full
  edit opened from one); it alone dismisses a picture warning.
- A top-level question that mentions a chart but carries no picture is flagged.

**Live mock corrected, 2026-12-26** (mock 61, through the admin screens, owner
signed in, no attempts): line graph to Q01903, pie chart to Q01904, wrong copies
removed from Q01902 and Q01898, cross table added to Q01899's solution, Q01910
set to easy. A before/after comparison shows only those six changes.

### View original and the paper check, 2026-12-26

`feat/original-view`. The owner found import mistakes only by comparing every
question with the paper by hand. Review now does that comparison and shows the
paper beside each question. No model, no migration, no new dependency.

- **Finding a question in the paper** (`paper-locate.ts`): by its own wording
  (three-word runs), then by its number between its neighbours for a solution
  that is only a picture. Works on lines, so the kept text and the open PDF
  share it.
- **The check** (`paper-check.ts`, flag kind `check`): not found, wording,
  numbers, options, answer letter, difficulty, a picture on the wrong question,
  words the solution lost (such as a table), and question numbers the import
  has no question for. A solution merely reworded is a note, not a flag. A flag
  blocks saving until corrected or accepted; `PaperItem.checked` records that
  separately from `seen`. The missing-question notice warns but does not block.
- **View original** (`original-view.tsx`, `original-document.ts`,
  `printed-lines.ts`): open by default; cuts the set's introduction, question
  and solution out of the rendered page; "Whole page" is one click; whole pages
  show when a question is not found. Word imports, or a browser without the
  file, show the same pieces as text and offer to choose the PDF again.
- **The PDF never leaves the browser** (`original-store.ts`, IndexedDB, latest
  four, dropped on save or discard). On another computer it must be chosen again.
- Limits: scanned papers are not read (no OCR). An unusual label ("Q8 Compute"
  with no full stop) can leave the first lines of a solution with the one before.
  A set's chart printed just above its introduction shows with both neighbours.

### Click-through, 2026-12-31

`fix/exam-submit`, `fix/click-through`. Every review and audit point was opened
in a real browser with real mouse events, then tried with bad input. A click
fired by script had hidden the worst one, so checks use real events from now on.

- **Submit hung** when every answer was already saved: `requestSubmit()` ran
  while the click's own submit was still being dispatched. It now waits a turn.
- **A video deleted in VdoCipher took the whole lesson page down**: it now says
  the video can't be played.
- **A file merely named .pdf was accepted**: the first bytes are checked in the
  form and again on the server. The title starts as the file's name.
- **A list page past the end crashed** (also after deleting the last row of a
  last page): `lastPageFetch` in `shared/db/supabase/server.ts` answers with the
  last page there is, for every list.
- **An empty mock could be published and an empty practice started**: refused.
- **A mock could be added to a course twice**: placed ones leave the list, and
  the server refuses a second copy of any item in a section.
- **"Report a mistake" covered the video's full-screen control** on a laptop: it
  is in the page flow at every size.
- **Submitted full mocks never counted as done**: a trigger on `attempts`
  (migration `20261231120000`), with the past ones filled in.
- Bank search finds a bare number as an ID too; the import's Original pane stays
  closed when there is no original; counts of one, "programme" and "section"
  wording.
- Left alone: an attempt sat before its mock joined a course stays outside the
  course, because the database refuses to move an attempt (by design).

**Second pass** (`fix/click-through-2`):

- **A mentor could never mark an essay.** `listEssayAnswers` read the paper as
  the mentor, who may not read `mock_questions`, so the panel never drew. The
  attempt, answers and marks are still read as the mentor; only the paper of an
  attempt RLS has returned is read with the server key. Essays waiting now show
  in the mentor's Inbox, and in the admin's for a student with no mentor.
- **A refused save emptied the form** (React resets a form after any action), so
  a second try could, for one, move a document out of its folder.
  `ActionBoundary` keeps a form that is showing an alert.
- **A class list with bad rows never said what was wrong**: every row is listed.
- The PDF viewer has an exit button inside full screen; a practice counts its
  questions without the shared table; the import says when the bank's copy is
  used; mentors see the names of a student's mocks.

**Third pass** (`fix/click-through-3`):

- A question, typed or imported, is refused when two of its options are the same
  (`hasRepeatedOption`, exact match: "a" and "A" may differ in maths). One live
  question, 1844, already has this and needs the Client's correction.
- A schedule file is read before it is saved, so a renamed file is refused.
- A wide course logo is shown whole instead of cropped to its middle.
- **Deleting a document left its PDF in storage** (`fix/deleted-files`,
  `20261231150000`, applied live): storage removes only what the caller can see,
  and the admin saw a file only through the row just deleted. Proved by an
  upload and delete on the live site. A deleted course still leaves its own
  schedule and logo file behind; neither is linked from anywhere.
- Checked, nothing wrong: a phone attempt is stored unproctored, one exam in two
  windows, leaving full screen, section add, rename and merge, logo upload,
  every delete screen, and the MUSAT questions the review named.
