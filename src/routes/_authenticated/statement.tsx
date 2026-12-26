import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useLayoutEffect, useMemo, useState } from "react";

import { useRecordsVersion } from "@/components/account";
import { Field } from "@/components/field";
import { PdfDocument } from "@/components/pdf-document";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { todayIso } from "@/lib/dates";
import { formatAmount } from "@/lib/money";
import { buildStatement, clientSummaries } from "@/lib/statement";
import { listAllCreditNotes, listDocuments, loadBusiness } from "@/lib/storage";

const TITLE = "Statement of Account — SayBill";
const DESCRIPTION = "A client's invoices, credit notes, payments and balance.";

interface Search {
  client?: string;
  from?: string;
  to?: string;
}

export const Route = createFileRoute("/_authenticated/statement")({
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
  validateSearch: (search: Record<string, unknown>): Search => {
    const result: Search = {};
    for (const key of ["client", "from", "to"] as const) {
      const value = search[key];
      if (typeof value === "string" && value) result[key] = value;
    }
    return result;
  },
  component: StatementPage,
});

const load = () => ({
  documents: listDocuments(),
  notes: listAllCreditNotes(),
  business: loadBusiness(),
});

function StatementPage() {
  const { client = "", from = "", to = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const version = useRecordsVersion();
  // Saved records are only readable after the page has loaded.
  const [records, setRecords] = useState<ReturnType<typeof load> | null>(null);
  useLayoutEffect(() => setRecords(load()), [version]);

  const set = (patch: Search) =>
    void navigate({
      search: (previous) => ({ ...previous, ...patch }),
      replace: true,
      resetScroll: false,
    });
  const clients = records ? clientSummaries(records.documents, records.notes) : [];
  const backwards = Boolean(from && to && from > to);
  // Kept the same between renders, so the PDF is only made again when something changes.
  const statement = useMemo(
    () =>
      records && client && !backwards
        ? buildStatement(
            records.documents,
            records.notes,
            { client, from, to },
            records.business,
            todayIso(),
          )
        : null,
    [records, client, from, to, backwards],
  );

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-6 desk:grid desk:max-w-6xl desk:grid-cols-[19rem_minmax(0,1fr)] desk:items-start desk:gap-x-6 desk:gap-y-4 desk:space-y-0 desk:px-8 desk:py-8 print:m-0 print:max-w-none print:space-y-0 print:p-0">
      <Link
        to="/clients"
        className="print-hidden inline-flex min-h-12 items-center gap-2 font-semibold text-link desk:col-span-2 desk:justify-self-start"
      >
        <ArrowLeft className="size-5" aria-hidden /> Clients
      </Link>
      <h1 className="print-hidden font-display text-2xl font-bold desk:col-span-2">
        Statement of Account
      </h1>
      {records && clients.length === 0 && (
        <p className="rounded-xl border border-dashed bg-card p-4 desk:col-span-2">
          A statement lists issued invoices. Issue an invoice first, then choose its client here.
        </p>
      )}
      {/* Choices and balances: beside the document on a computer. */}
      {(clients.length > 0 || client) && (
        <div className="space-y-4 print:space-y-0">
          {clients.length > 0 && (
            <div className="print-hidden space-y-4 rounded-xl border bg-card p-4">
              <div className="space-y-1.5">
                <label htmlFor="client" className="block text-sm font-semibold">
                  Client
                </label>
                <Select value={client} onValueChange={(value) => set({ client: value })}>
                  <SelectTrigger id="client" className="h-12 text-base">
                    <SelectValue placeholder="Choose a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map(({ key, name }) => (
                      <SelectItem key={key} value={key} className="min-h-11 text-base">
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 desk:grid-cols-1">
                <Field
                  id="from"
                  label="From (optional)"
                  type="date"
                  value={from}
                  onChange={(value) => set({ from: value })}
                />
                <Field
                  id="to"
                  label="To (optional)"
                  type="date"
                  value={to}
                  onChange={(value) => set({ to: value })}
                  error={backwards ? "The end date is before the start date." : undefined}
                />
              </div>
            </div>
          )}
          {records && client && !statement && !backwards && (
            <p className="rounded-xl border border-dashed bg-card p-4">
              This client has no issued invoices yet. Issue an invoice to see their statement.
            </p>
          )}
          {statement && (
            <dl className="print-hidden grid grid-cols-2 gap-2" data-testid="balances">
              {(
                [
                  ["Opening balance", statement.opening],
                  ["Closing balance", statement.closing],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="rounded-xl border bg-card p-3">
                  <dt className="text-sm font-semibold text-muted-foreground">{label}</dt>
                  <dd className="font-display text-lg font-bold wrap-anywhere">
                    AED {formatAmount(value)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
      {statement && <PdfDocument doc={statement} />}
    </main>
  );
}
