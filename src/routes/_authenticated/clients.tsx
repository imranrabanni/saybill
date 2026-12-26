import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useLayoutEffect, useMemo, useState } from "react";

import { useRecordsVersion } from "@/components/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAmount } from "@/lib/money";
import { clientSummaries } from "@/lib/statement";
import { listAllCreditNotes, listDocuments } from "@/lib/storage";

const TITLE = "Clients — SayBill";
const DESCRIPTION = "See each client's invoiced, paid and outstanding amounts.";

export const Route = createFileRoute("/_authenticated/clients")({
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
  validateSearch: (search: Record<string, unknown>): { q?: string } => {
    const q = search["q"];
    return typeof q === "string" && q ? { q } : {};
  },
  component: ClientsPage,
});

const load = () => ({ documents: listDocuments(), notes: listAllCreditNotes() });

function ClientsPage() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const version = useRecordsVersion();
  // Saved records are only readable after the page has loaded.
  const [records, setRecords] = useState<ReturnType<typeof load> | null>(null);
  useLayoutEffect(() => setRecords(load()), [version]);

  const clients = useMemo(
    () => (records ? clientSummaries(records.documents, records.notes) : []),
    [records],
  );
  const query = q.trim().toLowerCase();
  const shown = clients.filter((client) => client.name.toLowerCase().includes(query));

  const setQuery = (value: string) =>
    void navigate({ search: value ? { q: value } : {}, replace: true, resetScroll: false });

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 desk:max-w-6xl desk:px-8 desk:py-8">
      <h1 className="font-display text-2xl font-bold">Clients</h1>
      <div className="space-y-1.5 desk:max-w-sm">
        <label htmlFor="client-search" className="block text-sm font-semibold">
          Search clients
        </label>
        <Input
          id="client-search"
          type="search"
          value={q}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by client name"
          className="h-12 text-base md:text-base"
        />
      </div>

      {records && clients.length === 0 && (
        <div className="space-y-3 rounded-xl border border-dashed bg-card p-4">
          <p>No clients yet. Save a quote or invoice to see your clients here.</p>
          <Button asChild className="h-12 w-full text-base desk:w-auto desk:px-8">
            <Link to="/">Describe a job</Link>
          </Button>
        </div>
      )}
      {records && clients.length > 0 && shown.length === 0 && (
        <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
          No clients match your search.
        </p>
      )}
      <ul className="space-y-3 desk:grid desk:grid-cols-2 desk:gap-4 desk:space-y-0 wide:grid-cols-3">
        {shown.map((client) => (
          <li key={client.key}>
            <Link
              to="/statement"
              search={{ client: client.key }}
              className="block h-full rounded-xl border bg-card p-4 transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="min-w-0 truncate font-display text-lg font-bold">{client.name}</h2>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </div>
              <dl className="mt-4 grid gap-3 sm:grid-cols-3 desk:grid-cols-1 desk:gap-2">
                {(
                  [
                    ["Total invoiced", client.invoiced],
                    ["Total paid", client.paid],
                    ["Amount still due", client.due],
                  ] as const
                ).map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-3 sm:block desk:flex"
                  >
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="font-display text-base font-bold sm:mt-1 desk:mt-0">
                      AED {formatAmount(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
