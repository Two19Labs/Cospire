# feat/course-builder

Admin course (programme) curriculum builder: alignment 3C and dead ends D4, D5, D6, D8 (owner decisions, 2026-12-19).

## Scope and files

- `src/features/curriculum/components/curriculum-builder.tsx`
- `src/features/curriculum/components/curriculum-panels.tsx`
- `src/features/curriculum/actions/curriculum-builder.ts`
- `src/features/modules/components/module-picker.tsx`
- `src/app/admin/courses/**` (only if needed; unchanged)
- `docs/context/branches/feat-course-builder.md`

Read-only imports: `src/features/modules/**` (attach/create actions, messages).

## Decisions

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

## Verification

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
