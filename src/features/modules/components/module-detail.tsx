import { ScrollPanel } from "@/shared/ui/scroll-panel";
import { SummaryCard, SummaryCardGrid } from "@/shared/ui/summary-card";
import { ContentSaveForm } from "@/features/curriculum/components/content-save-form";
import Link from "next/link";
import type { ReactNode } from "react";

import { Icon } from "@/features/auth/components/icon";
import { RoleShell } from "@/features/auth/components/role-shell";
import type { Profile } from "@/features/auth/types";
import { Hidden } from "@/features/curriculum/components/curriculum-builder";
import { InlineTitle } from "@/features/curriculum/components/rename";
import type { PickerPage } from "@/features/curriculum/queries/list-picker";
import { Modal, Panel, WorkPopup, PanelLink, SortableList, SubmitButton } from "@/shared/ui";

import { duplicateModuleAction, renameModuleAction } from "../actions/module-actions";
import { reorderModuleItemsAction } from "../actions/reorder";
import {
  describeItemImpact,
  moduleMessages,
  moduleTitleMaxLength,
  plural,
  type ItemImpactCourse,
  type ModuleMessage,
} from "../modules";
import type { ModuleDetail } from "../queries/get-module";
import { EditReadingForm, ModuleAddItem, moduleItemRows, RemoveModuleItemForm } from "./module-items";

interface ModuleDetailProps {
  children?: ReactNode;
  documents: PickerPage;
  itemId: number | null;
  message: ModuleMessage | null;
  module: ModuleDetail;
  panel: string | string[] | undefined;
  profile: Profile;
  removeImpact: ItemImpactCourse[];
  videos: PickerPage;
}

export function ModuleDetailScreen({ children, documents, itemId, message, module, panel, profile, removeImpact, videos }: ModuleDetailProps) {
  const notice = message ? moduleMessages[message] : null;
  const pages = { documentsPage: documents.page, videosPage: videos.page };
  const refused = message === "item-failed" || message === "topic-test-failed";
  const current = panel ?? (refused ? "add-item" : undefined);
  const selectedItem = module.items.find((item) => item.id === itemId);
  const impact = describeItemImpact(removeImpact);
  const impactHasProgress = removeImpact.some((course) => course.students > 0);
  return (
    <RoleShell
      actions={
        <>
          <ContentSaveForm action={duplicateModuleAction} messages={moduleMessages}>
            <Hidden fields={{ moduleId: module.id }} />
            <SubmitButton pendingLabel="Duplicating…" variant="ghost">
              Duplicate
            </SubmitButton>
          </ContentSaveForm>
          <PanelLink className="button button--primary" kind="work" name="add-item" title="Add an item">
            <Icon name="plus" />
            Add item
          </PanelLink>
        </>
      }
      back={{ href: "/admin/modules", label: "Modules", prefetch: true }}
      description={plural(module.items.length, "item")}
      titleNode={
        <InlineTitle
          action={renameModuleAction}
          errors={{ "title-invalid": moduleMessages["title-invalid"].text, "rename-failed": moduleMessages["rename-failed"].text }}
          fields={{ moduleId: module.id }}
          label="Module title"
          maxLength={moduleTitleMaxLength}
          name={module.title}
        />
      }
      profile={profile}
      title={module.title}
    >
      {notice ? (
        <p className={`notice ${notice.error ? "notice--error" : "notice--success"}`} role={notice.error ? "alert" : undefined}>
          {notice.text}
        </p>
      ) : null}

      {module.programmes.length > 1 ? (
        <p className="callout">Used in {plural(module.programmes.length, "course")}: changes here show in all of them.</p>
      ) : null}

      <section className={module.items.length === 0 ? "card" : "card flush"} id="items">
        {module.items.length === 0 ? (
          <p className="panel-empty">No items yet. Add the first one.</p>
        ) : (
          <ScrollPanel height={module.items.length > 15 ? "max(12rem, calc(100dvh - 260px))" : "auto"} label="Module items">
            <SortableList
              action={reorderModuleItemsAction.bind(null, module.id)}
              items={moduleItemRows(module.items, { edit: "edit-reading", remove: "remove-item" })}
              label={`Items in ${module.title}`}
            />
          </ScrollPanel>
        )}
      </section>

      <SummaryCardGrid>
        <SummaryCard
          lines={[
            module.programmes.length === 0 ? "No courses use this module yet." : plural(module.programmes.length, "course"),
            module.programmes.length > 0 ? (
              <ScrollPanel height={module.programmes.length > 15 ? "16rem" : "auto"} label="Courses using this module">
                <ul>
                  {module.programmes.map((programme) => (
                    <li key={programme.id}>
                      <Link href={`/admin/courses/${programme.id}`} prefetch>{programme.title}</Link>
                    </li>
                  ))}
                </ul>
              </ScrollPanel>
            ) : null,
          ]}
          title="Used in"
        />
      </SummaryCardGrid>

      <Modal current={current} drop={["item", "m"]} name="remove-item" title="Remove item">
        <RemoveModuleItemForm impact={impact} impactHasProgress={impactHasProgress} item={selectedItem} moduleId={module.id} />
      </Modal>
      <Panel current={current} drop={["item", "m"]} name="edit-reading" title="Edit reading">
        <EditReadingForm item={selectedItem} moduleId={module.id} />
      </Panel>
      <section className="card admin-settings" id="settings">
        <div>
          <Link className="button button--danger" href={`/admin/delete/module/${module.id}`}>
            <Icon name="trash" />
            Delete module
          </Link>
        </div>
      </section>

      <WorkPopup current={current} drop={["m", "documentsPage", "mocksPage", "videosPage"]} name="add-item" title="Add an item">
        <ModuleAddItem
          documents={documents}
          importPaper={
            <PanelLink className="button button--secondary" kind="work" name="import-topic" title="Import a paper as a topic test">
              Import from a document
            </PanelLink>
          }
          moduleId={module.id}
          pageHref={(name, page) =>
            `/admin/modules/${module.id}?${new URLSearchParams(
              Object.entries({ panel: "add-item", ...pages, [name]: page }).map(([key, value]) => [key, String(value)]),
            ).toString()}`
          }
          refused={refused}
          videos={videos}
        />
      </WorkPopup>
      {children}
    </RoleShell>
  );
}
