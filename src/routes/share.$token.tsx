// What the customer sees: one read-only document, with no way into the rest of the app.
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";

import { PdfDocument } from "@/components/pdf-document";
import { Button } from "@/components/ui/button";
import type { CreditNote } from "@/lib/credit";
import type { SavedDoc } from "@/lib/document";
import { documentName } from "@/lib/share";
import { getSharedDocument } from "@/lib/share.functions";

export const Route = createFileRoute("/share/$token")({
  head: () => ({
    meta: [
      { title: "Shared document — SayBill" },
      { name: "description", content: "A quote or invoice shared with you." },
      { property: "og:title", content: "Shared document — SayBill" },
      { property: "og:description", content: "A quote or invoice shared with you." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: SharedPage,
});

function SharedPage() {
  const { token } = Route.useParams();
  const get = useServerFn(getSharedDocument);
  const { data, isError, refetch } = useQuery({
    queryKey: ["share", token],
    queryFn: () => get({ data: { token } }),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const doc = useMemo<SavedDoc | CreditNote | null>(() => {
    if (!data?.document) return null;
    const shared = data.document as SavedDoc | CreditNote;
    return shared.kind === "creditNote" ? shared : { ...shared, notes: [] };
  }, [data]);

  return (
    <>
      <header className="print-hidden border-b-4 border-orange bg-navy text-primary-foreground">
        <p className="mx-auto flex h-16 max-w-2xl items-center px-4 font-display text-2xl font-bold">
          SayBill<span className="text-orange">.</span>
        </p>
      </header>
      <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 print:m-0 print:max-w-none print:space-y-0 print:p-0">
        {doc ? (
          <>
            <h1 className="print-hidden font-display text-2xl font-bold text-navy dark:text-foreground">
              {documentName(doc)} {doc.number}
              <span className="block font-sans text-base font-medium text-muted-foreground">
                From {doc.business.name}
              </span>
            </h1>
            <PdfDocument doc={doc} />
          </>
        ) : data ? (
          <h1 className="font-display text-2xl font-bold text-navy dark:text-foreground">
            This link is no longer available.
          </h1>
        ) : isError ? (
          <div role="alert" className="space-y-3">
            <p>Sorry, the document couldn't be loaded.</p>
            <Button className="h-12" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground">Loading…</p>
        )}
      </main>
    </>
  );
}
