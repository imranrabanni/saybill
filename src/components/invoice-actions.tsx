// "Mark as paid" and "Send reminder", the same on the Invoices list and the invoice's own page.
import { Check, Undo2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";

import { SendReminder } from "@/components/send-reminder";
import { Button } from "@/components/ui/button";
import { todayIso } from "@/lib/dates";
import { invoiceStatus, type SavedDoc } from "@/lib/document";
import { formatAmount } from "@/lib/money";
import { canUnmark, committed, saveFailedMessage, setPaid } from "@/lib/storage";

interface Props {
  doc: SavedDoc;
  /** Read the records again. */
  onChange: () => void;
  /** Small buttons, for list rows. */
  compact?: boolean;
  onLink?: () => void;
}

/** Nothing for a draft or a fully credited invoice. */
export function InvoiceActions({ doc, onChange, compact = false, onLink }: Props) {
  const [confirming, setConfirming] = useState(false);
  const status = invoiceStatus(doc, todayIso());
  if (status === "Draft" || status === "Credited") return null;
  // Undoing "Mark as paid" deletes its payment record, so that is confirmed first.
  const recorded = (doc.payments ?? []).filter((payment) => payment.marked);

  const mark = async (paid: boolean) => {
    try {
      setPaid(doc.id, paid);
      onChange();
      await committed();
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
      onChange();
    }
  };
  const size = compact ? "h-10" : "h-12 text-base";

  if (status === "Paid") {
    // Payments entered by hand are corrected or deleted on the invoice's page instead.
    if (!canUnmark(doc)) return null;
    return (
      <>
        <Button
          variant="outline"
          className={size}
          onClick={() => (recorded.length ? setConfirming(true) : void mark(false))}
        >
          <Undo2 aria-hidden /> Mark as unpaid
        </Button>
        <ConfirmDialog
          open={confirming}
          title={`Mark ${doc.number} as unpaid?`}
          description={`This deletes the payment of AED ${formatAmount(
            recorded.reduce((sum, payment) => sum + payment.amount, 0),
          )} that "Mark as paid" recorded.`}
          confirmLabel="Delete payment"
          onClose={() => setConfirming(false)}
          onConfirm={() => void mark(false)}
        />
      </>
    );
  }
  return (
    <>
      <Button
        variant={compact ? "outline" : "secondary"}
        className={size}
        onClick={() => void mark(true)}
      >
        <Check aria-hidden /> Mark as paid
      </Button>
      <SendReminder doc={doc} compact={compact} {...(onLink ? { onLink } : {})} />
    </>
  );
}
