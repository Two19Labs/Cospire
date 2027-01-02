# Cospire LMS - Shared Project Context

Last updated: 2027-01-02 (Asia/Calcutta)

This file holds what is true **now**: status, decisions, active work, pending
work, blockers and the next actions. Read it in full; it is kept under 300
lines, so that costs little. Everything else lives in the file for its topic,
read only when the task touches that area:

| File | Holds |
|---|---|
| `docs/agent-map.md` | **Start here if unsure where to look.** Where everything lives, where to look by task, the route every piece of work takes |
| `docs/context/operations.md` | Environment, tooling and traps: merge-history lessons, dev servers, the Windows build gotcha, the editor's stage-all, Vercel previews, repository visibility |
| `docs/context/backlog.md` | Open items off the immediate path (Phase 0 carry-overs, owner and Client lists, smaller things) and the earlier plan |
| `docs/context/completed.md` | The Completed log and every detailed write-up |
| `docs/context/verification-log.md` | Every check run, with its result |
| `docs/context/meetings.md` | Client calls and what they settled, newest first, from the 2026-11-29 design walkthrough back to 2026-09 |
| `docs/context/supabase.md` | Hosted Supabase state: migrations, Auth configuration, traps |
| `docs/context/phase-history.md` | Phase records, exit gates, security audits, superseded status snapshots |
| `docs/context/branches/` | One notes file per open branch; see its README |
| `docs/decisions/` | Decision statements D1-D66 and open questions to N24 (newest file: `2026-10-16-decision-statement.md`, which holds D55-D66 and N19-N24). **Untracked and private**, in the main checkout only (D43) |

The rule for keeping this file true is in `AGENTS.md` and `CLAUDE.md`;
`node scripts/check-context.mjs` enforces it in CI. Never put secrets,
credentials, student data or anyone's personal data here.

## Status, 2026-12-31

- **The mock exam and what surrounds it, 2026-12-30** (`feat/mock-exam`, `feat/after-mock`, `feat/mock-page`): one-click Submit (hung with nothing left to save until `fix/exam-submit`, 31 Dec), Start / View analysis / Retake, an attempt picker, the whole analysis on the result page; every setting of a mock on its own page with the message shown after a first attempt; an exam-screen preview. All checked on screen (rows in `completed.md`). PDF viewer and Documents folders (2B, `feat/documents-viewer`): see `completed.md`. A proctored mock on a computer opens a camera, microphone and full screen check first, nothing recorded (2G, `feat/exam-setup-check`). The section and topic merge functions are live for 1C. Student Home next step, course page blocks and Help words (2D, `feat/student-home`): see `completed.md`. **Courses and modules, admin side** (3C, `feat/course-page`): modules open on the course page, rename in place, course logos. Admin Inbox (3D, `feat/admin-inbox`): a waiting import can be closed from it. The Inbox lists questions more than five students answered and nobody got right (`feat/nobody-right`). At the attempt limit a student can request another attempt and the admin allows it from the Inbox (`feat/extra-attempts`, table `attempt_requests`). Students rate a class under its recording; admins and their mentor read it (`feat/class-rating`, table `class_ratings`). An essay can carry a word limit, two essays in a section show as a choice of topic and add to the total once, and a marked attempt is rescored at once (`feat/essay-extras`). The student's left bar is Home, My courses, Explore courses, Application readiness (with a grant) and Help (`feat/left-bar`). A mock can open on a date, refused in the database until then (`feat/mock-opening-date`, `mocks.opens_at`). A course can carry an optional schedule, a table or file from an admin or mentor (`feat/course-schedule`, table and bucket `course_schedules`). **A submitted full mock counts as done** (31 Dec, trigger `attempts_complete_full_mock`); topic tests still need "Complete and Continue". The click-through of 31 Dec and its fixes: *Click-through* in `completed.md`. Essays waiting to be marked show in the mentor's Inbox (the admin's when a student has no mentor). A question whose options repeat is refused; live question 1844 already does and waits on the Client. Deleting a document now removes its stored file too (`20261231150000`).
- **Security audit, 2026-12-22**: hardening migrations and Auth settings are live on the hosted project; **admin two-step login is built but off until go-live** (owner; at go-live set `ADMIN_TWO_STEP=on` in Vercel, steps in `supabase.md`). New `public` tables and functions now need explicit grants. *Security audit* in `completed.md`; lost phone in `supabase.md`.
- **Prototype v9 is live** (#139, 2026-12-16): every admin, mentor and student screen follows the Client-approved v9 prototype. Previews work only since the owner set the server-only variables for Preview the same day (*Vercel previews* in `operations.md`). **v10 feedback applied** (owner, 2026-12-16, `C:\Cospire\cospire-prototype-v10.html`): greeting in title case, the lighter card hover, yellow initials on the mentor and admin avatar, a light-blue ARS timeline, a smaller back arrow (*Prototype v10 feedback* in `completed.md`).
- **The Client's 23 Nov review, slices 1-3 are live** (#133 home fixes, #135 End-to-End bundle, #136 one review queue with migration `20261123100000` applied); **practice mode (PR #134) was replaced by `feat/practice`, 2026-12-30.** None of the three has been clicked through in a browser.
- **End-to-End bundle grant (D62)**: a programme page grants a student that programme plus an ARS process in one step, and bulk creation can enrol a class on either or both; no migration. *End-to-End bundle grant* in `completed.md`.
- **Shared modules (D61) are built and live**: a module is built once and attached to many programmes (programme > subject > module > items), progress is per programme, with the admin library and programme page and the student module pages. Slices 1-5 (#124-#128) are live; slice 6 (#129) adds module return links (items return to the module they were opened from). Write-ups: *Shared modules* in `docs/context/completed.md`. Accepted limits (detach keeps progress, programme delete nulls attempts, duplicate is not atomic, OR-join grants fine at 100 users) are listed in *Shared modules, audit fixes*. The subject study screen lists a recording's module files and practice under the video, and links a module's document, reading or test back to its recording (chunk 4A, `feat/topic-page`; *Class files and practice beside a recording* in `completed.md`).
- **Deployed** at `https://app.cospire.in`, from `main` (the Client's domain, since 2026-11-11; `https://cospire-roan.vercel.app` still serves the same deployment). **The
  repository must stay public while Vercel is on Hobby:** it was briefly private
  (after 2026-10-21, until 2026-11-06), and Vercel then blocked six deployments
  (Hobby deploys a private repository only for its owner's commits; authoring as
  `tech@cospire.in` failed too, as no GitHub account holds that address), while
  GitHub stopped enforcing branch protection. Public again 2026-11-06.
- **Custom SMTP is live** (#109, 2026-11-06): Resend, `noreply@cospire.in`, 100
  emails an hour (Resend free caps 100 a day); probes passed, reset delivered.
- **Masters' Union ARS is on hold** (D57, 2026-11-10): the R1 engine work is
  merged (#115, 16/16 in a browser), its import is not loaded. See *Pending*.
- **Upload from the curriculum builder** (#116): a video or PDF uploaded from a
  programme section lands in its library and at the end of that section. 15/15
  headless; a video's placement was not seen. *Upload from the curriculum
  builder* in `docs/context/completed.md`.
- **UI refresh slices 1 and 2** (#77, #85): Inter, the original navy and cream
  colours in the AfterBoards card shape; a mock opens in its own window on Start
  (#87). *UI refresh slices 1 and 2* in `docs/context/completed.md`.
- **The left bar collapses** (`cospire-rail` cookie; collapsed by default on the lesson screen only), hover is one soft tint, and a `Table` row with a first-cell link or a `.row-link` opens from anywhere in the row: *Shared look and left bar* in `docs/context/completed.md`.
- **Question import reads PDFs** beside Word files, pictures included (best effort, Annexure B): *PDF upload, 2026-10-12* in `docs/context/completed.md`.
- **The paper import is three steps** (Add paper, Check, Publish), one importer for all three kinds; the V2 flag is gone (`feat/import-three-steps`, not yet seen in a browser). Moves stay inside a section, approve keeps the admin's order, and unfinished work is saved in the browser. Topics are one list (`feat/section-topic-list`: Sections screen merges and renames, Check offers existing names; the merge list awaits the owner).
- **Built and verified (local production builds against the hosted
  database):**
  - users, roles, access granting; the document library and protected viewer
    (watermark bottom left, full screen)
  - the question bank: authoring, Word upload with pictures, paste-a-prompt and
    Gemini import, the mock-first import wizard, duplicate detection with no
    model (a close DI set is the admin's call, 2026-10-20), marks on the mock, readable IDs and ID-list mocks
  - the test engine: server-authoritative timer, sections, negative marking per
    type, phone attempts unproctored, warn-and-log proctoring, scoring,
    rescoring; the rebuilt exam screen (PR #70)
  - analytics for students, mentors and admins
  - ARS: the round engine, private uploads, the mentor queue and reports, the
    process importer, the aptitude round linked to a mock and opening the
    importer (D8)
  - **curriculums without video** (PR #72): sections and ordered items
    (document, test, text) on a programme, the admin builder, programme grants
    cascading to every item, `item_progress`, the student programme pages
  - **admin gaps** (PR #73): every ARS submission for admins, `activity_log`
    with concurrent-session and several-location flags
  - **the UI audit and cleanup** (PR #75): no blank page after saves
    (`src/shared/ui/action-boundary.tsx`), 268 to 203 ms average server time,
    the prototype's student home. Report: `docs/ui-audit-2026-10-09.md`
- **Defect C2 is fixed** (#80, 0/40 stuck); a proctored sitting keeps full
  screen from Start through every section change and time-up, with no
  `proctor_events` row for a move the platform made
  (`scripts/verify/exam-fullscreen.mjs`). The 8 s "Taking too long? Reload"
  stopgap stays.
- **Abandoned attempts close every minute** via `pg_cron` (#81, D35; migration
  `20261014100000` applied, job runs and succeeds). They are left unscored for
  `rescoreAwaiting`, so there is one scorer.
- **Essay questions** (#84, D34; migration `20261014110000` applied): typed in
  the mock, marked by an admin or the assigned mentor in `essay_marks` (forced
  RLS, no student write), pending until marked. No essay has yet been authored,
  sat and marked end to end.
- **Video is built and live-verified** (#86): library, server-side OTP with a
  per-viewer watermark, `video` curriculum items, upload, video `item_progress`.
  Migration `20261013120000` applied; 17/17 and 4/4 on the two `video-*` scripts
  against the hosted database; **playback passed in the owner's real-browser
  check** (reported 2026-11-06). The admin Videos library (2026-12-30) adds IDs, search and filters, Used in links and auto status refresh (*Videos library* in `docs/context/completed.md`). See also *Video, Phase 2* there.
- **A mock has a draft state** (D41, #89): invisible to students in the database,
  published by an admin; a sat mock cannot go back. Migration `20261017100000`
  applied 2026-10-18; new mocks start as drafts. *A mock has a draft state* in
  `completed.md`.
- **Delete for programmes, documents, mocks and videos** (D42, D54, #90): three
  deliberate steps ending in the name typed out, checked on the server and again
  in the database; one `SECURITY DEFINER` transaction, with the storage object or
  VdoCipher video removed after the commit against a `deletion_cleanups` row, so
  a failure there is visible and retryable. Migration `20261017110000` applied
  2026-10-18 (a call with no admin session is refused). 53/53 on
  `scripts/verify/delete.sql`; the screens have never been clicked through.
  *Delete, 2026-10-17* in `completed.md`.
- **The owner's UI pass, 2026-10-19 to 21** (#100-#106, all merged and live):
  a mock keeps the paper's sections under either timing, with section minutes
  read from the paper (migration `20261019100000`, applied); last-question
  submit and a proctor popup; analytics on a student's sat mock; proctoring on by
  default; the mock editor lists only its own questions (bank on "Add
  questions"); a close DI set is flagged, not silently imported; **admin
  sections open on option cards, kept as tabs in each view** (#106, checked on
  the live URL). Rows dated 2026-10-19 to 21 in `completed.md`.
- **The throwaway admin from the 2026-10-20 duplicate-set archive** is disabled
  and banned, not deleted: accounts are withdrawn by disabling them.
- **Bulk student creation and emailed links are live** (#112, 19/19; config
  pushed 2026-11-06, both probes passed): CSV invites, set-password, "Forgot your
  password?". The owner's inbox click-through is still owed. *Bulk student creation* in `completed.md`.
- **A mock opens on an instructions page** (#118, 2026-11-10): "Attempt mock" opens it in the exam window and the attempt starts from Start test there; 55/55 `test-engine-sit`, not seen in a browser. *Instructions before a mock starts* in `completed.md`.
- **The Client's feedback board** (#119, 2026-11-11): `/feedback/<code>`, no login, one secret link for the Client and one for the owner (codes in Vercel); migration `20261111100000` applied; 18/18 `scripts/verify/feedback.mjs`. *The feedback board* in `completed.md`.
- **Not built:** content migration and handover.
- **Never clicked through in a real browser:** the curriculum builder, the admin
  submissions and activity screens. (Video playback: passed, owner,
  reported 2026-11-06.)
- **Bought:** Supabase Pro 27 Nov (owner confirms), VdoCipher 3-month plan 26 Nov. **Blocked:**
  Vercel Pro, Gemini billing, their content, per-question metadata (D39).

**What a green `verify` does and does not mean.** The CI job named `verify` runs
`typecheck`, `lint`, `test` and `build` -- nothing more. **CI never executes
anything in `scripts/verify/`**, so no database probe and no HTTP check is
reproduced by any check on any pull request. Every probe count recorded in these
files is a local run. Do not quote "verify is green" at a client checkpoint as
evidence the database was verified.

## Authority

The signed agreement defines what is delivered; the parent operating manual
(`../CLAUDE.md`) defines how; `../Context/Cospire_LMS_Technical_Brief.md`
explains the architecture. This file records state only: where it conflicts with
any of them, correct this file.

## Product summary

Cospire LMS V1 is a six-week, fixed-scope learning and assessment platform for a
maximum of 100 registered/concurrent users. It has Admin, Mentor, and Student
roles and four modules:

- Protected video curriculums and progress tracking
- Full mocks and topic tests with authoring, scoring, analytics, and proctoring
- Protected document library
- Configurable asynchronous ARS submission and mentor review workflow

## Confirmed decisions

| Decision | Confirmed state |
|---|---|
| Repository visibility | **Public** during the build, by the owner's decision on 2026-08-28, taken to obtain branch protection on the free plan; Vercel Hobby also needs it (briefly private until 2026-11-06, which blocked every deployment). **This conflicts with clause 3.9 of the agreement**, which says the build is held in "a private repository controlled by the Developer", and clause 13.1 lists source code as confidential. The agreement wins; open for the owner's decision. Going private needs GitHub Pro and Vercel Pro first. See *Repository visibility* |
| Application URL | `https://app.cospire.in` (owner, 2026-11-11), deployed from `main`; `https://cospire-roan.vercel.app` stays active. Auth `site_url` is the new domain, so invitation and reset emails link to it; both are in the redirect allow-list |
| Prerequisite gating | None in V1; every curriculum item is open |
| Proctoring violation | Warn and log; never auto-submit |
| Negative marking | Per mock and question type; defaults to MCQ types, not TITA |
| Curriculum model | Ordered mixed `curriculum_items`, not a lessons-only model |
| Programme grants (N11) | A programme grant opens every item in that programme's curriculum; individual item grants still work on their own (owner, 2026-10-08) |
| Where programme items appear | Also in the student's Documents and Mock tests lists, next to items granted directly ("keep both", owner, 2026-10-09) |
| ARS model | One data-driven round engine with text, file, and form modes |
| Mobile mocks | Phone attempts are permanently unproctored; mock can disallow phones |
| Timing | Server-authoritative, including sectional timing |
| Schema workflow | Append-only migrations; no live schema writes through MCP |
| Migration safety | Expand and contract. A migration must never break the currently deployed code, because Vercel deploys on merge while migrations are applied by hand |
| Supabase plans | Free during build, Pro before handover/ARS and restore testing |
| Application hosting | Vercel Pro; Hobby is not used for the commercial application |

## Rules this project adds to the manual

- **Question import runs on Groq, real papers included** (owner, 2026-12-17, Client agreed): `MODEL_*` in Vercel Production and
  Preview, `qwen/qwen3.8-27b` (reads figures). Back to Gemini once billed: delete `MODEL_BASE_URL`, redeploy.
- Migrations are additive and must not break the deployed code (expand, then
  contract); every committed migration must recreate the database.
- `src/shared/db/types.ts` is generated, never hand-edited.
- The full list, with the manual's own rules, is in `docs/context/operations.md`.

## Repository and environment

- `C:\Cospire\Cospire` on `main`, which is protected: pull request required,
  `verify` required, branches must be up to date, no force pushes. **Public**
  repository; see *Repository visibility* in `docs/context/operations.md`.
- Deployed from `main` to `https://app.cospire.in` and `https://cospire-roan.vercel.app` (Vercel **Hobby**).
  Preview deployments cannot be driven by scripts (environment variables and
  deployment protection; see `operations.md`).
- Hosted Supabase `eeeftjwvbppznsmcljnw` (Mumbai, **Free**). Every migration on
  `main` is applied, and nothing else.
- Feature work happens in sibling worktrees (`scripts/wt-new.sh NAME PORT`).
  Never build in the main checkout while a server runs there, and stop a
  `next start` before deleting its folder.

### Tooling available to an agent in this repository

| Tool | State | Use it for |
|---|---|---|
| Supabase CLI | Logged in and **linked** | `npm run db:migrate` for migrations, `supabase config push` for auth settings, `npm run db:types` |
| GitHub CLI (`gh`) | Installed and **logged in as `Two19Labs`** (2026-09-18, scopes `repo`, `read:org`, `gist`). If a session reports no host, run `gh auth login` | Creating pull requests, watching CI, merging |
| Supabase MCP | Available, **read-only by policy** | Inspecting tables, advisors, logs. Never DDL; see operating manual §4.5 |
| Docker | **Unavailable** | `db:reset`, `db:lint` and `db:test` cannot run here |

## Active work
**Client review, Dec 2026** (from 2026-12-30): the review is split into chunks, one branch and PR each; the plan is private in `Context/`. Stage 1 runs in three lanes: import, student lesson and results, admin look and mocks. `feat/import-sections`: new sections during an import, tidy section names. `feat/practice`: Practice is the topic test with no time limit, plus a Practice progress page. `fix/student-page-gap`: the empty band at the end of every student page is gone. `fix/even-blocks`: one block style everywhere (icon beside the title, outlined Edit/View button on the right, equal heights, tinted table heads, page icons from the rail); write-up *Even blocks* in `completed.md`. Next: batches (Client agreed, quote to settle).

**Original beside each question, 2026-12-26** (`feat/original-view`): review shows only that question and its solution cut from the PDF, and a fixed-rule check flags what differs from the paper (*View original and the paper check* in `completed.md`). **Import pictures, 2026-12-26**: charts stay on one-question directions, picture warnings cannot be dismissed unseen (*Import pictures and unseen warnings* in `completed.md`). **feat/import-sizing** (merged #166, 2026-12-19): the import popup fits 13-inch laptops. A Gemini audit (private, `claude-design-import/size-audit/REPORT.md`) found Review left 149 px for the question at 1280x720; now the stem, four options, Edit and Leave it out all show. The question strip is no longer sticky below 900 px tall, has 28 px squares and hides while editing; Review shows a compact QuestionDisplay; the popup is 96dvh on laptop heights; the step heading is screen-reader only; Fix flagged has one footer (its own FixFooter carries Back, marked `data-step-footer`, and the flow's bar hides via `:has`); Missing details' Continue sits in the flow's bar via `form=`; the Settings Timing card is tighter with a sticky total. Re-shot at five viewports with the same script, against the hosted database; cleanup removed every row, picture and the admin; approve not clicked. `globals.css` touched (`.work`, `.panel-title`) for review.

**feat/import-figure-layout** (merged #161, 2026-12-19): pictures are placed from the PDF's own layout, not from labels the chat copies (owner). `classifyLine` (line-kind.ts) reads headings, question and solution numbers ("Q1.", "Sol 14.", "Question 7:", "1."), directions and solutions openers; `anchorFigures` (figure-anchors.ts) puts each picture in the numbered block it sits beside on the page; the anchors travel with the paper (`readFigureAnchors` validates them on the server) and `attachByAnchor` (anchor-match.ts) attaches them before the older text rule. Contract: figure-anchors-types.ts. Measured with `tests/local/figure-placement.test.ts` (skips without the private papers): MU Mock 2 with every chat label stripped, 22 of 23 correct, 1 wrong (Figure 22, between two DI solutions), 0 unplaced, up from 4/0/19; Ashoka Mock 2 places its Q7-Q10 pictures. Hardened after review: a repeated unknown capitals line (running page header) is ignored, and an inline "Solution:" does not open the solutions part. Walked in the browser on MU Mock 2 with no chat labels (local production build, hosted database, `scripts/verify/import-flow-shots.mjs`): Fix flagged showed no picture steps, only the 9 possible duplicates; cleanup removed every row, picture and the throwaway admin; approve not clicked. Built by five DeepSeek V4.1 Flash workers, reviewed by Sonnet; review fixes applied by the orchestrator. Merged 2026-12-19: #169 (topic tests inline in the subject screen; *Topic tests inline in the subject screen* in `completed.md`), #168 (module topic tests; *Module topic tests* in `completed.md`), #167 (student course flow and subject screen; *Student course flow* in `completed.md`), #165 (module admin: review findings, in-place upload; *Module admin: review findings and in-place upload* in `completed.md`), #164 (dead ends D7, D10, D13; *Dead ends D7, D10, D13* in `completed.md`), #163 (course builder, *Course builder: alignment and in-place actions* in `completed.md`), #160 (pictures decided in Fix flagged, shorter replies, placement by text), #159 (parser repairs broken chat JSON, reads more answer shapes), #158 (import prompt keeps figure markers inside solutions), #157 (paper import rebuilt to the D9 prototype; approve through the new screens not yet clicked). Merged 2026-12-19: #151 (admin walkthrough build: layers, save pattern, pop-up imports, mock page, D7 guard; write-up *feat/build-all integration* in `completed.md`; import route is copy prompt and paper, Gemini reading shelved), #146 (notes). Merged 2026-12-18: #143 (solution pictures, migration `20261218120000` applied), #144 (import quick fixes), #145 (saves in place); write-ups in `completed.md`. **Prototype v9 is merged and live** (#139, squash d25984f, 2026-12-16, merged at the owner's instruction): every screen rebuilt to v9, flow included (drawers not pages, drag reorder, instant tabs); write-up *Prototype v9* in `completed.md`. New admin actions: reorderModuleItemsAction, reorderRoundsAction, reorderFieldsAction, editFieldAction, updateRoundSettingsAction (admin-only, signed-in client). Mentors file help tickets at `/mentor/help`; migration `20261214100000_support_reports_mentor_tickets.sql` (two additive policies) applied to hosted, its pgTAP `supabase/tests/005` never run (no Docker). The four `Cospire-design*` worktrees can be removed with `scripts/wt-done.sh`. #134 (practice-mode design) parked and closed by the owner 2026-12-19; branch `feat/practice-design` kept. Merged: #139 (2026-12-16); #133, #135, #136 (2026-11-23); #123-#130 (2026-11-18); #120, #121 (2026-11-12); #119 (2026-11-11); #115-#118 (2026-11-10); #108-#114 (2026-11-06); #100-#106 (10-19 to 21); #80, #81, #84-#92 (10-16 to 18); #69-#75, #77-#79, #82, #83, #88 earlier; #76 closed (in #77). Write-ups: `docs/context/completed.md`.

## Pending
Only what is open is listed here; the route is in `docs/implementation-plan.md`.

**The feedback board is live** at `/feedback/<code>` on `https://app.cospire.in` (#119): the owner logged a thought with a screenshot in a browser on 2026-11-11 (deleted after); the notification email arrives (owner confirmed 2026-11-18); the board is empty since the 2026-12-17 clear. The two codes are in Vercel only.
**Masters' Union ARS: on hold** (owner, 2026-11-10, D57); #115 merged, R1 import private in `Context/`.
**The hosted database was cleared on 2026-12-17** (owner's instruction), so the owner can walk every flow and import from scratch: every course, module, question (the 1,349 MU questions included), mock, attempt, document, ARS round, grant, log and stored file is gone. Kept: the 22 videos (VdoCipher untouched), org 1, and three accounts (the owner's admin, mentor and student). Also kept: org 5's leftover audit admin, which `private.enforce_last_admin` refuses to delete; removing it needs that trigger bypassed, owner to decide. A full JSON copy of every table and file taken just before is in `C:\Cospire\db-snapshot-2026-12-16\` (private, never in git). Re-import the MU questions and mocks before students return.
VdoCipher answered 423 "write actions paused" on 2026-11-10: a probe clip awaits deletion (*Upload from the curriculum builder* in `completed.md`).

### Owed in a real browser (owner)

**The exam** (#70, #80, #87): desktop then phone, moving between questions,
"All answers saved", full screen, the countdown reaching zero, the own window.
**Essays** (#84): author, sit and mark one. (Video, #86: passed, 2026-11-06.)
**Since 2026-10-19:** sit a mock with several untimed sections, and one Gemini import of a paper that states section times (`sections` read back).

## External blockers and client-owned steps

Every blocker recorded during Phase 0 is resolved: Supabase dashboard access, the
CLI link, the three Auth users, and a deployed URL all exist. What follows blocks
**later phases**, with the phase it stops.

| Needed | Blocks | Owner |
|---|---|---|
| **Billing on the Gemini project** (**agreed by the Client on 2026-10-01**, about ₹1,000 prepaid; owner to set up, in Cospire's name) | The question-import model path. Without it the project is capped at five requests a minute and answers 503 most of the time, which makes real imports impossible and exposes papers to free-tier training terms. **Not a new key** -- the existing one is valid | Cospire, on the project `aistudio.google.com/apikey` names |
| **Existing content**: videos, question banks, documents | Migration in Phase 5, and the pulled-forward import accuracy test | Cospire, **by start of week 4** |
| **A written decision on what is still in use** | Migration scope, so nothing is migrated that nobody opens | Cospire |
| **Vercel Pro** | Commercial use. Hobby does not permit it. On Hobby a private repository deploys only its owner's commits, so the repository stays public until Pro | Cospire, clause 3.8 |
| **Docker on a build machine** | Both pgTAP suites, neither of which has ever run | Two19 Labs |
| **The second engineer's GitHub handle** | Making CODEOWNERS actually enforce anything | Two19 Labs |

No written Kickoff Date is needed and feedback turnaround is not chased (owner,
2026-10-18, D56): the build is up to date and delays have been on the Client's
side.

## Findings and risks to preserve

| Severity | Finding | Required mitigation |
|---|---|---|
| Critical | Historical mocks can change if attempts reference mutable live questions/configuration | **Decided 2026-09-21: questions stay editable** and a past attempt's review shows the current question. Phase 4 must rescore every attempt affected by a change to a key, option set or marks value, and record it in `rescore_events`. See *The question bank* (`docs/context/completed.md`) |
| Critical | Answer keys share the proposed question row students need to read | **Designed out 2026-09-21:** keys live in `question_keys`, which has no student policy. Phase 4 adds a read only after the student's own attempt is submitted |
| Critical | Supabase database backups exclude Storage objects | Design and test a separate file backup/restore process |
| High | Vercel Functions have small request/response payload limits | Use direct authorized uploads/downloads; never proxy media |
| High | Vercel Cron can overlap or deliver more than once | Durable job records, locks, and idempotency are required |
| High | Migration volume and cleanup responsibility are not capped | Obtain a content inventory and written acceptance boundary |
| High | Week six is overloaded with ARS, migration, QA, deployment, docs, and training | Pull prototypes and integration work earlier; reserve week six for closure |
| High | 100 concurrent users: measured 2026-10-18 with functions in Mumbai (*Load test, 100 concurrent* in `completed.md`). 100/100 sat with 0 errors and every answer and score correct; fast at 10, saves fine at 50, but at 100 saves p95 1.9 s and pages 9.8 s because the Free-plan database saturates | Re-run now Pro is bought (27 Nov); if still slow, the next compute size and/or slimmer start, result and submit paths. Students should log in before a timed mock |
| High | Google Docs image extraction guarantee is broader than the API's reliable cases | Test real Cospire documents early and preserve a correction workflow |

## Next recommended action
**Deadline, committed: the Client's batch starts 2026-12-20 on the LMS** (*The Client
WhatsApp group* in `meetings.md`, with open design questions). **From the
design walkthrough, 2026-11-29** (*The design walkthrough call* in
`docs/context/meetings.md`): the Client liked the redesigned student dashboard
but **the platform is not aptitude-first**: mocks and analytics move inside the
Aptitude course, beside other courses (GD, guesstimates). The Client is
reviewing the design file for 2-3 days, student side first; meanwhile build
what is already agreed. New ideas, undecided: flag a question all of ~5
students got wrong; alert on repeated login IP changes.

- **The Client's videos are ready** (about 25 for this batch); the **aptitude
  course** is the first programme built on modules.
- **Mock results rework and a foundation check** (2026-11-23 call, D63, built
  free); design after Rahul's mock-up.
**Then, in order:**

1. **The 23 Nov review, remaining work** (D62-D66, built free): practice is `feat/practice` (PR #134 replaced)
   is parked (closed 2026-12-19, reopen to agree it), then build it; then the course sidebar
   (with Mocks and Analytics inside the course, per 29 Nov), the Practice
   bank, bookmarks and Revise; the recommended schedule after. N20-N24 go to
   the Client. Owed: a browser click-through of #133, #135, #136 and the
   module screens; DSAI. Fold the Client's design feedback in when it arrives.
0. **Prototype v9 is live (#139): the owner clicks through it on `https://app.cospire.in`**, above all the draft report editor and its release dialog, the exam on a phone, and the drawers and drag reorder with real data. Owner decides: a read policy so assigned mentors can see mock titles and mark essays (mentor essay marking likely shows nothing today); courses Live/Draft and mentor private notes (both need schema); the v9 elements left out for want of data (list in `completed.md`). Run `npm run db:test` once Docker works (pgTAP 005). New font when the Client picks one: change `--font-sans`/`--font-serif` only.
1b. **Mock timeline (feedback board #4, Yasho, 2026-12-09):** admin sets a mock schedule, each mock unlocking on a date (agreed scope, owner 2026-12-12).
1a. **Mock results rework and foundation check:** design for the owner to agree once Rahul's HTML mock-up and screenshots arrive; check the instructions page content (#118) against what the Client wants.
2. **Owner:** one invitation or reset opened from an inbox on the new domain
   (`NEXT_PUBLIC_APP_URL` is set to `https://app.cospire.in` in Vercel, owner,
   2026-11-18). **MU ARS stays on hold** (D57).
3. **The owner's cleanup list** (private, `docs/cleanup-list.md` in the main
   checkout): leftover draft copy removed on eight admin screens (#121, 2026-11-12); still open: the admin and ARS-import
   flow, a question-health dashboard (later), the VdoCipher probe clip.
4. **Chase the Client:** documents with metadata, analytics needs, a date for
   student access; Vercel Pro, Gemini billing (D49). Then re-run
   `load-100.mjs` after Pro. N3 hosting stays deferred.

Open items that are not next (Phase 0 carry-overs, the Ashoka question, owner and Client lists) are in `docs/context/backlog.md`.
