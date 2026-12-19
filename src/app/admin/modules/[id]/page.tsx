import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { requireRole } from "@/features/auth/guards";
import { parseCourseId } from "@/features/curriculum/list-params";
import { listPickerPage } from "@/features/curriculum/queries/list-picker";
import { ModuleDetailScreen } from "@/features/modules/components/module-detail";
import { parseModuleMessage, parsePageNumber } from "@/features/modules/modules";
import { getModule } from "@/features/modules/queries/get-module";
import { getModuleItemImpact } from "@/features/modules/queries/get-item-impact";
import { PaperImportHost } from "@/features/question-bank/components/paper-import-host";

export const metadata: Metadata = { title: "Module" };

function firstValue(raw: string | string[] | undefined): string | undefined {
  return typeof raw === "string" ? raw : undefined;
}

export default async function AdminModulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const { id } = await params;
  const query = await searchParams;
  const moduleId = parseCourseId(id);
  if (moduleId === null) notFound();

  const panel = firstValue(query.panel);
  const addingItem = panel === "add-item" || (panel === undefined && firstValue(query.m) === "item-failed");
  const selectedItemId = parseCourseId(firstValue(query.item));
  const emptyPicker = { options: [], page: 1, pageCount: 1 };
  const [module, documents, videos] = await Promise.all([
    getModule(moduleId),
    addingItem ? listPickerPage("documents", parsePageNumber(firstValue(query.documentsPage))) : emptyPicker,
    addingItem ? listPickerPage("videos", parsePageNumber(firstValue(query.videosPage))) : emptyPicker,
  ]);
  if (!module) notFound();
  const removeImpact =
    panel === "remove-item" && selectedItemId !== null
      ? await getModuleItemImpact(moduleId, selectedItemId)
      : [];

  return (
    <ModuleDetailScreen
      documents={documents}
      itemId={selectedItemId}
      message={parseModuleMessage(firstValue(query.m))}
      module={module}
      panel={panel}
      profile={profile}
      removeImpact={removeImpact}
      videos={videos}
    >
      <PaperImportHost
        mode="topic"
        moduleId={moduleId}
        orgId={profile.orgId}
        params={{ batch: firstValue(query.batch), panel }}
      />
    </ModuleDetailScreen>
  );
}
