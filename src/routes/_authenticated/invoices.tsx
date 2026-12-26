import { createFileRoute, Link } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";

import { useRecordsVersion } from "@/components/account";
import { AskInvoices } from "@/components/ask-invoices";
import { DocSummary } from "@/components/doc-summary";
import { DocRow, DocTable } from "@/components/doc-table";
import { InvoiceActions } from "@/components/invoice-actions";
import { OwedTiles } from "@/components/owed-tiles";
import { Button } from "@/components/ui/button";
import { useIsDesktop } from "@/hooks/use-desktop";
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
  const desktop = useIsDesktop();

  // The list and the computer's table show the same words and offer the same actions.
  const dueText = (doc: SavedDoc) =>
    doc.dueDate ? `Due ${formatDate(doc.dueDate)}` : "No due date";
  const moneyNote = (doc: SavedDoc) => {
    const received = doc.received ?? 0;
    return [
      (doc.credited ?? 0) > 0 && `Credited AED ${formatAmount(doc.credited ?? 0)}`,
      received > 0 && `Received AED ${formatAmount(received)}`,
      ((doc.credited ?? 0) > 0 || received > 0) &&
        matchesFilter(invoiceStatus(doc, today), "unpaid") &&
        `AED ${formatAmount(amountDue(doc))} left to pay`,
    ]
      .filter(Boolean)
      .join(", ");
  };
  const actions = (doc: SavedDoc) =>
    invoiceStatus(doc, today) === "Draft" ? (
      <Button asChild variant="outline" className="h-10">
        <Link to="/documents/$id" params={{ id: doc.id }}>
          Review and issue
        </Link>
      </Button>
    ) : (
      <InvoiceActions doc={doc} onChange={refresh} compact />
    );

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 desk:max-w-6xl desk:px-8 desk:py-8">
        <h1 className="font-display text-2xl font-bold">Invoices</h1>
        {invoices && (
          <div className="space-y-4 desk:grid desk:grid-cols-2 desk:items-start desk:gap-6 desk:space-y-0">
            <OwedTiles invoices={invoices} today={today} />
            <AskInvoices client={invoices.find((doc) => doc.status === "issued")?.clientName} />
          </div>
        )}
        {invoices?.length === 0 && (
          <div className="space-y-3 rounded-xl border border-dashed bg-card p-4">
            <p>No invoices yet. Save a job as an invoice on Home, or approve a quote.</p>
            <Button asChild className="h-12 w-full text-base desk:w-auto desk:px-8">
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
        {desktop && shown && shown.length > 0 && (
          <DocTable label="Invoices" dateHeading="Due date">
            {shown.map((doc) => (
              <DocRow
                key={doc.id}
                id={doc.id}
                client={doc.clientName}
                number={doc.number}
                date={doc.dueDate ? formatDate(doc.dueDate) : "No due date"}
                total={totalsOf(doc).total}
                status={invoiceStatus(doc, today)}
                note={moneyNote(doc)}
                actions={actions(doc)}
              />
            ))}
          </DocTable>
        )}
        {!desktop && (
          <ul className="divide-y overflow-hidden rounded-lg border bg-card empty:hidden">
            {shown?.map((doc) => {
              const note = moneyNote(doc);
              return (
                <li key={doc.id} className="px-4 py-3">
                  <Link to="/documents/$id" params={{ id: doc.id }} className="block">
                    <DocSummary
                      client={doc.clientName}
                      number={doc.number}
                      detail={dueText(doc)}
                      total={totalsOf(doc).total}
                      status={invoiceStatus(doc, today)}
                    />
                  </Link>
                  {note && <p className="mt-1 text-sm font-medium">{note}</p>}
                  <div className="mt-2 flex flex-wrap gap-2 empty:hidden">{actions(doc)}</div>
                </li>
              );
            })}
          </ul>
        )}
    </main>
  );
}
