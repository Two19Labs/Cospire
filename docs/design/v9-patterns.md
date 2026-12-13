# v9 patterns: Panel, Modal, Tabs, SortableList, Toast

How every screen opens a drawer, switches tabs, reorders rows and confirms a save,
the way the Client-approved prototype ("v9") does. All five live in
`src/shared/ui` and are imported from `@/shared/ui`. Use them; never hand-roll a
second version. The reference screen is the admin course page
(`src/features/curriculum/components/course-detail.tsx`, `curriculum-builder.tsx`,
`curriculum-panels.tsx`). Open it next to this file.

Rules that apply to all five:

- They need the page to be dynamic (every signed-in page is). They read the URL
  with `useSearchParams`.
- Pages stay Server Components. The server renders the content; the primitives are
  the thin client part.
- Everything degrades without JavaScript: panels and tabs are real links, forms are
  real forms.

## 1. Panel (v9 `App.drawer`) and Modal (v9 `App.modal`)

A panel is open when the URL says `?panel=<name>`. The server page renders it.

```tsx
// page.tsx: pass the raw search param down
const panel = firstParam(query.panel);          // from @/shared/ui

// Anywhere on the page: the button that opens it
<PanelLink name="add-subject" title="Add a subject" className="button button--secondary">
  <Icon name="plus" />Add a subject
</PanelLink>

// Once on the page: the panel itself. It renders nothing unless panel === name.
<Panel current={panel} name="add-subject" title="Add a subject">
  <form action={addSectionAction} className="stack-form">
    <Hidden fields={{ courseId }} />
    <label className="field">
      <span className="field__label">Subject title</span>
      <input className="input" name="title" required />
    </label>
    <SubmitButton pendingLabel="Adding…">Add subject</SubmitButton>
  </form>
</Panel>
```

API:

| Component | Props |
|---|---|
| `Panel` (server) | `name: string`, `current: string \| string[] \| undefined` (the page's `searchParams.panel`), `title: string`, `drop?: string[]`, `children` |
| `Modal` (server) | same props; a centred dialog for a confirmation, e.g. "Release this report?" |
| `PanelLink` (client) | `name`, `title` (shown at once while the server renders the panel), `extra?: Record<string, string \| number>` (extra URL params, e.g. `{ section: 3 }`), `kind?: "drawer" \| "modal"`, `className?`, `children` |
| `PanelClose` (client) | `children`, `className?`. A "Cancel" / "Not yet" button for use inside a panel or modal. |

What it does for you: closes on Escape, the scrim and the X; keeps Tab inside;
moves focus in and returns it to the button that opened it; keeps the other URL
params (so the tab stays); shows the panel frame at once, before the server has
rendered the content.

**How a panel closes.** A form posts a Server Action; on success the action
redirects to a URL **without** `?panel=`; the panel is gone. Nothing else to do.

**How a panel shows an error.** The action redirects back **with** the panel:

```ts
import { withPanel } from "@/shared/ui";
redirect(withPanel(`/admin/courses/${id}`, "add-subject", { error: "title-required" }));
```

The page renders the panel (the URL names it) and shows the `error` inside. Or, when
the action already redirects with its own message code and no panel (the
curriculum actions do), map the code to a panel in the page
(`panelForMessage` in `curriculum.ts`) and render the message inside the panel.

**`drop`**: the params that belong to the panel (`extra` keys, search and page
params). They are removed from the URL when it closes. `error` and `notice` are
always removed.

**Do not load a panel's data unless it is open.** Compare `panel` and skip the
query otherwise (see the course page: the pickers load only for `add-item`).

URL helpers (pure, tested): `openPanelHref(path, search, name, extra?)`,
`closePanelHref(path, search, drop?)`, `tabHref(path, search, tab, param?)`,
`withPanel(path, name, params?)`, `firstParam(raw)`.

## 2. Tabs (v9 `data-act="tab:x"`)

The server renders every pane. Switching is instant, with no request. The URL
follows with `history.replaceState`, so reload, back and share land on the same
tab.

```tsx
<Tabs
  label="Course sections"
  initial={firstParam(query.tab)}          // unknown or missing: the first tab
  tabs={[
    { key: "curriculum", label: "Curriculum", content: <CurriculumBuilder ... /> },
    { key: "students",   label: "Students",   content: <StudentsPane ... /> },
    { key: "settings",   label: "Settings",   content: <SettingsPane ... /> },
  ]}
/>
```

| Prop | |
|---|---|
| `tabs` | `{ key, label, content }[]`. `key` is what appears in `?tab=`. |
| `label` | Accessible name of the tab list. |
| `initial?` | The tab shown first. Pass `searchParams.tab`, or the key a redirect should land on (the course page opens Students after a grant). |
| `param?` | Query key, default `tab`. |

It is a proper `tablist`: arrow keys, Home and End, roving focus.
**Load the data for all panes on the page** (they are all rendered). If a pane is
expensive, ask before adding it; do not make a tab a link that reloads.

Never use `SectionTabs` (links that reload the page) for a screen v9 shows with
instant tabs.

## 3. SortableList (v9 drag handle)

```tsx
<SortableList
  label={`Modules in ${section.title}`}
  action={reorderSectionModulesAction.bind(null, courseId, section.id)}
  items={modules.map((m) => ({
    id: m.moduleId,
    label: m.title,                       // read out by screen readers
    node: (
      <>
        <div className="grow">
          <span className="t">{m.title}</span>
          <span className="s">Module · {m.itemCount} items</span>
        </div>
        <Link className="button button--ghost button--compact" href={...}>Edit</Link>
      </>
    ),
  }))}
/>
```

- `items[].node` is the row's content, after the drag handle. It is rendered by the
  server, so it may hold links, forms and `RowMenu`s. Use v9's row anatomy:
  optional icon, `<div className="grow"><span className="t">…</span><span className="s">…</span></div>`, then actions.
- `action(ids: number[]) => Promise<boolean>`: receives **every** id in the new
  order; resolves `true` if saved. The list reorders at once; on `false` (or a
  throw) it goes back and shows a message.
- Mouse: drag the handle. Keyboard: Tab to the handle, ArrowUp / ArrowDown.
- Wrap it in a `.card` (or `.card.flush`); it renders a `<ul className="sortable">` of `.row`s.
- A list with no items: do not render the SortableList, show your empty text.

### Adding a reorder action (the rule)

One server action per list, in the feature's `actions/` folder, a `"use server"`
file. It takes its context first and the ids last, so it can be `.bind`-ed:

```ts
"use server";
export async function reorderSectionItemsAction(courseId: number, sectionId: number, ids: number[]): Promise<boolean> {
  await requireRole("admin");                              // 1. who
  const order = parseIdList(ids);                          // 2. shape: distinct positive ints
  if (order === null) return false;
  const supabase = await createServerSupabaseClient();     // 3. the RLS client, never service_role
  // 4. the list belongs to the parent in the URL (read through RLS)
  const { data } = await supabase.from("sections").select("id").eq("id", sectionId).eq("course_id", courseId).maybeSingle();
  if (data === null) return false;
  // 5. read the current rows; the ids must be EXACTLY these rows
  const { data: rows, error } = await supabase.from("curriculum_items").select("id, sort_order").eq("section_id", sectionId).limit(2000);
  if (error) return false;
  const changes = planOrder((rows ?? []).map((r) => ({ id: r.id, sortOrder: r.sort_order })), order);
  if (changes === null) return false;
  // 6. write only the rows that moved, scoped to the parent; RLS refusing a row returns no row
  const results = await Promise.all(changes.map((c) =>
    supabase.from("curriculum_items").update({ sort_order: c.sortOrder }).eq("id", c.id).eq("section_id", sectionId).select("id")));
  return results.every((r) => !r.error && (r.data ?? []).length === 1);
}
```

Use `parseIdList` and `planOrder` from `src/features/curriculum/curriculum.ts`
(or move them to shared if a second feature needs them: ask). Do not redirect
from a reorder action. Do not add a migration; `sort_order` already exists.
Bind it where you render the list: `reorderSectionItemsAction.bind(null, courseId, section.id)`.

## 4. Toast (v9 `App.toast`)

A success message at the bottom of the screen for 2.6 seconds, instead of the green
banner. The action still redirects to `?notice=<code>` as before.

```tsx
<Toast messages={courseNotices} />                          // param defaults to "notice"
<Toast messages={curriculumToasts} param="curriculum" />    // another code param
```

`messages` is a map from code to text. Pass **success messages only**; keep errors
as the red banner (`notice--error`, `role="alert"`) or inside the panel. Remove the
screen's old success banner when you add the Toast. The component removes the param
from the URL, so a reload does not show it twice.

## 5. Other bits you will need

- **RowMenu** (`curriculum/components/row-menu.tsx`): the "more" menu at the end of a
  row, for functions v9's row has no button for (remove, detach). Forms inside it,
  buttons with `className="row-menu__item"`. If a feature needs it elsewhere, ask
  for it to be promoted to `shared/ui`.
- **Buttons**: `button button--primary | secondary | ghost | danger`, `button--compact`.
  v9 `.btn` is `button--primary`, `.btn.o` is `secondary`, `.btn.q` is `ghost`, `.btn.dng` is `danger`.
- **Pills**: `pill moss` (good), `pill muted`, `pill clay`.
- A new screen still needs its `loading.tsx`.

## Checklist for a screen using these

1. The route reads `searchParams`, passes `panel` / `tab` down.
2. Panels render unconditionally; their data loads only when their panel is open.
3. Every form in a panel posts a Server Action with a `SubmitButton`.
4. Error returns re-open the panel; success closes it and the page toasts.
5. Drag lists have a bound reorder action that returns a boolean.
6. Keyboard: Escape closes, the handle moves rows with the arrow keys.
