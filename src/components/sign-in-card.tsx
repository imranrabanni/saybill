import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

type Mode = "login" | "register" | "forgot";

// The same words whether or not the email has an account.
const RESET_SENT =
  "If there's an account for that email, we've sent a link to set a new password. Check your inbox and spam folder.";

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return "That email or password isn't right.";
  if (/not confirmed/i.test(message)) {
    return "Confirm your email first: tap the link we sent you.";
  }
  if (/rate limit|too many|after \d+ seconds/i.test(message)) {
    return "Too many tries. Please wait a minute and try again.";
  }
  if (/password/i.test(message)) return message;
  return "Sorry, that didn't work. Check your details and connection, then try again.";
}

/** Register, Log in, or ask for a password reset link. */
export function SignInCard() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await action();
    } catch (problem) {
      console.error(problem);
      setError(friendly(problem instanceof Error ? problem.message : ""));
    } finally {
      setBusy(false);
    }
  };

  const show = (next: Mode) => {
    setMode(next);
    setError("");
    setNotice("");
  };

  const sendReset = () =>
    void run(async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      // Only "couldn't reach the server" is reported: any other answer could reveal whether
      // the account exists.
      if (isAuthRetryableFetchError(error) && !error.status) throw error;
      if (error) console.error(error);
      setNotice(RESET_SENT);
    });

  const google = () =>
    void run(async () => {
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
      });
      if (result.error) setError("Google sign-in didn't work. Please try again.");
    });

  const submit = () =>
    void run(async () => {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw error;
      if (!data.session) {
        setNotice("Check your email and tap the link to confirm your account. Then log in.");
      }
    });

  const emailField = (
    <div className="space-y-1.5">
      <label htmlFor="auth-email" className="block text-sm font-semibold">
        Email
      </label>
      <Input
        id="auth-email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        className="h-12 text-base md:text-base"
      />
    </div>
  );

  const form = (label: string) => (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {emailField}
      <div className="space-y-1.5">
        <label htmlFor="auth-password" className="block text-sm font-semibold">
          Password
        </label>
        <Input
          id="auth-password"
          type="password"
          required
          minLength={mode === "register" ? 6 : undefined}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="h-12 text-base md:text-base"
        />
        {mode === "register" && (
          <p className="text-sm text-muted-foreground">At least 6 characters.</p>
        )}
        {mode === "login" && (
          <button
            type="button"
            className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-link underline underline-offset-4"
            onClick={() => show("forgot")}
          >
            Forgot password?
          </button>
        )}
      </div>
      <Button type="submit" className="h-14 w-full text-base" disabled={busy}>
        {label}
      </Button>
    </form>
  );

  const messages = (
    <>
      {error && (
        <p role="alert" className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
          {notice}
        </p>
      )}
    </>
  );

  if (mode === "forgot") {
    return (
      <div className="space-y-5 rounded-xl border bg-card p-4">
        <h1 className="font-display text-2xl font-bold text-foreground">
          Reset your password
        </h1>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            sendReset();
          }}
        >
          {emailField}
          <Button type="submit" className="h-14 w-full text-base" disabled={busy}>
            Email me a reset link
          </Button>
        </form>
        {messages}
        <Button
          type="button"
          variant="link"
          className="h-11 w-full text-base text-link underline"
          onClick={() => show("login")}
        >
          Back to log in
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <h1 className="font-display text-2xl font-bold text-foreground">
        {mode === "login" ? "Log in" : "Register"}
      </h1>
      <Tabs
        value={mode}
        onValueChange={(value) => show(value as Mode)}
        className="space-y-3"
      >
        <TabsList className="grid h-auto w-full grid-cols-2">
          <TabsTrigger value="login" className="h-11 text-base">
            Log in
          </TabsTrigger>
          <TabsTrigger value="register" className="h-11 text-base">
            Register
          </TabsTrigger>
        </TabsList>

        {/* Google's own button colours, as its branding rules require. */}
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full gap-[10px] border-[#747775] bg-[#FFFFFF] px-3 font-['Google_Sans'] text-[#1F1F1F] hover:bg-[#F2F2F2] hover:text-[#1F1F1F] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#1F1F1F] dark:hover:text-[#E3E3E3]"
          disabled={busy}
          onClick={google}
        >
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            className="!size-[18px]"
          >
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          Continue with Google
        </Button>
        <p className="text-center text-sm text-muted-foreground">or use your email</p>

        <TabsContent value="login">{form("Log in")}</TabsContent>
        <TabsContent value="register">{form("Register")}</TabsContent>
      </Tabs>

      {messages}
    </div>
  );
}
