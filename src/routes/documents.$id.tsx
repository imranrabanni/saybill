import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";

import { AppHeader } from "@/components/app-header";
import { PdfDocument } from "@/components/pdf-document";
import { documentTitle, type SavedDoc } from "@/lib/document";
import { getDocument } from "@/lib/storage";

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

function DocumentPage() {
  const { id } = Route.useParams();
  // undefined while loading, null when this browser doesn't have it
  const [doc, setDoc] = useState<SavedDoc | null | undefined>(undefined);

  useEffect(() => setDoc(getDocument(id)), [id]);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 print:m-0 print:max-w-none print:space-y-0 print:p-0">
        <Link
          to="/"
          className="print-hidden inline-flex min-h-12 items-center gap-2 font-semibold text-brand-blue"
        >
          <ArrowLeft className="size-5" aria-hidden /> New document
        </Link>
        {doc === null && <p>That document isn't saved in this browser.</p>}
        {doc && (
          <>
            <h1 className="print-hidden font-display text-2xl font-bold text-navy">
              {documentTitle(doc.kind, doc.business) === "QUOTE" ? "Quote" : "Invoice"} {doc.number}
              <span className="block font-sans text-base font-medium text-muted-foreground">
                {doc.clientName}
              </span>
            </h1>
            <PdfDocument doc={doc} />
          </>
        )}
      </main>
    </>
  );
}
