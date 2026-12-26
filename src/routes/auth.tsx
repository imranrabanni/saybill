import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { useAccount } from "@/components/account";
import { SignInCard } from "@/components/sign-in-card";

// Same wording and tap size on every screen that offers a way back.
const BACK_LINK =
  "inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-muted-foreground transition-colors hover:text-link";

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
    <main className="mx-auto max-w-md space-y-3 px-4 py-4 desk:max-w-lg desk:space-y-4 desk:py-12">
      <Link to="/" className={BACK_LINK}>
        <ArrowLeft className="size-4" aria-hidden />
        Back to home
      </Link>
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-bold leading-tight text-foreground">
          SayBill: Say it. Bill it.
        </h1>
        <p className="text-sm text-muted-foreground">
          Speak the job in your own language and get a VAT invoice in English.
        </p>
      </header>
      <SignInCard />
    </main>
  );
}
