import { createFileRoute } from "@tanstack/react-router";
import { AccountGate, useAccount } from "@/components/account";
import { Home } from "@/components/home";
import { LandingPage } from "@/components/landing-page";

const TITLE = "SayBill — Say it. Bill it.";
const DESCRIPTION =
  "Speak the job in your own language and get an invoice in English. Check it, then send it.";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@800&display=swap",
      },
    ],
  }),
  component: IndexPage,
});
function IndexPage() {
  const { userId } = useAccount();
  return userId ? (
    <AccountGate>
      <Home />
    </AccountGate>
  ) : (
    <LandingPage />
  );
}
