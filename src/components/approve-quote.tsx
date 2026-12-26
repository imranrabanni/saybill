import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { formatDate, todayIso } from "@/lib/dates";
import {
  chargesVat,
  hasTrn,
  invoiceFromQuote,
  isBusinessReady,
  isTrn,
  normalizeTrn,
  taxIdIssues,
  tinFromTrn,
  totalsOf,
  type Business,
  type SavedDoc,
} from "@/lib/document";
import { formatAmount } from "@/lib/money";
import {
  approveQuote,
  committed,
  loadBusiness,
  saveBusiness,
  saveFailedMessage,
} from "@/lib/storage";

interface Props {
  quote: SavedDoc;
  onApproved: (invoice: SavedDoc) => void;
}

/** "Approve" button, then the few details to confirm before the invoice is made. */
export function ApproveQuote({ quote, onApproved }: Props) {
  // Business settings are read when the form opens; null means it is closed.
  const [business, setBusiness] = useState<Business | null>(null);
  const [businessTrn, setBusinessTrn] = useState("");
  const [clientTrn, setClientTrn] = useState(quote.clientTrn ?? "");
  const [clientTin, setClientTin] = useState(quote.clientTin ?? tinFromTrn(quote.clientTrn ?? "", "", ""));
  const [supplyDate, setSupplyDate] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!business) {
    return (
      <Button
        className="print-hidden h-14 w-full text-base"
        onClick={() => setBusiness(loadBusiness())}
      >
        <Check aria-hidden /> Approve
      </Button>
    );
  }

  const today = todayIso();
  const invoice = invoiceFromQuote(quote, today);
  // Only a quote that charges VAT needs the business TRN.
  const taxed = chargesVat(invoice);
  const needsTrn = taxed && !hasTrn(business);
  const businessTrnError =
    submitted && needsTrn && !isTrn(businessTrn) ? "Enter your 15-digit TRN." : undefined;
  const clientTrnError =
    submitted && clientTrn.trim() && !isTrn(clientTrn)
      ? "A TRN has 15 digits. Check it or leave it blank."
      : undefined;
  const clientTinError = submitted
    ? taxIdIssues(clientTrn, clientTin).find((issue) => issue.field === "tin")?.message
    : undefined;

  // A quote that charges VAT can only become a Tax Invoice.
  const name = taxed ? "Tax Invoice" : "Invoice";

  const create = async () => {
    if (busy) return;
    setSubmitted(true);
    if ((needsTrn && !isTrn(businessTrn)) || taxIdIssues(clientTrn, clientTin).length) return;
    // Settings may have changed in another tab since the form opened.
    const latest = loadBusiness();
    const details = needsTrn ? { ...latest, trn: normalizeTrn(businessTrn), tin: tinFromTrn(businessTrn, latest.trn, latest.tin ?? "") } : latest;
    if (!isBusinessReady(details) || (taxed && !hasTrn(details))) {
      toast.error(`Check your business name${taxed ? " and TRN" : ""} in Settings first.`);
      return;
    }
    const businessIssue = taxIdIssues(details.trn, details.tin ?? "")[0];
    if (businessIssue) {
      toast.error(`Settings: ${businessIssue.message}`);
      return;
    }
    setBusy(true);
    try {
      if (needsTrn) saveBusiness(details);
      const made = approveQuote(quote.id, details, today, { clientTrn, clientTin, supplyDate });
      await committed();
      onApproved(made);
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="print-hidden space-y-4 rounded-xl border bg-card p-4"
      aria-labelledby="approve-heading"
      onSubmit={(event) => {
        event.preventDefault();
        void create();
      }}
    >
      <h2 id="approve-heading" className="font-display text-lg font-bold text-foreground">
        Approve {quote.number}
      </h2>
      <p className="text-sm">
        This creates a draft {name} dated {formatDate(today)}
        {invoice.dueDate ? `, due ${formatDate(invoice.dueDate)}` : ""}, for{" "}
        <strong>AED {formatAmount(totalsOf(invoice).total)}</strong>. Each line keeps its VAT
        choice.
      </p>
      {needsTrn && (
        <p className="text-sm font-medium">
          This quote has VAT 5% or Zero-rated 0% lines. Add your TRN here, or make a new quote with
          No VAT (exempt) or Out of scope lines.
        </p>
      )}
      {needsTrn && (
        <Field
          id="businessTrn"
          label="Your business TRN (required, 15 digits)"
          inputMode="numeric"
          value={businessTrn}
          error={businessTrnError}
          onChange={setBusinessTrn}
        />
      )}
      <Field
        id="clientTrn"
        label="Customer TRN"
        inputMode="numeric"
        value={clientTrn}
        error={clientTrnError}
        onChange={(value) => {
          setClientTin(tinFromTrn(value, clientTrn, clientTin));
          setClientTrn(value);
        }}
      />
      <Field id="clientTin" label="Customer TIN" inputMode="numeric" value={clientTin}
        error={clientTinError} onChange={setClientTin} />
      <p className="text-sm text-muted-foreground">Both are optional. TRN has 15 digits; TIN has 10 and can be edited.</p>
      <Field
        id="supplyDate"
        label="Date of supply (optional)"
        type="date"
        value={supplyDate}
        onChange={setSupplyDate}
      />
      {!isBusinessReady(business) && (
        <p className="text-sm font-medium">
          Add your business name, in English, in{" "}
          <Link to="/settings" className="text-link underline">
            Settings
          </Link>{" "}
          first.
        </p>
      )}
      <Button type="submit" className="h-14 w-full text-base" disabled={busy}>
        Create {name}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="h-12 w-full"
        onClick={() => setBusiness(null)}
      >
        Cancel
      </Button>
    </form>
  );
}
