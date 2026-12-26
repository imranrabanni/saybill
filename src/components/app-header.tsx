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

  // A computer shows the signed-in menu down the left. The password screen stays centred instead.
  const sideMenu = Boolean(userId) && pathname !== "/reset-password";

  return (
    <>
      <header className={`print-hidden border-b ${sideMenu ? "desk:hidden" : ""}`}>
        <div
          className={`mx-auto flex h-16 max-w-2xl items-center justify-between gap-3 px-4 ${
            pathname === "/help" ? "desk:max-w-6xl desk:px-8" : ""
          }`}
        >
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
        <nav
          aria-label="Menu"
          data-side-menu={sideMenu || undefined}
          className={`print-hidden fixed inset-x-0 bottom-0 z-40 border-t bg-card ${
            sideMenu
              ? "desk:top-0 desk:right-auto desk:flex desk:w-60 desk:flex-col desk:overflow-y-auto desk:border-t-0 desk:border-r desk:p-3"
              : "desk:hidden"
          }`}
        >
          <Link to="/" className="hidden h-14 shrink-0 items-center px-3 desk:flex">
            <Brand />
          </Link>
          <div className="mx-auto grid max-w-2xl grid-cols-6 gap-0.5 px-1 py-2 desk:mx-0 desk:mt-2 desk:flex desk:flex-col desk:gap-1 desk:p-0">
            {MENU.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                aria-current={current === to ? "page" : undefined}
                className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold whitespace-nowrap sm:text-xs desk:min-h-12 desk:flex-row desk:justify-start desk:gap-3 desk:px-3 desk:text-base ${
                  current === to
                    ? "text-link desk:bg-accent"
                    : "text-muted-foreground hover:bg-accent"
                }`}
              >
                <Icon className="size-6 desk:size-5" aria-hidden />
                {label}
              </Link>
            ))}
          </div>
          <button
            type="button"
            className="mt-auto hidden h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-input text-sm font-semibold hover:bg-accent desk:flex"
            onClick={() => void logOut()}
          >
            Log out
          </button>
        </nav>
      )}
    </>
  );
}
