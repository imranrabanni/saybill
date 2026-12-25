import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { ApproveQuote } from "@/components/approve-quote";
import { PdfDocument } from "@/components/pdf-document";
import { SendByEmail } from "@/components/send-by-email";
import { formatDate } from "@/lib/dates";
import { documentTitle, type SavedDoc } from "@/lib/document";
import { accountId, getDocument, invoiceForQuote } from "@/lib/storage";

export const Route = createFileRoute("/documents/$id")({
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

function DocumentPage() {
  const { id } = Route.useParams();
  // The key starts each document fresh when moving between a quote and its invoice.
  return <DocumentView key={id} id={id} />;
}

function DocumentView({ id }: { id: string }) {
  const navigate = useNavigate();
  // undefined while loading, null when this browser doesn't have it
  const [doc, setDoc] = useState<SavedDoc | null | undefined>(undefined);
  // A quote's invoice, or an invoice's quote
  const [linked, setLinked] = useState<SavedDoc | null>(null);

  useEffect(() => {
    const found = getDocument(id);
    setDoc(found);
    if (found?.kind === "quote") setLinked(invoiceForQuote(found.id));
    else setLinked(found?.quoteId ? getDocument(found.quoteId) : null);
  }, [id]);

  const openInvoice = (invoice: SavedDoc) => {
    toast.success(`Tax Invoice ${invoice.number} created`);
    void navigate({ to: "/documents/$id", params: { id: invoice.id } });
  };

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 print:m-0 print:max-w-none print:space-y-0 print:p-0">
        <Link
          to="/"
          className="print-hidden inline-flex min-h-12 items-center gap-2 font-semibold text-brand-blue"
        >
          <ArrowLeft className="size-5" aria-hidden /> New document
        </Link>
        {doc === null && (
          <p>
            {accountId()
              ? "That document isn't in your account."
              : "That document isn't saved in this browser."}
          </p>
        )}
        {doc && (
          <>
            <h1 className="print-hidden font-display text-2xl font-bold text-navy dark:text-foreground">
              {HEADINGS[documentTitle(doc.kind, doc.business)]} {doc.number}
              <span className="block font-sans text-base font-medium text-muted-foreground">
                {doc.clientName}
              </span>
            </h1>
            {linked && (
              <p className="print-hidden rounded-lg border border-orange bg-orange/5 px-4 py-1 text-sm font-medium">
                {doc.kind === "quote" && (
                  <span className="block pt-2">Approved on {formatDate(linked.issueDate)}.</span>
                )}
                <Link
                  to="/documents/$id"
                  params={{ id: linked.id }}
                  className="flex min-h-11 items-center font-semibold text-brand-blue underline underline-offset-4"
                >
                  {doc.kind === "quote"
                    ? `View Tax Invoice ${linked.number}`
                    : `From quote ${linked.number}`}
                </Link>
              </p>
            )}
            {doc.kind === "quote" && !linked && (
              <ApproveQuote quote={doc} onApproved={openInvoice} />
            )}
            <SendByEmail doc={doc} />
            <PdfDocument doc={doc} />
          </>
        )}
    </main>
  );
}
