import { createFileRoute, Link } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";

import { useRecordsVersion } from "@/components/account";
import { DocSummary } from "@/components/doc-summary";
import { DocRow, DocTable } from "@/components/doc-table";
import { Button } from "@/components/ui/button";
import { useIsDesktop } from "@/hooks/use-desktop";
import { formatDate } from "@/lib/dates";
import { totalsOf, type SavedDoc } from "@/lib/document";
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
  const desktop = useIsDesktop();

  // The list and the computer's table show the same status and link to the same invoice.
  const invoiceFor = (quote: SavedDoc) => documents?.find((other) => other.quoteId === quote.id);
  const statusOf = (quote: SavedDoc) =>
    invoiceFor(quote) ? "Approved" : quote.cancelled ? "Cancelled" : "Open";
  const invoiceLink = (quote: SavedDoc) => {
    const invoice = invoiceFor(quote);
    return (
      invoice && (
        <Link
          to="/documents/$id"
          params={{ id: invoice.id }}
          className="mt-1 flex min-h-11 items-center font-semibold text-link underline underline-offset-4 desk:mt-0"
        >
          View {documentName(invoice)} {invoice.number}
          {invoice.status === "draft" && " (draft)"}
        </Link>
      )
    );
  };

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 desk:max-w-6xl desk:px-8 desk:py-8">
      <h1 className="font-display text-2xl font-bold text-foreground">Quotes</h1>
      {quotes?.length === 0 && (
        <div className="space-y-3 rounded-xl border border-dashed bg-card p-4">
          <p>No quotes yet. Describe a job on Home, then save it as a quote.</p>
          <Button asChild className="h-12 w-full text-base desk:w-auto desk:px-8">
            <Link to="/">Describe a job</Link>
          </Button>
        </div>
      )}
      {desktop && quotes && quotes.length > 0 && (
        <DocTable label="Quotes" dateHeading="Date">
          {quotes.map((doc) => (
            <DocRow
              key={doc.id}
              id={doc.id}
              client={doc.clientName}
              number={doc.number}
              date={formatDate(doc.issueDate)}
              total={totalsOf(doc).total}
              status={statusOf(doc)}
              actions={invoiceLink(doc)}
            />
          ))}
        </DocTable>
      )}
      {!desktop && (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card empty:hidden">
          {quotes?.map((doc) => (
            <li key={doc.id} className="p-4">
              <Link to="/documents/$id" params={{ id: doc.id }} className="block">
                <DocSummary
                  client={doc.clientName}
                  number={doc.number}
                  detail={`Dated ${formatDate(doc.issueDate)}`}
                  total={totalsOf(doc).total}
                  status={statusOf(doc)}
                />
              </Link>
              {invoiceLink(doc)}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
