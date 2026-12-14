import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Add a user" };

// The old full-page address still works; it now opens v9's Add a user drawer on
// the list, which is where the action returns.
export default function NewUserPage() {
  redirect("/admin/users?panel=add-user");
}
