# ImportFlow

Mount `ImportFlow` inside the client wrapper for a list, supplying the page's
`searchParams.panel` as `current`. Open it with `PanelLink` using the same name
and `kind="work"`.
Pass any review-owned query keys in `drop` so closing the popup clears them.
Steps change inside the popup. Browser Back closes the popup, and the step's
Back button keeps the current import data. Closing or refreshing ends the
in-memory session. Persist any work that must survive either in the adapter.

For M2, implement `ImportFlowAdapter<Source, Part, Value, Data, Flag, Receipt>`.

- **Choose and read.** Render a controlled source chooser and call `onChange`
  when the source changes. `prepare` returns ordered parts with stable, unique
  IDs. For CSV or a document of IDs, one part is enough. `read` handles just its
  part, and `finish` combines the results in order and performs checks. Report
  real stages from these operations. Provide `paste` where there is a manual
  fallback. `pasteHelp` can show a copy prompt or instructions for that part.
  Expected failures return `{ ok: false, error }` with a user-facing message.
- **Copy and paste (`reader.manual`).** Return `manual: true` when the step
  prepares parts and waits for one pasted answer per part instead of calling
  `read`. Render `intro` above the parts, give each part `detail` (e.g. "12
  questions") and `copy` (the text its Copy button copies), and implement `paste`
  as the validator run on every edit. A part is done when `paste` returns ok;
  Continue is enabled once every part is done and hands their values to `finish`.
- **Details and corrections.** For paper imports, use P7's `findMissing` in
  `details.needed` and render `MissingDetailsStep` in `details.render`. Pass the
  updated import data with its answers applied to `onDone`. Return remaining
  issues from `correction.flags` and show an editor for the supplied flag.
  Commit a completed correction with `onChange(updatedData)`. The shell
  reevaluates flags and moves on when they clear. Omit either adapter when
  the import has no such step.
- **Review and settings.** Render a list or P6's `QuestionViewer` in
  `review.render`. It already sits inside a `ScrollPanel`. Use `review.panel`
  for a fixed header or a scroll index for a list. Keep committed edits in
  `Data` using `onChange`. Supply `settings` only when the import needs it and
  return true from `canContinue` once its fields are valid.
- **Approval and preview.** Return a typed receipt from an in-place action.
  With `mode: "draft"`, the adapter must save a draft server-side. Reuse a
  durable operation identifier or an existing server-side approval guard so
  a retry after an uncertain response, another tab or a reopened popup
  cannot repeat approval. Render the result with `summary`, and use the
  optional `preview` slot for a preview action such as opening the draft
  exam in its own window. Publishing belongs to the mock workflow.
