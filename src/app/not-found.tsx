import { AuthBrand } from "@/features/auth/components/auth-brand";
import { Button, LostDrawing } from "@/shared/ui";

// The empty state for an address that leads nowhere (v9 "notfound").
export default function NotFound() {
  return (
    <main className="auth-layout">
      <AuthBrand />
      <section className="empty-state state-card">
        <div className="empty-state__art">
          <LostDrawing />
        </div>
        <h1>Page not found</h1>
        <p>This page does not exist or is no longer available.</p>
        <form action="/dashboard">
          <Button type="submit">Return to dashboard</Button>
        </form>
      </section>
    </main>
  );
}
