import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import {
  creditableLines,
  formatQuantity,
  planCredit,
  type CreditChoice,
  type CreditNote,
} from "@/lib/credit";
import { todayIso } from "@/lib/dates";
import type { SavedDoc } from "@/lib/document";
import { formatAmount } from "@/lib/money";
import { committed, createCreditNote, listCreditNotes, saveFailedMessage } from "@/lib/storage";

interface Props {
  invoice: SavedDoc;
  onCreated: (note: CreditNote) => void;
  onCancel: () => void;
}

const radio = (name: string, label: string, checked: boolean, onChange: () => void) => (
  <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border bg-card px-2 text-sm font-semibold text-foreground has-checked:border-link has-checked:bg-info-soft dark:text-foreground">
    <input
      type="radio"
      name={name}
      className="size-4 shrink-0 accent-link"
      checked={checked}
      onChange={onChange}
    />
    {label}
  </label>
);

export function CreditNoteForm({ invoice, onCreated, onCancel }: Props) {
  const [earlier] = useState(() => listCreditNotes(invoice.id));
  const [full, setFull] = useState(true);
  const [picked, setPicked] = useState<Record<string, Omit<CreditChoice, "itemId">>>({});
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const lines = creditableLines(invoice, earlier).filter(
    (line) => line.netLeft > 0 || line.vatLeft > 0,
  );
  const choices = (): "full" | CreditChoice[] =>
    full ? "full" : Object.entries(picked).map(([itemId, choice]) => ({ itemId, ...choice }));

  // The figures as they stand, when the choices make sense.
  let plan: ReturnType<typeof planCredit> | null = null;
  try {
    plan = planCredit(invoice, earlier, choices());
  } catch {
    plan = null;
  }

  const check = () => {
    setError("");
    try {
      planCredit(invoice, earlier, choices());
      if (!reason.trim()) throw new Error("Give the reason for the credit note.");
      setConfirming(true);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Check the figures.");
    }
  };

  const create = async () => {
    if (busy) return;
    let note: CreditNote;
    try {
      note = createCreditNote(invoice.id, { reason, choices: choices(), today: todayIso() });
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : saveFailedMessage());
      return;
    }
    setBusy(true);
    try {
      await committed();
      toast.success(`Credit note ${note.number} created`);
      onCreated(note);
    } catch (problem) {
      console.error(problem);
      toast.error(saveFailedMessage());
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      noValidate
      aria-labelledby="credit-heading"
      className="space-y-4 desk:grid desk:grid-cols-2 desk:items-start desk:gap-x-6 desk:gap-y-4 desk:space-y-0"
      onSubmit={(event) => {
        event.preventDefault();
        check();
      }}
    >
      <h2 id="credit-heading" className="font-display text-xl font-bold text-foreground desk:col-span-2">
        Credit note for {invoice.number}
      </h2>
      <p className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm font-medium desk:col-span-2">
        A tax credit note is due within 14 days of the event that reduces the amount.
      </p>
      <div className="space-y-4">
        <div role="radiogroup" aria-label="How much to credit" className="grid grid-cols-2 gap-2">
          {radio("extent", "Full", full, () => setFull(true))}
          {radio("extent", "Partial", !full, () => setFull(false))}
        </div>

        {!full &&
          lines.map((line) => {
            const id = line.item.id;
            const choice = picked[id];
            const set = (next?: Omit<CreditChoice, "itemId">) =>
              setPicked(({ [id]: _old, ...rest }) => (next ? { ...rest, [id]: next } : rest));
            return (
              <fieldset key={id} className="space-y-3 rounded-lg border bg-card p-4">
                <legend className="sr-only">{line.item.description}</legend>
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-link"
                    checked={Boolean(choice)}
                    onChange={(event) =>
                      set(event.target.checked ? { by: "quantity", value: "" } : undefined)
                    }
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold">{line.item.description}</span>
                    <span className="block text-sm text-muted-foreground">
                      Left: AED {formatAmount(line.netLeft)} before VAT
                      {line.quantityLeft > 0 && `, quantity ${formatQuantity(line.quantityLeft)}`}
                    </span>
                  </span>
                </label>
                {choice && (
                  <>
                    <div role="radiogroup" aria-label="Credit by" className="grid grid-cols-2 gap-2">
                      {radio(`by-${id}`, "By quantity", choice.by === "quantity", () =>
                        set({ by: "quantity", value: "" }),
                      )}
                      {radio(`by-${id}`, "By amount", choice.by === "amount", () =>
                        set({ by: "amount", value: "" }),
                      )}
                    </div>
                    <Field
                      id={`credit-${id}`}
                      label={choice.by === "quantity" ? "Quantity to credit" : "Amount before VAT (AED)"}
                      inputMode="decimal"
                      value={choice.value}
                      onChange={(value) => set({ by: choice.by, value })}
                    />
                  </>
                )}
              </fieldset>
            );
          })}
      </div>

      <div className="space-y-4">
        <Field id="creditReason" label="Reason (required)" multiline value={reason} onChange={setReason} />

        {plan && (
          <dl className="space-y-1 rounded-xl border bg-card p-4" data-testid="credit-totals">
            {[
              ["Original value", plan.originalValue],
              ["Corrected value", plan.correctedValue],
              ["Difference", plan.difference],
              ["VAT on difference", plan.vat],
              ["Total credit", plan.difference + plan.vat],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 last:font-bold">
                <dt>{label}</dt>
                <dd className="font-display">AED {formatAmount(Number(value))}</dd>
              </div>
            ))}
          </dl>
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
            {error}
          </p>
        )}
        <Button type="submit" className="h-14 w-full text-base" disabled={busy}>
          Create credit note
        </Button>
        <Button type="button" variant="ghost" className="h-12 w-full" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        title="Create this credit note?"
        description="Once made, it can't be changed or deleted."
        confirmLabel="Create"
        onClose={() => setConfirming(false)}
        onConfirm={() => void create()}
      />
    </form>
  );
}
