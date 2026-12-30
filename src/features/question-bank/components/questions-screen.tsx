import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { ListSearch } from "@/features/admin/components/list-search";
import { sectionName as displayName } from "@/features/test-engine/paper";
import {
  PanelLink,
  SubmitButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/shared/ui";

import {
  buildNewQuestionHref,
  buildQuestionHref,
  buildQuestionsHref,
  questionNotices,
  questionsPageSize,
  type QuestionBankBase,
  type QuestionFilters,
  type QuestionNotice,
} from "../list-params";
import { formatQuestionId, formatQuestionIdList } from "../question-id";
import { difficulties, questionTypeLabels, questionTypes, type QuestionType } from "../question-input";
import { questionIdCopyLimit, type QuestionListPage } from "../queries/list-questions";
import type { QuestionSection } from "../queries/list-sections";
import { CopyIds } from "./copy-ids";

// The admin page heading, shared with the loading skeleton.
export const questionBankHeading = "Question Bank";

// Green for easy, blue for medium, red for hard, as v9 tags them.
const difficultyTone: Record<string, string> = {
  easy: "moss",
  hard: "clay",
  medium: "sky",
};

// v9's column shows the kind without our longer parenthetical.
const listTypeLabels: Record<QuestionType, string> = {
  di_stimulus: "DI set",
  essay: "Essay",
  mcq: "Single correct",
  mcq_multi: "Multiple correct",
  numerical: "Typed answer",
};

function preview(body: string): string {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > 110 ? `${flat.slice(0, 107)}…` : flat;
}

export function QuestionsScreen({
  base,
  children,
  filters,
  notice,
  profile,
  questionIds,
  questions,
  sections,
  topics,
}: {
  base: QuestionBankBase;
  // The import popup, for an admin.
  children?: ReactNode;
  filters: QuestionFilters;
  notice: QuestionNotice | null;
  profile: Profile;
  // Every ID behind the current filter, bounded, for the copy box.
  questionIds: { ids: number[]; truncated: boolean };
  questions: QuestionListPage;
  sections: QuestionSection[];
  topics: string[];
}) {
  const { page, pageCount, rows, total } = questions;
  const firstOnPage = total === 0 ? 0 : (page - 1) * questionsPageSize + 1;
  const lastOnPage = (page - 1) * questionsPageSize + rows.length;
  const sectionNames = new Map(sections.map((section) => [section.id, displayName(section.name)]));
  const filtered = Boolean(
    filters.search || filters.sectionId || filters.topic || filters.difficulty || filters.type || filters.archived,
  );
  const activeFilterCount = [filters.topic, filters.difficulty, filters.type, filters.archived ? "archived" : ""].filter(Boolean).length;

  // What the search box and the filter panel must carry through, so changing
  // one does not silently drop the others.
  const carried: Record<string, string> = {};
  if (filters.sectionId) carried.section = String(filters.sectionId);
  if (filters.topic) carried.topic = filters.topic;
  if (filters.difficulty) carried.difficulty = filters.difficulty;
  if (filters.type) carried.type = filters.type;
  if (filters.archived) carried.status = "archived";

  const chips = [
    { current: filters.sectionId === null, href: buildQuestionsHref(base, { ...filters, page: 1, sectionId: null }), label: "All" },
    ...sections.map((section) => ({
      current: filters.sectionId === section.id,
      href: buildQuestionsHref(base, { ...filters, page: 1, sectionId: section.id }),
      label: displayName(section.name),
    })),
  ];

  return (
    <RoleShell
      actions={
        <>
          {profile.role === "admin" ? (
            <PanelLink className="button button--secondary" kind="work" name="import" title="Import a paper">
              <Icon name="upload" />
              Import a paper
            </PanelLink>
          ) : null}
          {sections.length > 0 ? (
            <Link className="button button--primary" href={buildNewQuestionHref(base, "mcq")}>
              <Icon name="plus" />
              New question
            </Link>
          ) : null}
        </>
      }
      description={`${total.toLocaleString("en-IN")} ${total === 1 ? "question" : "questions"}`}
      heading={profile.role === "admin" ? questionBankHeading : undefined}
      profile={profile}
      title="Question bank"
    >
      {sections.length === 0 ? (
        <section className="empty-state">
          <span aria-hidden="true" className="empty-state__mark">
            <Icon name="question" />
          </span>
          <h2>Add sections first</h2>
          <p>
            Every question belongs to a section, such as QA, LR or DI, and the
            analytics group scores by it.{" "}
            {profile.role === "admin"
              ? "Add the sections your mocks use, then come back here."
              : "An admin sets the list of sections; ask one to add them."}
          </p>
          {profile.role === "admin" ? (
            <Link className="button button--primary" href="/admin/questions/sections">
              Manage sections
            </Link>
          ) : null}
        </section>
      ) : null}

      {notice ? <p className="notice notice--success">{questionNotices[notice]}</p> : null}

      <ListSearch
        action={base}
        chips={chips}
        clearHref={base}
        defaultValue={filters.search}
        hidden={carried}
        label="Search text, or an ID like Q00042"
        placeholder="Search text, or an ID like Q00042"
      >
        <details className="question-bank__filters">
          <summary>{activeFilterCount > 0 ? `Filters (${activeFilterCount})` : "Filters"}</summary>
          <form action={base} className="question-bank__filters-panel" method="get">
            {filters.search ? <input name="q" type="hidden" value={filters.search} /> : null}
            {filters.sectionId ? <input name="section" type="hidden" value={filters.sectionId} /> : null}
            <label className="field" htmlFor="filter-topic">
              <span className="field__label">Topic</span>
              <select className="input input--compact" defaultValue={filters.topic} id="filter-topic" name="topic">
                <option value="">All</option>
                {topics.map((topic) => (
                  <option key={topic} value={topic}>
                    {displayName(topic)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" htmlFor="filter-difficulty">
              <span className="field__label">Difficulty</span>
              <select
                className="input input--compact"
                defaultValue={filters.difficulty ?? ""}
                id="filter-difficulty"
                name="difficulty"
              >
                <option value="">All</option>
                {difficulties.map((difficulty) => (
                  <option key={difficulty} value={difficulty}>
                    {difficulty}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" htmlFor="filter-type">
              <span className="field__label">Question type</span>
              <select className="input input--compact" defaultValue={filters.type ?? ""} id="filter-type" name="type">
                <option value="">All</option>
                {questionTypes.map((type) => (
                  <option key={type} value={type}>
                    {questionTypeLabels[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" htmlFor="filter-status">
              <span className="field__label">Show</span>
              <select
                className="input input--compact"
                defaultValue={filters.archived ? "archived" : ""}
                id="filter-status"
                name="status"
              >
                <option value="">In use</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            <div className="toolbar">
              <SubmitButton pendingLabel="Filtering…" variant="secondary">
                Apply
              </SubmitButton>
              {filtered ? (
                <Link className="button button--ghost" href={base}>
                  Clear
                </Link>
              ) : null}
              {profile.role === "admin" ? (
                <Link className="button button--ghost" href="/admin/questions/sections">
                  Sections
                </Link>
              ) : null}
            </div>
          </form>
        </details>
      </ListSearch>

      <section className="panel">
        {rows.length === 0 ? (
          <p className="panel-empty">
            {filtered
              ? "No question matches that filter. Try a different search or clear the filters."
              : "No questions yet. Write the first one, or import a paper."}
          </p>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>{filters.archived ? "Archived question and ID" : "Question and ID"}</TableHeaderCell>
                <TableHeaderCell>Section and topic</TableHeaderCell>
                <TableHeaderCell>Question type</TableHeaderCell>
                <TableHeaderCell>Difficulty</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="table__primary">
                    <Link href={buildQuestionHref(base, row.id)}>{preview(row.body)}</Link>
                    <span className="cell-sub">
                      <code>{formatQuestionId(row.id)}</code>
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="pill">{sectionNames.get(row.sectionId) ?? "—"}</span>{" "}
                    <span className="muted">{displayName(row.topic)}</span>
                  </TableCell>
                  <TableCell>{listTypeLabels[row.type]}</TableCell>
                  <TableCell>
                    <span className={`pill ${difficultyTone[row.difficulty] ?? ""}`}>{row.difficulty}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>

      {total > 0 ? (
        <nav aria-label="Pagination" className="pagination question-bank__foot">
          <div className="pagination__count question-bank__count">
            {`Showing ${firstOnPage}-${lastOnPage} of ${total.toLocaleString("en-IN")} questions`}
            {questionIds.ids.length > 0 ? (
              <>
                {" · "}
                <CopyIds
                  hint={`${questionIds.ids.length} ${
                    questionIds.ids.length === 1 ? "question" : "questions"
                  } match this filter${
                    questionIds.truncated ? `, of which these are the first ${questionIdCopyLimit}` : ""
                  }. A DI set counts once, as its passage, which is the ID that brings the whole set into a mock.`}
                  ids={formatQuestionIdList(questionIds.ids)}
                  label="Question IDs for this list"
                />
                {" "}to paste into a mock document
              </>
            ) : null}
          </div>
          {pageCount > 1 ? (
            <>
              {page > 1 ? (
                <Link href={buildQuestionsHref(base, { ...filters, page: page - 1 })} rel="prev">
                  Previous
                </Link>
              ) : (
                <span>Previous</span>
              )}
              <span>
                Page {page} of {pageCount}
              </span>
              {page < pageCount ? (
                <Link href={buildQuestionsHref(base, { ...filters, page: page + 1 })} rel="next">
                  Next
                </Link>
              ) : (
                <span>Next</span>
              )}
            </>
          ) : null}
        </nav>
      ) : null}
      {children}
    </RoleShell>
  );
}
