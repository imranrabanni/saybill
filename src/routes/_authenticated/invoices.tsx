import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AskInvoices } from "@/components/ask-invoices";
import { SendReminder } from "@/components/send-reminder";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatDate, todayIso } from "@/lib/dates";
import { amountDue, invoiceStatus, type SavedDoc } from "@/lib/document";
import { computeTotals, formatAmount } from "@/lib/money";
import { committed, listDocuments, saveFailedMessage, setPaid } from "@/lib/storage";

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
  component: InvoicesPage,
});

const loadInvoices = () => listDocuments().filter((doc) => doc.kind === "invoice");

function InvoicesPage() {
  // Saved records are only readable after the page has loaded.
  const [invoices, setInvoices] = useState<SavedDoc[] | null>(null);
  useEffect(() => setInvoices(loadInvoices()), []);
  const today = todayIso();

  const mark = async (id: string, paid: boolean) => {
    try {
      setPaid(id, paid);
      setInvoices(loadInvoices());
      await committed();
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
      setInvoices(loadInvoices());
    }
  };

  // Issued invoices only, less their credit notes. Unpaid includes what is overdue.
  const owed = (statuses: string[]) =>
    (invoices ?? [])
      .filter((doc) => statuses.includes(invoiceStatus(doc, today)))
      .reduce((sum, doc) => sum + amountDue(doc), 0);

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <h1 className="font-display text-2xl font-bold text-navy dark:text-foreground">Invoices</h1>
        {invoices && (
          <dl className="grid grid-cols-2 gap-3 tabular-nums" data-testid="owed">
            {(
              [
                ["Unpaid (includes overdue)", owed(["Unpaid", "Overdue"])],
                ["Overdue", owed(["Overdue"])],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg border p-3">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="font-display text-lg font-bold wrap-anywhere text-navy dark:text-foreground">
                  AED {formatAmount(value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        {invoices && (
          <AskInvoices client={invoices.find((doc) => doc.status === "issued")?.clientName} />
        )}
        {invoices?.length === 0 && (
          <div className="space-y-3 rounded-lg border border-dashed p-4">
            <p>No invoices yet. Save a job as an invoice on Home, or approve a quote.</p>
            <Button asChild className="h-12 w-full text-base">
              <Link to="/">Describe a job</Link>
            </Button>
          </div>
        )}
        <ul className="space-y-3">
          {invoices?.map((doc) => {
            const status = invoiceStatus(doc, today);
            const total = computeTotals(doc.items, doc.vatEnabled, doc.advance).total;
            return (
              <li key={doc.id} className="space-y-3 rounded-lg border p-4">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      to="/documents/$id"
                      params={{ id: doc.id }}
                      className="flex min-h-11 items-center font-semibold text-brand-blue underline underline-offset-4"
                    >
                      {doc.number}
                    </Link>
                    <StatusBadge status={status} />
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-semibold">{doc.clientName}</span>
                    <span className="shrink-0 font-bold tabular-nums text-navy dark:text-foreground">
                      AED {formatAmount(total)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {doc.dueDate ? `Due ${formatDate(doc.dueDate)}` : "No due date"}
                  </p>
                  {(doc.credited ?? 0) > 0 && (
                    <p className="text-sm font-medium">
                      Credited AED {formatAmount(doc.credited ?? 0)}
                      {(status === "Unpaid" || status === "Overdue") &&
                        `, AED ${formatAmount(amountDue(doc))} left to pay`}
                    </p>
                  )}
                </div>
                {status === "Draft" ? (
                  <Button asChild variant="outline" className="h-12 w-full text-base">
                    <Link to="/documents/$id" params={{ id: doc.id }}>
                      Review and issue
                    </Link>
                  </Button>
                ) : status === "Credited" ? null : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {status === "Paid" ? (
                      <Button
                        variant="outline"
                        className="h-12 text-base"
                        onClick={() => void mark(doc.id, false)}
                      >
                        <Undo2 aria-hidden /> Mark as unpaid
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="secondary"
                          className="h-12 text-base"
                          onClick={() => void mark(doc.id, true)}
                        >
                          <Check aria-hidden /> Mark as paid
                        </Button>
                        <SendReminder doc={doc} />
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
    </main>
  );
}
