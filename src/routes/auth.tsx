import { createFileRoute, Navigate } from "@tanstack/react-router";

import { useAccount } from "@/components/account";
import { SignInCard } from "@/components/sign-in-card";

const TITLE = "Log in or register — SayBill";
const DESCRIPTION = "Log in to keep your quotes and invoices in your own account.";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { userId } = useAccount();
  if (userId) return <Navigate to="/" replace />;
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-4">
      <section aria-label="What SayBill does" className="rounded-lg border border-orange bg-orange/5 p-3">
        <p className="text-sm">
          Say or type a job in English, Arabic, Urdu or Hindi and get a quote or invoice with UAE
          VAT. Turn an approved quote into a tax invoice, and track what is unpaid.
        </p>
      </section>
      <SignInCard />
    </main>
  );
}
