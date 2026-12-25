// Cancel or delete a quote that hasn't been approved. Both switch off its online link first.
import { useServerFn } from "@tanstack/react-start";
import { Ban, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import type { SavedDoc } from "@/lib/document";
import { switchOffShareLink } from "@/lib/share.functions";
import {
  cancelQuote,
  committed,
  deleteQuote,
  loadShareLink,
  removeShareLink,
  saveFailedMessage,
} from "@/lib/storage";

interface Props {
  quote: SavedDoc;
  onCancelled: () => void;
  onDeleted: () => void;
}

export function QuoteActions({ quote, onCancelled, onDeleted }: Props) {
  const switchOff = useServerFn(switchOffShareLink);
  const [asking, setAsking] = useState<"cancel" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);

  const act = async (action: "cancel" | "delete") => {
    setBusy(true);
    try {
      const link = loadShareLink(quote.id);
      if (link) {
        await switchOff({ data: link });
        removeShareLink(quote.id);
      }
      if (action === "cancel") cancelQuote(quote.id);
      else deleteQuote(quote.id);
      await committed();
      toast.success(`${quote.number} ${action === "cancel" ? "cancelled" : "deleted"}`);
      if (action === "cancel") onCancelled();
      else onDeleted();
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="print-hidden grid grid-cols-2 gap-3">
      {quote.cancelled ? null : (
        <Button
          variant="outline"
          className="h-12 text-base"
          disabled={busy}
          onClick={() => setAsking("cancel")}
        >
          <Ban aria-hidden /> Cancel quote
        </Button>
      )}
      <Button
        variant="outline"
        className="h-12 text-base"
        disabled={busy}
        onClick={() => setAsking("delete")}
      >
        <Trash2 aria-hidden /> Delete quote
      </Button>
      <ConfirmDialog
        open={asking !== null}
        title={`${asking === "delete" ? "Delete" : "Cancel"} ${quote.number}?`}
        description={
          asking === "delete"
            ? "It is removed for good and any online link is switched off. Its number is not used again."
            : "It stays listed as Cancelled and can't be approved. Any online link is switched off."
        }
        confirmLabel={asking === "delete" ? "Delete it" : "Cancel it"}
        cancelLabel="Keep it"
        onClose={() => setAsking(null)}
        onConfirm={() => {
          if (asking) void act(asking);
        }}
      />
    </div>
  );
}
