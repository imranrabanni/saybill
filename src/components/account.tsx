// Who is signed in, and whose records the pages should read.
import { useRouter, useRouterState } from "@tanstack/react-router";
import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { openAccount } from "@/lib/account-data";
// Imported here so the reset link's details are read before the sign-in library starts.
import "@/lib/recovery";
import {
  accountId,
  recordsVersion,
  refreshAccount,
  setAccount,
  subscribeRecords,
} from "@/lib/storage";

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

/** Changes when a background refresh brings in different records: read them again. */
export const useRecordsVersion = () =>
  useSyncExternalStore(subscribeRecords, recordsVersion, recordsVersion);

const Loading = () => (
  <p className="mx-auto max-w-2xl px-4 py-6 text-muted-foreground">Loading…</p>
);

/**
 * Shows the page once it is clear whose records it should read. They are loaded once, kept in
 * memory, and read again quietly on each page so changes made on another device show up.
 */
export function AccountGate({ children }: { children: ReactNode }) {
  const { userId } = useAccount();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [failed, setFailed] = useState(false);
  const [, setLoads] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    if (accountId() === userId) {
      // What is on screen stays if this fails.
      refreshAccount().catch((error: unknown) => console.error(error));
      return;
    }
    let stale = false;
    setFailed(false);
    openAccount(userId).then(
      (account) => {
        if (stale) return;
        setAccount(account);
        setLoads((n) => n + 1);
      },
      (error: unknown) => {
        console.error(error);
        if (!stale) setFailed(true);
      },
    );
    return () => {
      stale = true;
    };
  }, [userId, pathname, attempt]);

  // Signed out: the router is on its way to the login screen.
  if (!userId) return <Loading />;
  if (accountId() === userId) return <Fragment key={userId}>{children}</Fragment>;
  if (!failed) return <Loading />;
  return (
    <div role="alert" className="mx-auto max-w-2xl space-y-3 px-4 py-6">
      <p>Sorry, your records couldn't be loaded. Check your connection.</p>
      <Button
        className="h-12"
        onClick={() => {
          setFailed(false);
          setAttempt((n) => n + 1);
        }}
      >
        Try again
      </Button>
    </div>
  );
}
