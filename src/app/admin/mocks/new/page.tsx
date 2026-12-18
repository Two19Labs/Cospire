import { redirect } from "next/navigation";

export default function Page() {
  redirect("/admin/mocks?panel=new-mock");
}
