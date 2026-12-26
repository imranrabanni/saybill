import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { CircleHelp, FileText, House, ReceiptText, Settings, Users } from "lucide-react";

import { useAccount } from "@/components/account";
import { Brand } from "@/components/brand-mark";
import { supabase } from "@/integrations/supabase/client";
import { clearDraft } from "@/lib/storage";

const MENU = [
  { to: "/", label: "Home", icon: House },
  { to: "/quotes", label: "Quotes", icon: FileText },
  { to: "/invoices", label: "Invoices", icon: ReceiptText },
  { to: "/clients", label: "Clients", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
  { to: "/help", label: "Help", icon: CircleHelp },
] as const;

const ACCOUNT_BUTTON =
  "flex h-11 cursor-pointer items-center rounded-lg border border-input px-4 text-sm font-semibold hover:bg-accent";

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
    : pathname === "/statement"
      ? "/clients"
      : pathname;

  const logOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearDraft();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  if (pathname === "/" && !userId) return null;

  return (
    <>
      <header className="print-hidden border-b">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between gap-3 px-4">
          <Link to="/" className="flex h-12 items-center">
            <Brand />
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
      </header>
      {userId && (
        <nav aria-label="Menu" className="print-hidden fixed inset-x-0 bottom-0 z-40 border-t bg-card">
          <div className="mx-auto grid max-w-2xl grid-cols-6 gap-0.5 px-1 py-2">
            {MENU.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                aria-current={current === to ? "page" : undefined}
                className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold whitespace-nowrap sm:text-xs ${
                  current === to ? "text-link" : "text-muted-foreground hover:bg-accent"
                }`}
              >
                <Icon className="size-6" aria-hidden />
                {label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}
