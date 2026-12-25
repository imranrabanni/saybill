// "Mark as paid" and "Send reminder", the same on the Invoices list and the invoice's own page.
import { Check, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { SendReminder } from "@/components/send-reminder";
import { Button } from "@/components/ui/button";
import { todayIso } from "@/lib/dates";
import { invoiceStatus, type SavedDoc } from "@/lib/document";
import { committed, saveFailedMessage, setPaid } from "@/lib/storage";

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
  const status = invoiceStatus(doc, todayIso());
  if (status === "Draft" || status === "Credited") return null;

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
    return (
      <Button variant="outline" className={size} onClick={() => void mark(false)}>
        <Undo2 aria-hidden /> Mark as unpaid
      </Button>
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
