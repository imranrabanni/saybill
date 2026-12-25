// Who is signed in, and whose records the pages should read.
import { useRouter, useRouterState } from "@tanstack/react-router";
import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { openAccount } from "@/lib/account-data";
// Imported here so the reset link's details are read before the sign-in library starts.
import "@/lib/recovery";
import { accountId, setAccount } from "@/lib/storage";

interface AccountState {
  /** undefined while the saved sign-in is being read, null when signed out */
  userId: string | null | undefined;
}

const AccountContext = createContext<AccountState | null>(null);

export function useAccount() {
  const state = useContext(AccountContext);
  if (!state) throw new Error("AccountProvider is missing");
  return state;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const router = useRouter();

  useEffect(() => {
    let previous: string | null | undefined;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      // Drop the previous account's records as soon as the sign-in changes.
      if (accountId() !== id) setAccount(null);
      // Signing out (here or in another tab) sends protected pages to the login screen.
      // Deferred: the sign-in library must not be called from inside its own listener.
      if (previous !== undefined && previous !== id) setTimeout(() => void router.invalidate(), 0);
      previous = id;
      setUserId(id);
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  return <AccountContext.Provider value={{ userId }}>{children}</AccountContext.Provider>;
}

const Loading = () => (
  <p className="mx-auto max-w-2xl px-4 py-6 text-muted-foreground">Loading…</p>
);

/** Shows the page once it is clear whose records it should read. */
export function AccountGate({ children }: { children: ReactNode }) {
  const { userId } = useAccount();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // Records are read again on each page, so changes made on another device show up.
  const wanted = userId ? `${userId} ${pathname}` : "";
  const [loaded, setLoaded] = useState({ key: "", failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) {
      setLoaded({ key: "", failed: false });
      return;
    }
    let stale = false;
    openAccount(userId).then(
      (account) => {
        if (stale) return;
        setAccount(account);
        setLoaded({ key: wanted, failed: false });
      },
      (error: unknown) => {
        console.error(error);
        if (!stale) setLoaded({ key: wanted, failed: true });
      },
    );
    return () => {
      stale = true;
    };
  }, [userId, wanted, attempt]);

  // Signed out: the router is on its way to the login screen.
  if (!userId || loaded.key !== wanted) return <Loading />;
  if (loaded.failed) {
    return (
      <div role="alert" className="mx-auto max-w-2xl space-y-3 px-4 py-6">
        <p>Sorry, your records couldn't be loaded. Check your connection.</p>
        <Button
          className="h-12"
          onClick={() => {
            setLoaded({ key: "", failed: false });
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }
  return <Fragment key={userId}>{children}</Fragment>;
}
