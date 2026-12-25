import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { CircleHelp, FileText, House, ReceiptText, Settings } from "lucide-react";

import { useAccount } from "@/components/account";
import { supabase } from "@/integrations/supabase/client";
import { clearDraft } from "@/lib/storage";

const MENU = [
  { to: "/", label: "Home", icon: House },
  { to: "/quotes", label: "Quotes", icon: FileText },
  { to: "/invoices", label: "Invoices", icon: ReceiptText },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/help", label: "Help", icon: CircleHelp },
] as const;

const ACCOUNT_BUTTON =
  "flex h-11 cursor-pointer items-center rounded-md border border-primary-foreground/40 px-4 text-sm font-semibold hover:bg-primary-foreground/10";

export function AppHeader() {
  const { userId } = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // A saved document belongs to the list it came from.
  const current = pathname.startsWith("/documents/")
    ? pathname.includes("quote")
      ? "/quotes"
      : "/invoices"
    : pathname;

  const logOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearDraft();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  return (
    <header className="print-hidden border-b-4 border-orange bg-navy text-primary-foreground">
      <div className="mx-auto max-w-2xl px-4">
        <div className="flex h-14 items-center justify-between gap-3">
          <Link to="/" className="flex h-12 items-center font-display text-2xl font-bold">
            SayBill<span className="text-orange">.</span>
          </Link>
          {userId && (
            <button type="button" className={ACCOUNT_BUTTON} onClick={() => void logOut()}>
              Log out
            </button>
          )}
          {userId === null && pathname === "/auth" && (
            <Link to="/help" className={ACCOUNT_BUTTON}>
              Help
            </Link>
          )}
          {userId === null && pathname !== "/auth" && (
            <Link to="/auth" className={ACCOUNT_BUTTON}>
              Log in
            </Link>
          )}
        </div>
        {userId && (
          <nav aria-label="Menu" className="grid grid-cols-5 gap-1">
          {MENU.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true }}
              aria-current={current === to ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-t-md text-xs font-semibold ${
                current === to ? "bg-orange text-navy" : "hover:bg-primary-foreground/10"
              }`}
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </Link>
          ))}
          </nav>
        )}
      </div>
    </header>
  );
}
