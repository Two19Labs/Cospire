import { redirect } from "next/navigation";

export default function ImportReportTemplatePage() {
  redirect("/admin/report-templates?panel=import-template");
}
