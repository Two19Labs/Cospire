import type { Metadata } from "next";

import { RoleShell } from "@/features/auth/components/role-shell";
import { requireRole } from "@/features/auth/guards";
import { PanelLink } from "@/shared/ui";
import { MockDocumentImport, MockImportScreen } from "@/features/question-bank/components/mock-import-screen";

export const metadata: Metadata = { title: "Build a mock from a document" };

export default async function ImportMockPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireRole("admin");
  const { panel, form } = await searchParams;
  return (
    <RoleShell
      back={{ href: "/admin/mocks", label: "Mock tests" }}
      description="Write the mock as a plain document that quotes question IDs, paste it in, check what it resolves to, then build it."
      profile={profile}
      title="Build a mock from a document"
    >
      {form === "1" ? <MockImportScreen /> : (
        <>
          <PanelLink className="button button--primary" kind="work" name="document" title="Build a mock from a document">
            Paste a mock document
          </PanelLink>
          <MockDocumentImport current={panel} />
          <noscript><a href="?form=1">Open the document import form</a></noscript>
        </>
      )}
    </RoleShell>
  );
}
