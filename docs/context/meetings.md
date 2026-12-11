# Client meetings and what they settled

Records of calls with the Client and the decisions they produced, newest first. Moved out of `CONTEXT.md` on 2026-09-22; the text is unchanged.


## The Client WhatsApp group, 2026-11-03 to 2026-12-12

Recorded 2026-12-12 from the group's text export (kept outside the repository,
in `C:\Cospire\WhatsApp Export 2026-12-12\`). Voice notes were not transcribed,
so anything settled only in a voice note is missing here.

- **Deadline pressure.** 23 Nov: the Client asked for the platform live within
  two weeks, since their next aptitude batch starts in about three weeks, and
  for a plan of action. 10 Dec: **the new batch starts on 20 December** and
  they want the LMS for it; if that is unrealistic, they want a timeline. The
  owner replied by voice note **committing to 20 December** (owner, 2026-12-12).
- **The Client has not reviewed the admin portal** (10 Dec): student-portal
  changes will change it anyway. They asked whether "the libraries" are ready
  to review.
- **VdoCipher:** the owner recommended the $149 annual plan (1,000 GB
  bandwidth, 100 GB storage) and warned the 200 GB plan runs short above about
  20 students; the Client chose **the 3-month, $49 plan**, bought on the
  `tech@cospire.in` account (done 26 Nov). Bandwidth needs watching against
  the batch size.
- **Supabase Pro ($25) is done** (Client, 27 Nov).
- **Gemini billing** has an issue the owner is looking into (25 Nov); still
  unresolved (owner, 2026-12-12).
- **Content and data:** aptitude questions with metadata shared 8 Nov; the
  programme workflow and the MU and Ashoka aptitude syllabus in Tab 2 of the
  shared sheet (12 Nov); the first set of videos in a Drive folder (20 Nov).
  MU mocks are **2 hours overall, no section time limits** (10 Nov). Question
  IDs on the uploaded mocks were assigned in order by Two19 (14 Nov).
- **Reference mock sites** from the Client (a Lovable app, with an analytics
  preview) shared 23 Nov after the call.
- **Design rounds.** Prototype sent 29 Nov; the Client's design feedback doc
  3 Dec, discussed on a call 4 Dec; a desktop design sent 5 Dec, then a phone
  version; agreed **desktop first, phone after it is final**. 9 Dec: the
  Client praised the design and added a *design feedback* tab to the master
  doc; some points need a call; they want **the complete working version**
  afterwards so they can test and launch. The design call is being set for
  12-13 Dec (around exam dates).
- **Colours confirmed:** green `#1F9D63` (application readiness), navy
  `#182B50` (text, sidebar), blue `#335EAD` (links, arrows, tags, icons).
- **Design questions, handled in the separate design work, not tracked here**
  (owner, 2026-12-12): course
  progress bar green when full, or shades of blue (Aditya suggests dark blue,
  rest blank); in the mock question palette, MU leaves unvisited-unanswered
  questions white and turns visited-unanswered red, and the colour for
  *mark for review* is undecided.
- **Feedback board:** one entry, 9 Dec: mock timeline, unlock mocks by date
  (*Next recommended action* 1b in `CONTEXT.md`).

## The design walkthrough call, 2026-11-29

The owner, Two19 Labs and the Client's team, 11 minutes. Transcript kept
privately in `Context/` (machine-transcribed, partly unclear).

- **Two19 showed a redesigned student dashboard and the admin console.** The
  student design moves courses, ARS progress (where the student stands, the
  mentor's comments, tasks left), mocks (attempted, not attempted, instructions,
  solutions), mock analytics (last three scores, accuracy by section, suggested
  topics) and pending documents into the sidebar. The Client liked it ("much
  better", "self-explanatory") and said the earlier home page was hard to review
  because of small oddities such as the "Student" label (removed in #133).
- **The Client's main correction: the platform is not aptitude-first.**
  Aptitude is one course among several (group discussions, guesstimates and
  others), so **mocks and analytics belong inside the Aptitude course**, not at
  the top level of the student portal. This matches the course sidebar in their
  23 Nov review (Videos, Practice, Mocks, Analytics, Revise, Schedule).
- **Next steps agreed:** Two19 sends the design file; the Client reviews design
  and content over 2-3 days, from the student side first (admin and mentor
  follow, since student changes flow into them). Meanwhile Two19 implements what
  was already agreed (the 23 Nov review) on the platform itself.
- **New ideas from the Client** (not yet decided, not built):
  - flag a question to admins when several students (e.g. five) all get it
    wrong, as a sign the question or key may be wrong;
  - alert on logins whose IP address changes a set number of times
    (`activity_log` already flags concurrent sessions and several locations,
    #73; an alert on top is new).
- **How further ideas arrive:** the Client asked whether to send them all now or
  as they come; answered "feedback", i.e. as they come, through the feedback
  board (#119).
- The Client apologised for the delays on their side.

## The Client's review of the home page and aptitude course, 2026-11-23

Written, from Tab 2 of the shared sheet (verbatim copy kept privately in
`Context/`). Owner's decisions D62-D66 and open questions N20-N24 are in the
private decisions file.

**Home page.** Sidebar: Home, Explore other courses, and Help at the bottom
(Help raises a ticket for a technical issue). Remove the "Student" label above
"Welcome back" and the "Next up" block. Home lists every course the student is
enrolled in; an End-to-End enrolment (e.g. MU) unlocks its courses together:
Application, Video Essay, Aptitude, Group Discussion, Interview. ARS appears
only for the students who use it.

**Aptitude course.** One course per college (MU, Ashoka, MESA), each with its
own syllabus; a video or question is uploaded once and tagged to several
colleges. Course > sections (QA, LR, DI, VA/CR) > topics. Entering a course
switches the sidebar to Videos (default), Practice, Mocks, Analytics, Revise,
Schedule, plus Back to Home. A topic page holds one video (30-40 min; resume,
speed control, complete at full length minus 45 s) and 20-25 embedded practice
questions with instant right/wrong and a worked solution, then a link to the
Practice bank; **no PDFs**. Free roaming with a recommended next topic.
Practice: the question bank by section and topic, difficulty filter, 15/30/45
questions, untimed, feedback and solutions, bookmarks into Revise. A
recommended schedule per student or cohort (done / next / behind). A "Report a
Question" button on every page feeding an admin review queue. Analytics: the
Client will add.

**Owner's decisions (23 Nov):**
- Application, Video Essay, GD and Interview are ARS rounds; only Aptitude is a
  module course; an End-to-End enrolment grants both (a bundle).
- All of it is built at no charge.
- ARS shows automatically to students holding an ARS process grant.
- Help tickets and question reports share one admin queue.
- The topic loop has no PDFs: embedded practice questions replace "quiz +
  view-only PDF" (13 Nov).

**Already in place:** per-college courses sharing content (shared modules,
#124-#130), the course > section > topic shape, free roaming, video resume, no
PDF download.

**Open (Client, then owner):** what "Explore other courses" does (no payments,
Annexure B); the schedule's cohorts and "behind" rule; the practice picker and
difficulty filter (needs difficulty on every question); tagging questions to
colleges; where "Back to Home" sits; analytics content; MESA's syllabus.

## The mocks and content call, 2026-11-23

The owner and the Client's team. Rahul walked through the mocks. The transcript
is kept privately in `Context/` (machine-transcribed, partly unclear).

- **Owed to the Client, by the owner:** reading the two documents they added to
  the shared Two19 x Cospire sheet, "Home page" (five points on the student
  home page) and "Aptitude course" (the course's flow, the main programme to
  build). Not yet read on the call.
- **Working relationship:** Two19 Labs thinks through the flows as well as
  building them, but the final flow is the Client's call.
- **Videos are recorded and ready** (in a Drive folder). Upload starts now, and
  the aptitude course is then built on the shared modules (D61, live since
  #124-#130). Other courses, such as a group-discussion course of about two
  videos, follow later with the same features.
- **The student mock screen is broadly done**; the admin flow behind it needs
  work. The instructions page before a mock (#118) exists, but its content
  needs checking.
- **Mocks, as Rahul proposed** (reference: the Client's old prototype, other
  test-prep platforms, and an HTML mock-up he made with an AI tool, which he
  will send):
  - The mock card shows attempted or not; clicking it opens a page to
    re-attempt or view solutions.
  - **Each attempt listed with its number and date**, each with two options:
    analytics and solutions.
  - **One results page** with summary and analytics together, not three tabs.
  - **No PDF download of solutions** (piracy). Solutions and the question
    review, showing where the student went right and wrong, stay on the
    portal. The live app offers no download today.
  - **Analytics:** the basic table and progress, plus a detailed topic-wise
    view (e.g. 2 of 2 right per topic). "Strongest section" and "needs
    improvement" are not needed. One graph: **score across attempts**
    (first, second, third). Other graphs only if they add something; tables
    are preferred.
  - **New: a "foundation check" in each mock.** A few easy questions per
    topic (four or five) are marked as foundation; getting one wrong flags the
    topic as a concept to revisit, not a careless slip ("do this first"). The
    owner agreed to add it, including the admin side for marking questions.
    The name is not final.
  - Layout clean; visual polish is Two19's.
- **Design approach:** references first, then an AI-assisted flow, then an
  HTML mock-up. Aditya to send a voice note on it.
- **The Client sends:** Rahul's HTML mock-up and screenshots, possibly a
  written note, and a public link to the old prototype (it currently asks for
  a login).
- **Timeline:** set once the Client's content and information are in; fixes
  are quick once they are.

## The Client's written topic flow, 2026-11-12

Not a call. The Client sent the LMS workflow and the Aptitude syllabus (a PDF
kept privately in `Context/`; also Tab 2 of the shared Two19 x Cospire sheet).
The syllabus is three topic tables, each with a question count or range per
topic and a good-score target:

- **Page 1, apparently MU** (three sections of 15, as the MU mocks): LR (blood
  relations, directions, linear and ranking arrangement, comparisons,
  syllogisms, matrix puzzles, misc. reasoning), QA (percentages, profit and
  loss, discount, averages, ratio and proportion, mixtures and alligations,
  time and work, time speed distance, permutation and combination), DI (tables,
  pie chart, line graph, bar graph).
- **Page 2, Ashoka** (links to Ashoka resources): LR, QA (adds mensuration,
  geometry, functions, sequence and series, basic maths, number patterns) and
  Critical Reasoning (passage based, misc. reasoning, problem based, explain
  the reasoning).
- **Page 3, "DSAI"** (owner, 2026-11-13; what DSAI stands for is not yet known, ask the Client): LR (adds coding-decoding, data sufficiency),
  Mathematics (adds quadratic equations, matrices and determinants, limits,
  differential equations, probability), DI.

Many topics recur across the three papers, which is the case for shared
modules (D61).

- **One workflow for both MU and Ashoka.**
- **Per topic** (e.g. Percentages): the student opens the topic, watches its
  recorded class, then gets the topic's question bank in two forms: a **quiz**
  attempted on the LMS, and a **PDF** read inside the LMS with **no download**.
  Then the next topic (e.g. Profit and Loss), the same way.
- **Mock tests are a separate section**, added when the academic plan calls for
  them.
- **For the design (D61):** the "practice set" maps onto what is already built:
  the quiz is a topic test (an unproctored mock), the PDF a protected document.
  No new practice-set feature is implied. Nothing says the steps are locked, so
  gating stays off (manual §13.1).

## The programmes call, 2026-11-11

The owner and the Client (transcript kept privately; parts were unclear).

- **Modules as building blocks: agreed.** Build a topic once (Time and Work,
  Percentages, Reading Comprehension) and package topics into a programme.
- **A variation is its own module** (easy, medium, tough Profit and Loss, or one
  specific to an institute).
- **A topic's flow** is broadly a video, a formula document, a short topic
  test, then a second recording; it may differ per topic and a step may be
  skipped. "A video, a question bank and a quiz": the owner confirms the
  question bank here is a separate practice set.
- **Topic tests are unproctored quizzes.**
- **Videos** are recordings of live classes: one or two long ones per topic
  now, with the option of about ten short ones later.
- **Programmes are set up mostly from documents.**
- **The Client sends** the topic list and the written topic flow.
- **Feedback:** one entry per thought; the feedback board (#119) came of this.
  The Client asked to be told when something is outside scope or costs extra.
- **Leftover placeholder copy** was seen in the Documents section.
- **"Not smooth"** means the admin flow, the ARS process import above all
  (owner); to be discussed.
- **Ideas, not to act on now:** flag a question that five or more students
  attempt and none get right; set difficulty from results after about fifteen
  attempts. The owner wants these as a dashboard, later.
- The owner reported all seven MU mocks loaded and one sat through.

## The metadata and flow call, 2026-10-22

Two19 Labs (the owner and Aditya) with the Client. Transcript pasted by the
owner on 2026-10-23, at `../Context/2026-10-22 metadata and flow call -
transcript.md`, outside git. In that recording **"You" is the Client and "Them"
is Two19 Labs**. Machine transcription, partly Hindi, with gaps.

### Told to the Client

- The platform is built end to end; what remains is the user flow and importing
  their documents and videos.
- Analytics today is bare: mostly a list of questions.

### Settled

- **Per-question metadata (N18, D39).** The Client's documents carry the section
  but not difficulty or topic. **Difficulty is easy, medium or hard**, which
  analytics depends on. **Marks are constant per question**, so they are not
  written per question. The Client will write each question's metadata next to
  it in the document, using AI to do it, in any format. The importer already
  reads a stated difficulty and topic and only judges one when it is missing
  (`import-prompt.ts` rule 3), so **no code change is needed**.
- **Sections (N4):** QA, LR, DI, VA (verbal ability) and CR (critical
  reasoning). VA is not used in current papers but will be needed for some
  tests.
- **VdoCipher stays on the trial** and is bought after the 30 days, once the
  build is in place (consistent with D49).
- **Answer-key errors (D48):** raised. Two19 sends the questions with wrong
  keys, the Client confirms, and the fix is made in the document itself.

### Next steps

- **Two19 Labs:**
  - send the list of metadata each question needs
  - send the questions whose answer keys look wrong
  - give the Client the domain-registrar steps to verify `cospire.in` (assumed in the call) for email
    (N19; "can be done today")
  - attach the custom domain to the app later, "two-minute work"
- **Client:**
  - write metadata into every question document and send them consolidated
  - share the flow of every existing programme, for example Ashoka Aptitude:
    video (time and work), then practice, then mock (N15). The owner said the
    admin side of programme import is unclear without it
  - decide which analytics students and admins need, and how each should be
    shown (pie chart, bar graph and so on) (N5, N7)
  - send changes and feedback from 24 to 28 October, once back in Gurgaon
  - send the transcript (done: the owner pasted it)
- **Availability:** the owner and Aditya are in Indore from 29 October to
  2 November.

### Not discussed

Supabase Pro (N14), Vercel Pro (N3), Gemini billing, and the Client's earlier
target of **student access by the end of October**. With the Client's feedback
due 24-28 October and Two19 away 29 October to 2 November, that date looks
unlikely and should be confirmed in writing.

## The design and content call, October 2026 (recorded 2026-10-12)

The owner with the Client. **The exact date of the call was not given**; it
took place shortly before 2026-10-12, when the owner's summary was recorded
here. The Client's transcript arrived on 2026-10-18 and is at
`../Context/2026-10 design and content call - transcript.md`, outside git. The
decisions are D25–D32 in `docs/decisions/2026-10-12-decision-statement.md`
(untracked).

### Shown

- The built platform in its new UI. The owner said the whole platform is built,
  with some flow changes still pending. Of the admin flows, mock building from
  documents and the rest are set up; programmes and video remain.
- Two colour systems: the original navy and cream, and a plain white
  alternative.

### Settled

- **Font: Inter**, for body and headings. The Client found the earlier Cospire
  fonts tiring to read and less professional for an LMS. Recoleta is no longer
  owed.
- **Colours: the original navy and cream**, for consistency with their existing
  video colours and brand material. The white system is dropped.
- **Content migration starts now, with ARS and mocks**, ahead of video
  production.

### Learned

- **Timeline:** the Client expects **student access by the end of October** and
  a **fully stable product by the end of November**, after testing.
- **Billing:** the Client had seen three small charges. The owner explained they
  were ₹2 card-verification deductions, refunded.
- **Supabase Pro** will be needed for student video submissions (Free holds
  1 GB) and daily backups. The Client is to come back on it.

### Next steps

- **Owner:**
  - send a list of pending items with the payments they need (the video cycle,
    Gemini API billing)
  - look into the Gemini billing deductions
  - share the Supabase link
  - import the existing content, and later train the Client's team to upload
    content themselves
- **Client:**
  - send a rough curriculum flow for a programme such as Ashoka Aptitude prep
    (video, document, mock or sectional test). The curriculum builder exists
    (PR #72), so this is content plus a check of the builder against their
    flow, not a new build
  - decide on Supabase Pro
  - send the ARS and mock documents through a shared drive, organised and
    rechecked
  - send the meeting transcript

### Not covered in the summary

These were on the agenda prepared on 2026-10-10 and the summary does not mention
them, so they remain open as before:

- VdoCipher access and date, Vercel Pro or the hosting choice (N3), custom SMTP
- the five section names (N4), the written list of programmes and what "ARS"
  stands for, where "Ashoka" belongs
- the exam screen staying CAT-like, the on-screen number pad and calculator,
  mocks opening in their own window
- the clause 16.1 amendment and clause 12 quote for work already built, sub-admins
  and the mentor-report parser, the countersigned agreement with the Kickoff
  Date, the written clause 4.4 notice that video slips
- time-per-question analytics (N5), the Excel export (N2), the MESA
  question-type fork, the consolidated feedback list
- the signed-URL limit of the document watermark

## The status call, 2026-10-01

The owner and Aditya Singhani with the Client's founder, about 22 minutes. The
transcript is at `../Context/2026-10-01 status call - transcript.md`, outside
git. The decisions that follow from it, and the owner's own of the same day, are
in `docs/decisions/2026-10-02-decision-statement.md` (D7–D24).

### Told to the Client

- The test engine and the platform outside video are built. The team is now on
  usability, and video waits for VdoCipher. The owner put the work at "70 to 75%
  done". That figure is the owner's, not a measurement.
- Aditya showed his **reference design** for the exam and results screens: an
  instruction screen, the question palette, per-section submit, results with
  section-wise performance, **time spent per question**, and the tab-switch
  record. **This was a design, not the deployed build.** Nothing records time
  per question today.

### Settled

- **Marks belong to the mock, not the question bank.** The founder: "we should
  have it in the mock… and not the question bank". Their marking is constant,
  +1/0 or +1/−1. This settles 28 Sept O1 as option B. **Verbal only**: Annexure A
  names marks as mandatory question metadata, so a written line is needed
  (clause 16.1) before marks are removed from questions.
- **Duplicate handling accepted** as described: an exact match links
  automatically, a similar one is flagged for a person. "Perfect."
- **Gemini billing: the Client will pay**, about ₹1,000 prepaid to start. The
  account must stay in Cospire's name (clause 3.8).
- **Five sections**, with the ability to add more ("general knowledge"). The
  exact five names are not clear from the transcript.

### Learned

- **Their documents carry no metadata**: no difficulty, marks or topic. The
  founder's instinct was to import and then tag topic and difficulty by hand. He
  also floated a Google Sheet with difficulty and marks columns. The owner said
  the model can find the topic, and difficulty should be Cospire's own call.
- **Volume:** 200–300 documents, 10–40 questions each. Question banks come in
  levels 1–3, with 3 hardest, plus separate "advanced" documents. **A document
  never mixes sections.**
- Their analytics wishes are not yet written down: "all the things that were
  existing in the Lovable side are needed", and more to come.

### Committed in the call, to watch

- **An Excel export of the whole bank**, with IDs, questions and options. Offered
  by the owner, accepted. Not in Annexure A, so clause 12 unless absorbed.
- **AntiDeploy instead of Vercel**, proposed by the owner, who knows its founders.
  The founder is open but will discuss it internally. Not decided. It must run
  this application and be in Cospire's name (clause 3.8) before it is
  recommended in writing.

### Next

The Client's team will send **one consolidated change list over the weekend**,
then meet on **Sunday 4 or Monday 5 October**. The founder asked that their
changes be discussed rather than simply accepted. Changes beyond Annexure A still
go through clause 12.

**Not raised in the call, still owed:** the written Kickoff Date, the VdoCipher
date and the clause 4.4 extension in writing, SMTP, Supabase Pro and the hosting
plan, TITA tolerance, mentor per student or per process, whether the answer key
sits in the same file, sub-admin permissions, and the written amendment.

## The walkthrough call, 2026-09-21

The owner demonstrated the build to the Client's founder: the document viewer,
user and mentor management, the ARS process importer, a student handing in a
round, the mentor queue and outcome recording, and the report template importer
and mentor report. The question bank was shown running locally. The transcript is
at `../Context/2026-09-21 walkthrough call - transcript.md`, outside git. It is an
automatic transcript, patchy in places, and the date is inferred: the owner
supplied it on 2026-09-22 as "the meeting yesterday".

### Settled

- **One central question bank.** Mocks, practice tests and anything else that
  holds questions are built by picking from it. Students never see the bank
  itself. The owner recommended this and the founder agreed, for a reason that
  matters later: he wants a student eventually to see every question they have
  attempted in a topic and how they did, which needs one repository. **This is
  what PR #49 already builds**, so nothing changes.
- **Paste-a-prompt confirmed again**, this time for whole ARS processes: "this
  is good, this is convenient", and he chose it over paying for an API key. He
  called it a good jugaad at no cost.
- **The Client reviews flow and logic now, and the look later.** He said the
  screens "really need to be beautified" but asked his team to comment only on
  the technical side and the flow for now. The owner told him "the UI is not
  worked upon at all". That understates it: the shell and the ARS form were
  re-skinned on 2026-09-20. What is true is that the panels inside the admin and
  mentor screens have not been reworked one by one.
- **Autofill in application forms: the founder left it to the owner** ("you can
  take a call"). The question was whether a student's name, email and similar
  fields should come from their account or be typed in.

### Two19 committed in the call

- **A full-screen mode for the document viewer.** "That can be done easily." It
  does not exist today.
- **A small watermark: decided by the owner, 2026-09-22.** The founder wants
  students to have a good reading experience and said Cospire branding "and
  that is it" would do, since anyone can put the content into a model and
  recreate the questions anyway. **One small watermark per page, in the bottom
  left corner, drawn once and not tiled.** Today the viewer tiles the watermark
  text, rotated, across the whole page at 0.16 opacity
  (`drawWatermark` in `src/features/documents/components/document-viewer.tsx`),
  and that is what changes. The text stays what `composeWatermark` produces
  unless the owner says otherwise. Accepted with the decision: one corner mark
  can be cropped out of a screenshot, where a tiled one could not. Update the
  comments above `drawWatermark` when it is rebuilt, since they argue for
  tiling. Not built yet.
- **Landscape PDFs.** "A lot of PDFs that we have created right now are
  horizontal." The owner said it is not a worry. **Not verified:** nobody has
  opened a landscape PDF in the viewer to check how it fits the frame or how
  the watermark lies on it. Test with one of their real files when they arrive.
- **An alternative to one shared chat for question IDs.** Designed on
  2026-09-22; see *Question IDs and mock documents* below.
- **The report template's round selector: rechecked 2026-09-22, 7 of 8 on the
  deployed URL.** While linking imported components to the new Ashoka process
  in the demo, the owner said "some error is happening" and "this should be
  Ashoka specific". A throwaway run against `https://cospire-roan.vercel.app`
  reproduced the demo: a template as the importer leaves it (no programme, no
  links) was moved into a new process and activated, each component was linked
  to a round, and one was unlinked with "No round". **All of that saves
  correctly**, confirmed by reading the rows back, and live counts returned to
  baseline. **The one failure is the defect the demo hit:** the selector offers
  every round in the organisation, not the template's programme's rounds.
  `getTemplate` in `src/features/ars-report/queries/get-template.ts` selects
  `ars_rounds` with no `course_id` filter, and the options show a bare round
  name. Live data has 8 rounds across 4 processes, and "Personal Interview and
  Group Discussion" appears in two of them, indistinguishable in the list. So
  an admin can link a component to another process's round and not know it.
  **Fix:** when the template has a programme, offer only that programme's
  rounds; when it has none, label each option with its process name. **Built
  in PR #50**, merged 2026-09-22 as `9d6364f` and deployed, no migration. A
  round already linked from another process also stays listed and labelled,
  so a save cannot silently unlink it. `scripts/verify/report-round-links.mjs`
  passes **8/8 on the deployed URL**, counts back to baseline.
- **Skeletons looked absent on student and mentor screens** (the owner's own
  observation during the demo). **Fixed and deployed 2026-09-22 in PR #52**
  (`39860c6`). Every page already had a skeleton. Seven detail screens borrowed
  their parent's, under the parent's title, and sign-in went through an extra
  `/dashboard` round trip. See the Completed row of 2026-09-22.
- **The mentor report screen's layout is broken.** "The UI is messed up, I need
  to [fix] that." Add it to the panel-by-panel re-skin list.
- **Send the Client access to the build** so their team can sit with the flow.
  The founder closed on this as the next step.

### New scope, to be recorded rather than absorbed

Both of these go into the clause 12 and 16.1 written amendment beside the items
already listed under *Next recommended action*.

- **Sub-admins.** Admins who can add processes but not delete anything, so not
  everyone has master-admin control, possibly in several categories. The owner
  asked the Client to define what each kind may do. Annexure A has three roles;
  a fourth touches every policy that checks for an admin, so it is quoted once
  they send the definition, not absorbed.
- **A parser for the mentor's report.** The founder said mentors will dictate
  their assessment into an AI tool and want to paste the result in rather than
  fill the form by hand. The owner agreed to keep both routes, and added that
  "wherever there is a manual entry step, we could shift that to a parser". That
  sentence is an open-ended offer; do not let it be read as a promise covering
  every screen.

### Still open

- **"Mark as optional."** Reads as marking an application field optional or
  required. **The form engine already supports it**: every field carries a
  `required` flag, optional by default (`src/features/ars/form-builder.ts`).
  Confirm that is what he meant and show him where it is.
- **Five kinds of content.** The founder named practice documents, class
  documents, advanced documents, question banks and mocks, and said "everything
  is question documents" with some theory. Whether practice documents and class
  documents are protected PDFs in the library or sets of questions built from
  the bank has not been decided. Their samples will show which.

### Owed by the Client from the call

1. **Two or three documents of each of the five kinds.** A team member was
   meant to send them already and had not been asked.
2. **Their question lists for mocks**, so the bank can be filled and the
   importer tried on real material. "I'll check with the team."
3. **A definition of sub-admin permissions.**
4. **One consolidated list of feedback on the flow.** He expects many rounds of
   changes. The delivery plan's two working days for feedback applies, and
   change requests beyond Annexure A go through clause 12.

### Question IDs and mock documents: designed 2026-09-22

**The goal, from the owner:** the Client uses question IDs to write a mock as a
document, pastes it in, and the mock is built with no manual picking.

The founder agreed each question needs a unique ID but rejected one shared
Claude chat that allocates them, since the whole team would have to use it,
and suggested IDs by working session. **Neither is needed. The database
already issues the ID**: `questions.id` is a `bigint` identity, unique, issued
on insert and never reused, so no person or chat allocates anything and two
people importing at once cannot collide.

1. **A readable form, with no migration.** Show every question as `Q` plus its
   id padded to five digits, such as `Q00042`, computed from `questions.id` and
   not stored. It appears on each bank row and the question page, and bank
   search accepts it. The parser accepts `Q42`, `q00042` and `Q-00042` as the
   same question. An archived question keeps its ID.
2. **Getting IDs out without copying them one by one.** The question importer's
   approval step lists the IDs it just created, in paper order, ready to copy;
   the bank offers "copy IDs" for the current filtered list, such as all hard
   DILR questions. A DI set is one ID, the stimulus.
3. **The mock document is a fixed plain-text template, parsed directly with no
   AI model.** An ID must be matched exactly and there is nothing to interpret,
   so a model adds only a chance of a mistyped ID. The Client writes it in a
   Google Doc and pastes it:

   ```text
   Mock: CAT Full Length 3
   Duration: 120
   Negative marking: 1 on mcq, mcq_multi
   Attempts: 1
   Allow mobile: no
   Proctoring: yes

   Section: VARC | 40
   Q00101, Q00102, Q00103
   Section: DILR | 40
   Q00210, Q00215
   Section: QA | 40
   Q00301, Q00302
   ```

   With one section and no minutes, the mock has overall timing only, matching
   the builder's existing rule. A document in some other layout can still be
   turned into this template with any model, the same copy-a-prompt habit the
   Client already uses.
4. **All or nothing, with a preview, like every importer here.** Refused, with
   the line number: an ID that does not exist or is archived; a DI child's ID,
   answered with "use the set's ID, Qnnnnn"; an ID used twice; section minutes
   that do not add up to the duration; and any setting outside the builder's
   own limits. A DI stimulus ID brings all its children, in order. On confirm
   it calls the existing `save_mock` function, so there is **no new write path
   and no migration**, and the result opens in the ordinary mock editor.
5. **Later, and only if wanted:** paste a whole new mock paper so the questions
   go into the bank and a draft mock is made from them in one step. This was
   the second route discussed in the call. It still uses the central bank.

Where it lives: a parser beside `src/features/question-bank/mock-form.ts`, unit
tested, and a route at `/admin/mocks/import`. Build it after PR #49 merges, on a
new branch. **The Client's side of it:** import questions first, then write
mocks from the IDs the bank shows.

### The schedule

The founder asked twice, near the end, for the project to be finished on time.
The owner answered "I definitely think that we're on time and we will complete
it", and promised to raise any delay early. **The owner confirmed on 2026-09-22
that the schedule holds and the remaining build will land on time.** No clause
4.4 notice is planned for the build itself. VdoCipher access is a separate,
client-owned dependency and stays listed under *External blockers*.

## The ARS meeting, 2026-09-16

A call with the Client's founder about ARS. The full transcript is at
`../Context/2026-09-16 ARS founder meeting - transcript.md`, outside git: the
recording carried no audio, so it was read frame by frame from a screen capture
of a transcript, and the recording begins partway into the meeting.

This section is the record of what it settled. Where it contradicts the Step 3
decisions of 2026-09-12, **the Client's answer wins and this section is right.**

### Settled

- **Two-way rounds stay off the platform.** Interviews, group discussions and
  guesstimates happen elsewhere -- a guesstimate is a video call run like a
  consulting case. The platform shows the student the step, its dates and
  deadlines, and holds the mentor's evaluation afterwards. The founder raised
  the contractual limit himself. This closes the Annexure B question that had
  blocked the round design, and it means **a round needs date and deadline
  fields**, which nothing in the schema has today.
- **A round is built from a fixed set of components:** video submission, short
  or long written answer, a form, an essay, email writing, and an aptitude test
  (a mock). An ARS process may have **any number of rounds**; three to five is
  usual. Admins compose a process out of those components.
- **A process belongs to an admission process, not to a student.** Students are
  enrolled into it; a college that changes its admission process gets a new one
  built. One student can be in several processes at once.
- **Mocks are built on the mock page and attached to ARS**, never authored
  inside ARS. Scoring is automatic and **a mentor never touches a mock score**.
  Negative marking stays a per-mock toggle, usually off. Timing is per test,
  sectional or not.
- **Word limits are configurable** on every written input.
- **Question import:** a standard prompt run in Claude with the output pasted
  into a parser in the platform, rather than a built-in API integration the
  Client pays per call for. The founder agreed to this in the call.

### What this changes in work already designed

- **ARS-specific mocks DO appear on the student's dashboard**, and a student can
  sit one on its own. The 2026-09-12 answer -- that they show only inside ARS --
  is superseded. What limits them is **who is enrolled** (the "advanced
  end-to-end" students), not hiding the mock.
- **Application rounds DO take file uploads:** resume, tenth-grade marksheet,
  certificates. They are real files kept in the back end, with an option to
  delete later; not a pretend upload. The 2026-09-12 answer of "text only" is
  superseded, and this pulls the Storage bucket of step 4 forward into the
  application round.
- **Scoring and the mentor's write-up happen at the end of a whole process, not
  per submission.** `ars_feedback` as designed hangs one row off one submission,
  which is now the wrong shape. This is why the step 3 migration is being
  reworked rather than applied.

### New scope, to be recorded rather than absorbed

- **The ARS report.** The founder described a report with subjective scoring on
  set parameters, written descriptions, detailed observations, a plan of action,
  strengths and weaknesses, on a template the admin can change, with any field
  left blank by a mentor. Annexure A promises that a mentor "writes feedback and
  marks a submission as reviewed". A configurable report builder carrying
  quantitative and qualitative sections is more than that, and it is the largest
  single piece of new work the meeting produced.
- **Further modules named in the same call:** feedback, onboarding, offboarding
  and student journey trackers, wanted **before** the video module.

### Two commitments made in the call that need attention

- **"In the next 15 days we'll be ready and tested with ARS and the mock test?"
  -- "Definitely."** That is roughly 2026-10-01, and it covers the question
  bank, the test engine and the whole of ARS, none of which is built. The Client
  was also told the project is "still on track" with only a slight VdoCipher
  delay. Nothing has been sent in writing that revises the date, and this file
  has recorded since 2026-09-14 that the original six weeks would not hold.
  **Either what "ready" means on 1 October is cut down, or the date is reset in
  writing.** Clause 4.4 requires the notice at the time, not at the end.
- **A build-now, invoice-later arrangement for extra work.** The Client asked
  not to price every small item, and Two19 agreed to invoice additional work
  with the final payment. Clause 12.2 and 12.3 say the opposite in terms: each
  request is quoted, approved in writing, and **nothing is built first and
  invoiced afterwards.** Both sides want the friction gone, which is fine, but
  clause 16.1 makes it a written amendment. Until that exists, "whatever the
  additional work and pricing might be" is an open-ended promise with no number
  attached.

### Still unresolved after the meeting

- **The MESA benchmark contradicts the agreed question types.** The founder
  calls the MESA MAT process the benchmark and describes logical reasoning, an
  aptitude test, email writing and a video essay as **four components of one
  test**, with an application at the end. Annexure A fixes the question types to
  four automatically scored ones, with no written or uploaded answer inside an
  attempt. The choice recorded on 2026-09-15 -- restructure into separate rounds,
  or quote for extending the engine -- was never put to him and is still open.
- **Where the Aptitude Prep bundles sit.** "These are all a part of ARS", then
  "got a little confused, but everything is clarified", and the matter was left.
  They read as course bundles of videos, PDFs and tests rather than ARS rounds.

### The report template, supplied 2026-09-18

The Client supplied a completed sample report, and the owner confirmed it is the
shape to build. **The file is not in this repository and must not be**: it names
a real student and carries her board marks, her venture, and candid assessments
of her communication. Clause 13.3 and the rule at the head of this file both bar
it. It sits outside git, and no migration, seed or pull request reproduces any
of its content.

What its structure settles, which prose had left open:

- **The component table is weighted**, and the overall score is **computed** from
  the parts, not typed. The sample's five components reconcile exactly to its
  printed total, so a mentor editing one score must not be able to leave a stale
  or invented total behind.
- **The sub-metric table differs per component.** One scores each metric and
  comments; one carries narrative and no scores; one scores with a tag and no
  prose. Even the column heading differs across four words. So the heading and
  the column set are template data, not code.
- **Narrative blocks are optional per component** -- strengths, development
  areas, action plan. The sample omits one of each in different components, and
  the founder said so in terms.
- **A component need not be a round.** Four of the sample's five map onto rounds;
  "Profile & Content" does not, because no round exists in which a student
  submits a profile. So a component *may* name a round and is not required to.
  This was the one genuine modelling fork and it is now closed.

**Scope.** Annexure A promises a mentor "writes feedback and marks a submission
as reviewed". A configurable template carrying weighted quantitative scoring is
more than that sentence, and it is the largest single piece of new work the
2026-09-16 meeting produced. It is being built on the owner's instruction of
2026-09-18; **the clause 12 quotation and the clause 16.1 written amendment are
still outstanding and are not settled by having built it.**

### Round deadlines: accept late, stamp it, show it

Decided 2026-09-18, after a review found that `opens_at` and `due_at` were read
by nothing at all -- no policy, no trigger, no function -- so a student could
submit a month after a deadline and the database would accept it silently.

A late submission is **accepted and stamped**, never refused. Refusing means a
student whose upload finishes a minute past midnight is locked out of their own
process and telephones Cospire; accepting silently means the deadline is a
label. The stamp is computed from the **server clock** against the round's own
`due_at`, which is operating manual rule 1 applied to a deadline rather than a
timer. Whether lateness costs anything stays a human judgement, as it is off the
platform.

`submitted_late` is null while a draft, and null when the round carries no
deadline -- which is deliberately not the same as "on time" and must not be
flattened into false.

### Owed by Two19 from the call

1. A document listing everything needed from the Client, including content and
   any app subscriptions.
2. Go through the MESA ARS app properly; the founder asked twice.
3. Review the three further public mock sites he was adding.

## The Masters' Union ARS process, read 2026-09-18

The Client sent the two public links behind their live MU ARS process, and the
owner asked that it be rebuilt here end to end and then made replicable. It is
the first real specification this project has had for ARS, and reading it
settled several open questions and opened one gap.

**The process is three rounds:** an application, an aptitude test, and
interviews plus group discussions. The third is off the platform, which is what
`submission_mode = 'offline'` already exists for.

**The aptitude round is a mock**, and its specification maps onto the planned
schema without change: three sections (QA, LR, DI), 45 questions, two hours
overall, **no sectional time limits**, sections switchable at will, **no negative
marking**, solutions shown afterwards. It cannot be delivered here yet: the
question bank is built (unmerged, 2026-09-21), but the mock builder and the test
engine are not. For a demonstration it can be an
off-platform round linking to the Client's existing test, labelled honestly.

**Components are not rounds, and their own data proves it.** The MU process has
three rounds; the sample report has five components. The application round feeds
*Profile & Content* and *Video Essay*; the single interview-and-GD round feeds
two separate components. The decision of 2026-09-18 to let a component name a
round without requiring one was therefore right.

**The application form broke the old `config` shape, which is the useful
finding.** It has four steps with per-step drafts and a progress reading,
sections inside each step, eight field types, a 200-word essay with a live
count, fields pre-filled from the account, and fields that appear in answer to
another field. `config` had carried a flat `{ fields: [...] }`, which cannot
express any of that. `src/features/ars/form-schema.ts` replaces it, and the
Client's real application is transcribed into the test suite so that any change
breaking it fails loudly.

**Conditional fields are deliberately not in the first version.** The MU form
hides the expected-passing-year fields unless the twelfth results are not out.
Version one shows every field instead. The form stays usable and the gap is
recorded rather than pretended away.

**Two things to put to the Client.** Their application has **no file upload at
all**, though the founder said resumes, tenth marksheets and certificates would
be needed -- so either the form predates that or uploads belong elsewhere. And
step two of the application, "Aptitude Test Details", collects *self-reported
scores from other exams* and is **not** the aptitude test round; two different
things with nearly the same name.

## How content is organised and granted: answered by the Client, 2026-09-06

The open question from 2026-09-03 is **answered**. Nothing built is wasted, and
no contract variation is needed.

### What Cospire said

Content is organised as **programmes**, one per target institution per content
type. The names came through a voice transcript and are **not yet confirmed in
writing**, but the shape is: *Masters' Union - aptitude prep*, *Masters' Union -
ARS*, *Ashoka - aptitude prep*, *Ashoka - ARS*, and others. The exact list is
still owed by the Client.

1. **A programme is a `courses` row, created by the admin.** Not a fixed list in
   code. The Client explicitly asked for the freedom to add programmes himself
   rather than being locked to a list we ship. `courses` is already a table, so
   this costs nothing beyond the admin screen in Phase 2.
2. **Access is granted per programme, with individual grants as the override.**
   "Mostly grouped, but with the ability to give access individually", in his
   words. Both mechanisms, not one.
3. **A student prepping for several institutions holds several programme
   grants.** That is the intended model, not an edge case.
4. **ARS rounds differ per institution, and the admin creates them per
   institution.** Confirmed 2026-09-06. This is the answer that has schema
   consequences; see below.

### Why this needs no variation

The distinction that matters: he described groups **of content**, not groups
**of students**. Content grouping is already in the schema as `courses`. Student
grouping - batches, cohorts - appears nowhere in the agreement or the schema and
would be a clause 3.9 variation. **If batches are ever raised, they must be
raised as a variation rather than absorbed.**

The scale problem that prompted the question also dissolves. Granting is not a
hundred students against forty documents; it is two or three programme grants
per student.

### What this obliges, and when

`courses` and `ars_rounds` now exist (Phase 5a steps 1 and 2). `curriculum_items`
does not, and waits for Phase 2.

| Obligation | Build it in |
|---|---|
| **`courses` must exist.** Nothing about programmes can be built until the table does | **Phase 5a, first step.** Pulled forward from Phase 2 on 2026-09-08, because ARS cannot carry a programme link to a table that does not exist. The table plus admin create and grant only — not `curriculum_items`, not the builder |
| **`ars_rounds` carries a programme link from birth.** Without it every student sees every institution's rounds | **Phase 5a, in the migration that creates the table** |
| **Course grants must cascade to curriculum content.** `private.student_has_document_grant` checks only `resource_type = 'document'`, so a programme grant opens no videos or documents. Cascading needs `curriculum_items` to know what a programme contains | **Phase 2, with the curriculum builder.** Not before: there is nothing to join to. ARS does not wait on this — a round belongs to a programme directly, so `private.student_has_course_grant()` reaches it without any curriculum |

**`content_access.resource_type` does not need widening.** It accepts `course`,
`video`, `document`, `mock` and cannot name an ARS round. Once rounds belong to a
programme, granting the programme reaches them, so the constraint stays as it is.

### Still owed by the Client

- The written list of programmes, with the names as students should see them.
- What "ARS" actually stands for. The agreement uses the term throughout and
  **never expands it**; it is Cospire's own vocabulary and will appear as a label
  in the interface, so it should be their words.

### The agreement's own words, for the next reader

The model above is consistent with all three places the agreement addresses it:
*"Content access and mentor assignment are granted manually per student"*;
*"Student, limited to content granted to them"*; and in the exclusions,
*"Automated purchase to access logic. Access is granted manually by an admin."*
Programme-level granting is still an admin granting, by hand, per student. It is
a shortcut through the admin console, not automated enrolment.

## Sequencing change, 2026-09-08

**The Client asked for ARS to be built first**, ahead of video and the test
engine. Scope is untouched; only the order moves.

**Only the next phase is committed.** ARS becomes **Phase 5a** and is next.
**Weeks 4 to 6 are deliberately left un-planned** until VdoCipher's arrival date
is known, because that date decides whether video slots alongside the question
bank or displaces something. Migration and handover stay last as Phase 5b.

Checked against the agreement before recording:

- **Not a change request.** Clause 12 covers functionality not described in the
  agreement; every module here is in Annexure A. Nothing to quote.
- **No payment consequence.** Clause 7 is 20% on signing and 80% on completion
  and acceptance, and clause 5 acceptance runs against clause 2, clause 3 and
  Annexure A — not the week table. Payment is not milestone-linked.
- **It does amend clause 4.3**, which names week 3 as video plus the first
  demonstration and week 6 as ARS. This needs agreeing **in writing**.
- **One delivery-plan promise moves.** Demo one was committed to showing *"a
  copied video link failing in a second browser."* That moves to demo two and
  must be said explicitly rather than dropped quietly.

**Why it is defensible on its own merits.** Phase 2 is blocked on VdoCipher and
nothing in it can start; ARS is blocked on a plan upgrade, which is a card
payment. The reorder swaps a blocked slot for an unblocked one and empties ARS
out of the final week this plan already calls overloaded.

**The honest counter, to be said in the same conversation:** video is the bigger
and more third-party-dependent module. If it simply lands in the last week
instead, the overload moves rather than clears. Video belongs in its own worktree
starting the day VdoCipher access arrives. If that has not happened by the start
of week four, video slips and **clause 4.4 applies** — the delivery date extends
day for day, notified in writing at the time.

**Client communications on this are the owner's**, decided 2026-09-08: the
resequence, the VdoCipher condition, the demo-one change and the Supabase Pro
timing all go to Cospire from the owner rather than being raised from here.

### What ARS needs before it can start

- **`courses` must exist first.** The decision of 2026-09-06 requires `ars_rounds`
  to carry its programme link in the migration that creates it. This is a small
  pull-forward from Phase 2: the `courses` table plus admin create and grant, not
  `curriculum_items` and not the builder. `content_access.resource_type` already
  accepts `'course'`, so no constraint change is needed.
- **Supabase Pro, now rather than before Phase 5.** 1GB of Free-plan Storage will
  not hold video essays, and `[storage] file_size_limit` is 50MiB. Clause 8.3
  already budgets it, so this is a timing note, not a new cost.
- **Not VdoCipher.** ARS video is a student upload reviewed by a mentor, not
  protected course content, so it goes to Supabase Storage behind a signed URL.
  That is precisely what makes this phase startable while Phase 2 is not.
