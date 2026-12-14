import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Add students from a spreadsheet" };

// The old full-page address still works; it now opens v9's Add a class drawer on
// the list. The invite loop itself still runs on `/admin/users`, whose
// `maxDuration` covers the two minutes a class of 100 takes.
export default function BulkStudentsPage() {
  redirect("/admin/users?panel=bulk");
}
