import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, FileMinus, FilePlus, Pencil, Send } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { toast } from "sonner";

import { useRecordsVersion } from "@/components/account";
import { ApproveQuote } from "@/components/approve-quote";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CreditNoteForm } from "@/components/credit-note-form";
import { InvoiceActions } from "@/components/invoice-actions";
import { AdditionalInvoice, AmendInvoice } from "@/components/invoice-forms";
import { Payments } from "@/components/payments";
import { PdfDocument } from "@/components/pdf-document";
import { QuoteActions } from "@/components/quote-actions";
import { ISSUE_WARNING, SendByEmail } from "@/components/send-by-email";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { creditNoteName, type CreditNote } from "@/lib/credit";
import { formatDate, todayIso } from "@/lib/dates";
import {
  chargesVat,
  documentTitle,
  hasTrn,
  invoiceStatus,
  isFullyCredited,
  totalsOf,
  type SavedDoc,
} from "@/lib/document";
import { formatAmount } from "@/lib/money";
import { documentName } from "@/lib/share";
import {
  committed,
  getCreditNote,
  getDocument,
  issueInvoice,
  issueProblem,
  listCreditNotes,
  listDocuments,
  loadBusiness,
  saveFailedMessage,
} from "@/lib/storage";

export const Route = createFileRoute("/_authenticated/documents/$id")({
  head: () => ({
    meta: [
      { title: "Saved document — SayBill" },
      { name: "description", content: "Download or print your quote or invoice." },
      { property: "og:title", content: "Saved document — SayBill" },
      { property: "og:description", content: "Download or print your quote or invoice." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DocumentPage,
});

const HEADINGS = { QUOTE: "Quote", INVOICE: "Invoice", "TAX INVOICE": "Tax Invoice" } as const;

const PAGE = "mx-auto max-w-2xl space-y-4 px-4 py-6 print:m-0 print:max-w-none print:space-y-0 print:p-0";
const DESK_PAGE = "desk:max-w-6xl desk:px-8 desk:py-8";
// A computer shows the details and actions on the left, the document on the right.
const SPLIT = `${PAGE} ${DESK_PAGE} desk:grid desk:grid-cols-2 desk:items-start desk:gap-x-6 desk:gap-y-4 desk:space-y-0`;

function DocumentPage() {
  const { id } = Route.useParams();
  // The key starts each document fresh when moving between linked documents.
  return id.startsWith("credit-") ? <CreditNoteView key={id} id={id} /> : <DocumentView key={id} id={id} />;
}

interface HeadingProps {
  title: string;
  number: string;
  sub: string;
  total?: number;
  badge?: React.ReactNode;
}

function Heading({ title, number, sub, total, badge }: HeadingProps) {
  return (
    <div className="print-hidden space-y-3 rounded-xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h1 className="min-w-0 font-display text-2xl font-bold">
          {title} <span className="font-mono text-xl font-semibold">{number}</span>
          <span className="block font-sans text-base font-medium text-muted-foreground">{sub}</span>
        </h1>
        {badge}
      </div>
      {total !== undefined && (
        <p>
          <span className="block text-sm font-semibold text-muted-foreground">Total</span>
          <span className="font-display text-3xl font-bold wrap-anywhere">
            AED {formatAmount(total)}
          </span>
        </p>
      )}
    </div>
  );
}

function DocumentLink({ id, label }: { id: string; label: string }) {
  return (
    <Link
      to="/documents/$id"
      params={{ id }}
      className="flex min-h-11 items-center font-semibold text-link underline underline-offset-4"
    >
      {label}
    </Link>
  );
}

/** Back to the list the document belongs to. Credit notes belong with invoices. */
function Back({ id }: { id: string }) {
  const quote = id.startsWith("quote");
  return (
    <Link
      to={quote ? "/quotes" : "/invoices"}
      className="print-hidden inline-flex min-h-12 items-center gap-2 font-semibold text-link desk:col-span-2 desk:justify-self-start"
    >
      <ArrowLeft className="size-5" aria-hidden /> {quote ? "Quotes" : "Invoices"}
    </Link>
  );
}

function CreditNoteView({ id }: { id: string }) {
  // undefined while loading, null when the account doesn't have it
  const [note, setNote] = useState<CreditNote | null | undefined>(undefined);
  const version = useRecordsVersion();
  useLayoutEffect(() => setNote(getCreditNote(id)), [id, version]);
  return (
    <main className={note ? SPLIT : PAGE}>
      <Back id={id} />
      {note === null && <p>That document isn't in your account.</p>}
      {note && (
        <>
          <div className="space-y-4">
            <Heading
              title={creditNoteName(note)}
              number={note.number}
              sub={note.clientName}
            />
            <div className="print-hidden rounded-lg border bg-card px-4 py-1">
              <DocumentLink id={note.invoiceId} label={`For invoice ${note.invoiceNumber}`} />
            </div>
            <SendByEmail doc={note} />
          </div>
          <PdfDocument doc={note} />
        </>
      )}
    </main>
  );
}

function load(id: string) {
  const doc = getDocument(id);
  const all = listDocuments();
  return {
    doc,
    // A quote's invoice, or the quote an invoice came from
    quoteLink:
      doc?.kind === "quote"
        ? (all.find((other) => other.quoteId === doc.id) ?? null)
        : (all.find((other) => other.id === doc?.quoteId) ?? null),
    additional: all.filter((other) => other.additionalTo === id).reverse(),
    notes: listCreditNotes(id),
  };
}

function DocumentView({ id }: { id: string }) {
  const navigate = useNavigate();
  const [data, setData] = useState<ReturnType<typeof load> | null>(null);
  const [form, setForm] = useState<"amend" | "credit" | "additional" | null>(null);
  const [issuing, setIssuing] = useState(false);
  const refresh = () => setData(load(id));
  const version = useRecordsVersion();
  useLayoutEffect(() => setData(load(id)), [id, version]);

  const open = (target: string) => void navigate({ to: "/documents/$id", params: { id: target } });
  const openInvoice = (invoice: SavedDoc) => {
    toast.success(`Draft ${documentName(invoice)} ${invoice.number} created`);
    open(invoice.id);
  };

  const issue = async () => {
    try {
      issueInvoice(id);
      await committed();
      toast.success("Invoice issued");
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
    }
    refresh();
  };

  const doc = data?.doc;
  if (!data || !doc) {
    return (
      <main className={PAGE}>
        <Back id={id} />
        {data && <p>That document isn't in your account.</p>}
      </main>
    );
  }

  const close = () => {
    setForm(null);
    refresh();
  };
  if (form) {
    return (
      <main className={`${PAGE} ${DESK_PAGE}`}>
        {form === "amend" && <AmendInvoice invoice={doc} onDone={close} onCancel={close} />}
        {form === "credit" && (
          <CreditNoteForm invoice={doc} onCreated={(note) => open(note.id)} onCancel={close} />
        )}
        {form === "additional" && (
          <AdditionalInvoice original={doc} onSaved={(made) => open(made.id)} onCancel={close} />
        )}
      </main>
    );
  }

  const invoice = doc.kind === "invoice";
  const draft = invoice && doc.status !== "issued";
  const { quoteLink, additional, notes } = data;
  const approved = !invoice && quoteLink !== null;
  const status = invoice
    ? invoiceStatus(doc, todayIso())
    : doc.cancelled
      ? "Cancelled"
      : approved
        ? "Approved"
        : "Open";
  // Saved figures are never changed for the owner; they are told what to do instead.
  const vatProblem = draft
    ? issueProblem(doc)
    : status === "Open" && !invoice && chargesVat(doc) && !hasTrn(loadBusiness())
      ? "This quote has VAT 5% or Zero-rated 0% lines, and you have no TRN saved. Add your TRN in Settings, or make a new quote with No VAT (exempt) or Out of scope lines."
      : null;
  const hasLinks = quoteLink || doc.additionalTo || additional.length > 0 || notes.length > 0;

  return (
    <main className={SPLIT}>
      <Back id={id} />
      <div className="space-y-4">
        <Heading
          title={HEADINGS[documentTitle(doc)]}
          number={doc.number}
          sub={doc.clientName}
          total={totalsOf(doc).total}
          badge={<StatusBadge status={status} />}
        />
        {hasLinks && (
          <div className="print-hidden rounded-lg border bg-card px-4 py-1 text-sm font-medium">
            {approved && (
              <span className="block pt-2">Approved on {formatDate(quoteLink.issueDate)}.</span>
            )}
            {quoteLink && (
              <DocumentLink
                id={quoteLink.id}
                label={
                  invoice
                    ? `From quote ${quoteLink.number}`
                    : `View ${documentName(quoteLink)} ${quoteLink.number}`
                }
              />
            )}
            {doc.additionalTo && (
              <DocumentLink id={doc.additionalTo} label={`Additional to invoice ${doc.originalNumber}`} />
            )}
            {additional.map((other) => (
              <DocumentLink key={other.id} id={other.id} label={`Additional invoice ${other.number}`} />
            ))}
            {notes.map((note) => (
              <DocumentLink
                key={note.id}
                id={note.id}
                label={`${creditNoteName(note)} ${note.number}: AED ${formatAmount(note.difference + note.vat)}`}
              />
            ))}
          </div>
        )}

        {vatProblem && (
          <p role="alert" className="print-hidden rounded-lg border border-warning/40 bg-warning-soft p-4 text-sm font-medium">
            {vatProblem}
          </p>
        )}

        {draft && (
          <div className="print-hidden space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <Button
                className="h-14 text-base"
                disabled={vatProblem !== null}
                onClick={() => setIssuing(true)}
              >
                <Send aria-hidden /> Issue
              </Button>
              <Button variant="secondary" className="h-14 text-base" onClick={() => setForm("amend")}>
                <Pencil aria-hidden /> Amend
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              This is a draft. Issue it to take payment reminders and mark it paid.
            </p>
            <ConfirmDialog
              open={issuing}
              title={`Issue ${doc.number}?`}
              description={ISSUE_WARNING}
              confirmLabel="Issue"
              onClose={() => setIssuing(false)}
              onConfirm={() => void issue()}
            />
          </div>
        )}
        {invoice && !draft && (
          <div className="print-hidden grid gap-3 empty:hidden sm:grid-cols-2">
            <InvoiceActions doc={doc} onChange={refresh} onLink={refresh} />
          </div>
        )}
        {invoice && !draft && <Payments invoice={doc} onChange={refresh} />}
        {invoice && !draft && (
          <div className="print-hidden grid gap-3 sm:grid-cols-2">
            {!isFullyCredited(doc) && (
              <Button className="h-12 text-base" onClick={() => setForm("credit")}>
                <FileMinus aria-hidden /> Credit note
              </Button>
            )}
            <Button variant="secondary" className="h-12 text-base" onClick={() => setForm("additional")}>
              <FilePlus aria-hidden /> Additional invoice
            </Button>
          </div>
        )}

        {!invoice && !approved && (
          <>
            {!doc.cancelled && <ApproveQuote quote={doc} onApproved={openInvoice} />}
            <QuoteActions
              quote={doc}
              onCancelled={refresh}
              onDeleted={() => void navigate({ to: "/quotes" })}
            />
          </>
        )}

        {doc.amendments && doc.amendments.length > 0 && (
          <section aria-labelledby="history-heading" className="print-hidden space-y-2 rounded-xl border bg-card p-4">
            <h2 id="history-heading" className="font-display text-lg font-bold">
              Amendment history
            </h2>
            <ol className="space-y-3 text-sm">
              {doc.amendments.map((amendment, index) => (
                <li key={index} className="wrap-anywhere">
                  <p className="font-semibold">
                    {formatDate(amendment.date)}: {amendment.reason}
                  </p>
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {amendment.changes.map((change) => (
                      <li key={change}>{change}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>
        )}

        {!doc.cancelled && (
          <SendByEmail key={doc.amendments?.length ?? 0} doc={doc} onIssued={refresh} />
        )}
      </div>
      <PdfDocument doc={doc} />
    </main>
  );
}
