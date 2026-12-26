import { createFileRoute, Link } from "@tanstack/react-router";
import { ScrollText } from "lucide-react";
import { useLayoutEffect, useState } from "react";

import { useRecordsVersion } from "@/components/account";
import { AskInvoices } from "@/components/ask-invoices";
import { DocSummary } from "@/components/doc-summary";
import { InvoiceActions } from "@/components/invoice-actions";
import { OwedTiles } from "@/components/owed-tiles";
import { Button } from "@/components/ui/button";
import { formatDate, todayIso } from "@/lib/dates";
import {
  amountDue,
  invoiceStatus,
  matchesFilter,
  totalsOf,
  type InvoiceFilter,
  type SavedDoc,
} from "@/lib/document";
import { formatAmount } from "@/lib/money";
import { listDocuments } from "@/lib/storage";

const TITLE = "Invoices — SayBill";
const DESCRIPTION = "See which invoices are paid, unpaid or overdue.";

export const Route = createFileRoute("/_authenticated/invoices")({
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
  validateSearch: (search: Record<string, unknown>): { show?: InvoiceFilter } => {
    const show = search["show"];
    return show === "unpaid" || show === "overdue" || show === "paid" ? { show } : {};
  },
  component: InvoicesPage,
});

const CHIPS: { label: string; show?: InvoiceFilter }[] = [
  { label: "All" },
  { label: "Unpaid", show: "unpaid" },
  { label: "Overdue", show: "overdue" },
  { label: "Paid", show: "paid" },
];

const loadInvoices = () => listDocuments().filter((doc) => doc.kind === "invoice");

function InvoicesPage() {
  const { show } = Route.useSearch();
  const navigate = Route.useNavigate();
  const version = useRecordsVersion();
  // Saved records are only readable after the page has loaded.
  const [invoices, setInvoices] = useState<SavedDoc[] | null>(null);
  useLayoutEffect(() => setInvoices(loadInvoices()), [version]);
  const refresh = () => setInvoices(loadInvoices());
  const today = todayIso();
  const shown = invoices?.filter((doc) => matchesFilter(invoiceStatus(doc, today), show));

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-bold">Invoices</h1>
          <Button asChild variant="secondary" className="h-11">
            <Link to="/statement">
              <ScrollText aria-hidden /> Statement of account
            </Link>
          </Button>
        </div>
        {invoices && <OwedTiles invoices={invoices} today={today} />}
        {invoices && (
          <AskInvoices client={invoices.find((doc) => doc.status === "issued")?.clientName} />
        )}
        {invoices?.length === 0 && (
          <div className="space-y-3 rounded-xl border border-dashed bg-card p-4">
            <p>No invoices yet. Save a job as an invoice on Home, or approve a quote.</p>
            <Button asChild className="h-12 w-full text-base">
              <Link to="/">Describe a job</Link>
            </Button>
          </div>
        )}
        {invoices && invoices.length > 0 && (
          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {CHIPS.map((chip) => (
              <Button
                key={chip.label}
                variant={chip.show === show ? "default" : "outline"}
                aria-pressed={chip.show === show}
                className={`h-10 rounded-full px-4 ${chip.show === show ? "bg-brand text-brand-foreground hover:bg-brand/90" : ""}`}
                onClick={() =>
                  void navigate({ search: chip.show ? { show: chip.show } : {}, replace: true })
                }
              >
                {chip.label}
              </Button>
            ))}
          </div>
        )}
        {invoices && invoices.length > 0 && shown?.length === 0 && (
          <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
            No {show} invoices.
          </p>
        )}
        <ul className="divide-y overflow-hidden rounded-lg border bg-card empty:hidden">
          {shown?.map((doc) => {
            const status = invoiceStatus(doc, today);
            const total = totalsOf(doc).total;
            const received = doc.received ?? 0;
            return (
              <li key={doc.id} className="px-4 py-3">
                <Link to="/documents/$id" params={{ id: doc.id }} className="block">
                  <DocSummary
                    client={doc.clientName}
                    number={doc.number}
                    detail={doc.dueDate ? `Due ${formatDate(doc.dueDate)}` : "No due date"}
                    total={total}
                    status={status}
                  />
                </Link>
                {((doc.credited ?? 0) > 0 || received > 0) && (
                  <p className="mt-1 text-sm font-medium">
                    {[
                      (doc.credited ?? 0) > 0 && `Credited AED ${formatAmount(doc.credited ?? 0)}`,
                      received > 0 && `Received AED ${formatAmount(received)}`,
                      matchesFilter(status, "unpaid") &&
                        `AED ${formatAmount(amountDue(doc))} left to pay`,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2 empty:hidden">
                  {status === "Draft" ? (
                    <Button asChild variant="outline" className="h-10">
                      <Link to="/documents/$id" params={{ id: doc.id }}>
                        Review and issue
                      </Link>
                    </Button>
                  ) : (
                    <InvoiceActions doc={doc} onChange={refresh} compact />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
    </main>
  );
}
