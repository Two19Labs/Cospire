import type { Metadata } from "next";

import { requireRole } from "@/features/auth/guards";
import { redirect } from "next/navigation";

import { TemplateImportScreen } from "@/features/ars-report/components/template-import-screen";
import { buildTemplateImportPrompt } from "@/features/ars-report/template-import-prompt";
import { createServerSupabaseClient } from "@/shared/db/supabase/server";
import { firstParam } from "@/shared/ui";
import { TemplatesScreen } from "@/features/ars-report/components/templates-screen";
import { parsePage, parseTemplateError, parseTemplateNotice } from "@/features/ars-report/list-params";
import { listTemplates } from "@/features/ars-report/queries/list-templates";

export const metadata: Metadata = { title: "Report templates" };

export default async function ReportTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const params = await searchParams;
  if (params.view === "add") redirect("/admin/report-templates?panel=new-template");
  const panel = firstParam(params.panel);
  const templates = await listTemplates({ page: parsePage(params.page) });

  let importer = null;
  if (panel === "import-template") {
    const supabase = await createServerSupabaseClient();
    const { data: courses, error } = await supabase.from("courses").select("id, title").order("title").limit(200);
    if (error) throw new Error("Unable to load programmes for template import.");
    importer = <TemplateImportScreen courses={courses ?? []} prompt={buildTemplateImportPrompt()} />;
  }

  return (
    <TemplatesScreen
      error={parseTemplateError(params.templateError)}
      notice={parseTemplateNotice(params.templateNotice)}
      profile={profile}
      templates={templates}
      importer={importer}
      panel={panel}
    />
  );
}
