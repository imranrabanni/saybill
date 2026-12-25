// Who is using the app: a signed-in account, a guest ("Try without login"), or nobody yet.
import { useRouterState } from "@tanstack/react-router";
import { createContext, Fragment, useContext, useEffect, useState, type ReactNode } from "react";

import { SignInCard } from "@/components/sign-in-card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { openAccount } from "@/lib/account-data";
import { accountId, setAccount } from "@/lib/storage";

const GUEST_KEY = "saybill.guest";

interface AccountState {
  /** undefined while the saved sign-in is being read, null when signed out */
  userId: string | null | undefined;
  guest: boolean;
  setGuest: (guest: boolean) => void;
}

const AccountContext = createContext<AccountState | null>(null);

export function useAccount() {
  const state = useContext(AccountContext);
  if (!state) throw new Error("AccountProvider is missing");
  return state;
}

function rememberGuest(guest: boolean) {
  try {
    if (guest) localStorage.setItem(GUEST_KEY, "1");
    else localStorage.removeItem(GUEST_KEY);
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [guest, setGuestState] = useState(false);

  const setGuest = (next: boolean) => {
    rememberGuest(next);
    setGuestState(next);
  };

  useEffect(() => {
    try {
      setGuestState(localStorage.getItem(GUEST_KEY) === "1");
    } catch {
      // Treat as not chosen yet.
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id ?? null;
      // Drop the previous account's records as soon as the sign-in changes.
      if (accountId() !== id) setAccount(null);
      if (id) {
        rememberGuest(false);
        setGuestState(false);
      }
      setUserId(id);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <AccountContext.Provider value={{ userId, guest, setGuest }}>
      {children}
    </AccountContext.Provider>
  );
}

const Loading = () => (
  <p className="mx-auto max-w-2xl px-4 py-6 text-muted-foreground">Loading…</p>
);

/** Shows the page once it is clear whose records it should read. */
export function AccountGate({ children }: { children: ReactNode }) {
  const { userId, guest } = useAccount();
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

  if (userId === undefined) return <Loading />;
  if (userId === null) {
    if (guest) return <Fragment key="guest">{children}</Fragment>;
    return (
      <main className="mx-auto max-w-md px-4 py-6">
        <SignInCard />
      </main>
    );
  }
  if (loaded.key !== wanted) return <Loading />;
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
