import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useAccount } from "@/components/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { recovery } from "@/lib/recovery";

const TITLE = "Set a new password — SayBill";
const DESCRIPTION = "Set a new password for your SayBill account.";

export const Route = createFileRoute("/reset-password")({
  // The link's details are only visible to the browser.
  ssr: false,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { userId } = useAccount();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setError("");
    if (password !== repeat) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      console.error(error);
      setError(
        /password/i.test(error.message)
          ? error.message
          : "Sorry, that didn't work. Check your connection and try again.",
      );
      return;
    }
    recovery.userId = null;
    toast.success("Password changed. You're logged in.");
    void navigate({ to: "/", replace: true });
  };

  const field = (id: string, label: string, value: string, set: (value: string) => void) => (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <Input
        id={id}
        type="password"
        required
        minLength={6}
        autoComplete="new-password"
        value={value}
        onChange={(event) => set(event.target.value)}
        className="h-12 text-base md:text-base"
      />
    </div>
  );

  // Only the person the reset link was sent to; being signed in is not enough.
  const allowed = !recovery.failed && userId != null && userId === recovery.userId;

  return (
    <main className="mx-auto max-w-md px-4 py-6 desk:max-w-lg desk:py-12">
      <Link
        to="/"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-muted-foreground transition-colors hover:text-link"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to home
      </Link>
      <div className="mt-2 space-y-5 rounded-xl border bg-card p-4 desk:p-6">
      <h1 className="font-display text-2xl font-bold text-foreground">
        Set a new password
      </h1>
      {userId === undefined ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : allowed ? (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          {field("new-password", "New password", password, setPassword)}
          {field("repeat-password", "Type it again", repeat, setRepeat)}
          <p className="text-sm text-muted-foreground">At least 6 characters.</p>
          {error && (
            <p role="alert" className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
              {error}
            </p>
          )}
          <Button type="submit" className="h-14 w-full text-base" disabled={busy}>
            Save new password
          </Button>
        </form>
      ) : (
        <>
          <p>
            This page only works from a password reset email. The link may have expired or already
            been used: tap "Forgot password?" on the login screen to get a new one.
          </p>
          <Button asChild className="h-14 w-full text-base">
            <Link to="/auth">Go to login</Link>
          </Button>
        </>
      )}
      </div>
    </main>
  );
}
