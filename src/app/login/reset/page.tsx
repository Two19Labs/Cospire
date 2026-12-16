import type { Metadata } from "next";

import { RequestLinkForm } from "@/features/auth/components/account-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ResetPasswordPage() {
  return (
    <main className="auth-layout auth-layout--reset">
      <RequestLinkForm />
    </main>
  );
}
