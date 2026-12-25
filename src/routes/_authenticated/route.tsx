// Every page under this folder needs a signed-in account.
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { AccountGate } from "@/components/account";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  // The sign-in is kept in the browser, so only the browser can check it.
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    // Offline: the records can't load either, and that screen offers to try again.
    if (data.user || isAuthRetryableFetchError(error)) return;
    // Drop a sign-in the server no longer accepts, or the login page would send them back here.
    await supabase.auth.signOut({ scope: "local" });
    throw redirect({ to: "/auth", replace: true });
  },
  component: () => (
    <AccountGate>
      <Outlet />
    </AccountGate>
  ),
});
