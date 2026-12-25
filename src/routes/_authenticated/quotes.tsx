import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import type { SavedDoc } from "@/lib/document";
import { computeTotals, formatAmount } from "@/lib/money";
import { documentName } from "@/lib/share";
import { listDocuments } from "@/lib/storage";

const TITLE = "Quotes — SayBill";
const DESCRIPTION = "See which quotes are open or approved.";

export const Route = createFileRoute("/_authenticated/quotes")({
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
  component: QuotesPage,
});

function QuotesPage() {
  // Saved records are only readable after the page has loaded.
  const [documents, setDocuments] = useState<SavedDoc[] | null>(null);
  useEffect(() => setDocuments(listDocuments()), []);
  const quotes = documents?.filter((doc) => doc.kind === "quote");

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <h1 className="font-display text-2xl font-bold text-navy dark:text-foreground">Quotes</h1>
      {quotes?.length === 0 && (
        <div className="space-y-3 rounded-lg border border-dashed p-4">
          <p>No quotes yet. Describe a job on Home, then save it as a quote.</p>
          <Button asChild className="h-12 w-full text-base">
            <Link to="/">Describe a job</Link>
          </Button>
        </div>
      )}
      <ul className="space-y-3">
        {quotes?.map((doc) => {
          const invoice = documents?.find((other) => other.quoteId === doc.id);
          return (
            <li key={doc.id} className="rounded-lg border p-4">
              <div className="flex items-center justify-between gap-3">
                <Link
                  to="/documents/$id"
                  params={{ id: doc.id }}
                  className="flex min-h-11 items-center font-semibold text-brand-blue underline underline-offset-4"
                >
                  {doc.number}
                </Link>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${
                    invoice ? "bg-muted text-muted-foreground" : "border text-foreground"
                  }`}
                >
                  {invoice ? "Approved" : "Open"}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-semibold">{doc.clientName}</span>
                <span className="shrink-0 font-bold tabular-nums text-navy dark:text-foreground">
                  AED {formatAmount(computeTotals(doc.items, doc.vatEnabled, doc.advance).total)}
                </span>
              </div>
              <p className="text-sm text-muted-foreground">Dated {formatDate(doc.issueDate)}</p>
              {invoice && (
                <Link
                  to="/documents/$id"
                  params={{ id: invoice.id }}
                  className="flex min-h-11 items-center font-semibold text-brand-blue underline underline-offset-4"
                >
                  View {documentName(invoice)} {invoice.number}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
