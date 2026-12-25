import { createFileRoute, Link } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";

import { useRecordsVersion } from "@/components/account";
import { DocSummary } from "@/components/doc-summary";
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
  const version = useRecordsVersion();
  useLayoutEffect(() => setDocuments(listDocuments()), [version]);
  const quotes = documents?.filter((doc) => doc.kind === "quote");

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <h1 className="font-display text-2xl font-bold text-foreground">Quotes</h1>
      {quotes?.length === 0 && (
        <div className="space-y-3 rounded-xl border border-dashed bg-card p-4">
          <p>No quotes yet. Describe a job on Home, then save it as a quote.</p>
          <Button asChild className="h-12 w-full text-base">
            <Link to="/">Describe a job</Link>
          </Button>
        </div>
      )}
      <ul className="divide-y overflow-hidden rounded-lg border bg-card empty:hidden">
        {quotes?.map((doc) => {
          const invoice = documents?.find((other) => other.quoteId === doc.id);
          return (
            <li key={doc.id} className="p-4">
              <Link to="/documents/$id" params={{ id: doc.id }} className="block">
                <DocSummary
                  client={doc.clientName}
                  number={doc.number}
                  detail={`Dated ${formatDate(doc.issueDate)}`}
                  total={computeTotals(doc.items, doc.vatEnabled, doc.advance).total}
                  status={invoice ? "Approved" : doc.cancelled ? "Cancelled" : "Open"}
                />
              </Link>
              {invoice && (
                <Link
                  to="/documents/$id"
                  params={{ id: invoice.id }}
                  className="mt-1 flex min-h-11 items-center font-semibold text-link underline underline-offset-4"
                >
                  View {documentName(invoice)} {invoice.number}
                  {invoice.status === "draft" && " (draft)"}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
