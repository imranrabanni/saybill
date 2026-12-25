import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";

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
  const navigate = useNavigate();
  if (userId) return <Navigate to="/" replace />;
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <SignInCard onGuest={() => void navigate({ to: "/" })} />
    </main>
  );
}
