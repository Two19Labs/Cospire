import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { ContentSaveForm, ContentSaveGroup, GroupedContentSaveForm } from "@/features/curriculum/components/content-save-form";
import { createAndAttachModuleAction } from "@/features/curriculum/actions/curriculum-builder";
import { curriculumMessages } from "@/features/curriculum/curriculum";
import { moduleMessages, moduleTitleMaxLength } from "@/features/modules/modules";
import Link from "next/link";

import { Hidden } from "@/features/curriculum/components/curriculum-builder";
import { SubmitButton } from "@/shared/ui";
import { openPanelHref } from "@/shared/ui/panel-href";

import styles from "@/features/curriculum/components/course-page.module.css";

import { attachModuleAction } from "../actions/attachment-actions";
import { subjectsHolding, type AttachedModule } from "../attachments";
import type { ModuleListPage } from "../queries/list-modules";

const createMessages = { ...curriculumMessages, ...moduleMessages };

// The body of the course page's "Attach a module" panel: a searchable,
// paginated list of the library, one Attach button per module (v9). The subject
// comes from the button that opened the panel (`?section=`); without one, a
// subject choice is shown. Search is a GET so it works without JavaScript.
export function ModulePicker({
  attached,
  courseId,
  pages,
  picker,
  search,
  section,
  subjects,
}: {
  // What this course already holds, by subject.
  attached: Map<number, AttachedModule[]>;
  courseId: number;
  // The other pickers' current pages, so paging modules leaves them where they are.
  pages: Record<string, number>;
  picker: ModuleListPage;
  search: string;
  // The subject the panel was opened for, when it is one of this course's.
  section: number | null;
  subjects: { id: number; title: string }[];
}) {
  const path = `/admin/courses/${courseId}`;
  const own = new URLSearchParams(Object.entries(pages).map(([key, value]) => [key, String(value)]));
  if (section !== null) own.set("section", String(section));
  const href = (page: number, term = search) => {
    const params = new URLSearchParams(own);
    if (term) params.set("mq", term);
    if (page > 1) params.set("mpage", String(page));
    return openPanelHref(path, params, "attach-module");
  };
  const target = subjects.find((subject) => subject.id === section);

  return (
    <div className="stack-form">
      <p className="muted">
        {target ? `Added to the end of ${target.title}.` : "Choose a subject. Added to the end of it."}
      </p>

      <form action={path} className="row-form" method="get">
        <input name="panel" type="hidden" value="attach-module" />
        {Object.entries(pages).map(([key, value]) => (
          <input key={key} name={key} type="hidden" value={value} />
        ))}
        {section === null ? null : <input name="section" type="hidden" value={section} />}
        <label className="visually-hidden" htmlFor="module-picker-search">
          Search modules
        </label>
        <input className="input" defaultValue={search} id="module-picker-search" name="mq" placeholder="Search modules" type="search" />
        <SubmitButton pendingLabel="Searching…" variant="secondary">
          Search
        </SubmitButton>
        {search ? (
          <Link className="button button--ghost" href={href(1, "")} scroll={false}>
            Clear
          </Link>
        ) : null}
      </form>

      {section === null ? (
        <p className="muted">Open this panel from a subject&apos;s &ldquo;Attach module&rdquo; button.</p>
      ) : null}

      {picker.rows.length === 0 ? (
        subjects.length === 0 ? (
          <p className="panel-empty">
            {search ? "No module by that title." : "The library is empty."}{" "}
            <Link href="/admin/modules?panel=new-module">Build one in Modules</Link>.
          </p>
        ) : (
          <div className="stack-form">
            <p className="panel-empty">
              {search ? "No module by that title." : "The library is empty."} Create one here and attach it.
            </p>
            <ContentSaveForm action={createAndAttachModuleAction} messages={createMessages} className="stack-form">
              <Hidden fields={{ courseId }} />
              {target ? (
                <input name="sectionId" type="hidden" value={target.id} />
              ) : (
                <label className="field">
                  <span className="field__label">Subject</span>
                  <select className="input" name="sectionId" required>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                <span className="field__label">New module name</span>
                <input
                  className="input"
                  defaultValue={search}
                  maxLength={moduleTitleMaxLength}
                  name="title"
                  placeholder="Time and Work"
                  required
                  type="text"
                />
              </label>
              <SubmitButton pendingLabel="Creating…">Create and attach</SubmitButton>
            </ContentSaveForm>
          </div>
        )
      ) : (
        <ContentSaveGroup action={attachModuleAction} messages={curriculumMessages}>
          <ScrollPanel height={picker.rows.length > 15 ? "max(12rem, calc(100dvh - 330px))" : "auto"} label="Available modules">
            <div className="card flush">
              {picker.rows.map((row) => {
                const holding = subjectsHolding(attached, subjects, row.id);
                const here = holding.some((subject) => subject.id === target?.id);
                const attach = (label: string) => (
                  <SubmitButton compact pendingLabel="Attaching…" variant="secondary">
                    {label}
                  </SubmitButton>
                );
                return (
                  <GroupedContentSaveForm className="row" key={row.id}>
                    <Hidden fields={{ courseId, moduleId: row.id }} />
                    {target ? (
                      <input name="sectionId" type="hidden" value={target.id} />
                    ) : (
                      <select aria-label={`Subject for ${row.title}`} className="input input--compact" name="sectionId" required>
                        {subjects.map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.title}
                          </option>
                        ))}
                      </select>
                    )}
                    <span className="t grow">{row.title}</span>
                    {here ? (
                      <span className="pill muted">Already in this subject</span>
                    ) : holding.length === 0 ? (
                      attach("Attach")
                    ) : (
                      <details className={styles.again}>
                        <summary className="button button--secondary button--compact">
                          Attach<span className="visually-hidden"> {row.title}</span>
                        </summary>
                        <p className="callout">
                          Already in this course, under {holding.map((subject) => subject.title).join(", ")}. Attach it here as well?
                        </p>
                        {attach("Attach here as well")}
                      </details>
                    )}
                  </GroupedContentSaveForm>
                );
              })}
            </div>
          </ScrollPanel>
        </ContentSaveGroup>
      )}

      {picker.pageCount > 1 ? (
        <p className="muted">
          Page {picker.page} of {picker.pageCount}
          {picker.page > 1 ? (
            <>
              {" · "}
              <Link href={href(picker.page - 1)} scroll={false}>
                Previous
              </Link>
            </>
          ) : null}
          {picker.page < picker.pageCount ? (
            <>
              {" · "}
              <Link href={href(picker.page + 1)} scroll={false}>
                Next
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
