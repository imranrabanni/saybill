// Payments on an issued invoice: what was received, what is left, and recording or correcting it.
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, todayIso } from "@/lib/dates";
import {
  amountDue,
  amountReceived,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  totalsOf,
  type Payment,
  type SavedDoc,
} from "@/lib/document";
import { formatAmount } from "@/lib/money";
import {
  committed,
  deletePayment,
  MAX_PAYMENT_NOTE,
  payable,
  recordPayment,
  saveFailedMessage,
  updatePayment,
  type PaymentInput,
} from "@/lib/storage";

interface Props {
  invoice: SavedDoc;
  /** Read the records again. */
  onChange: () => void;
}

export function Payments({ invoice, onChange }: Props) {
  // The payment being entered: "new", or the id of the one being corrected.
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Payment | null>(null);
  const payments = invoice.payments ?? [];
  const received = amountReceived(invoice);
  const credited = invoice.credited ?? 0;
  const due = amountDue(invoice);

  const remove = async (payment: Payment) => {
    try {
      deletePayment(payment.id);
      onChange();
      await committed();
      toast.success("Payment deleted");
    } catch (error) {
      console.error(error);
      toast.error(saveFailedMessage());
      onChange();
    }
  };
  const done = () => {
    setEditing(null);
    onChange();
  };

  const rows: [string, number][] = [
    ["Invoice total", totalsOf(invoice).total],
    ...(credited > 0 ? [["Credit notes", credited] as [string, number]] : []),
    ["Payments received", received],
  ];

  return (
    <section
      aria-labelledby="payments-heading"
      className="print-hidden space-y-3 rounded-xl border bg-card p-4"
    >
      <h2 id="payments-heading" className="font-display text-lg font-bold">
        Payments
      </h2>
      <dl className="space-y-1" data-testid="balance">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-display font-semibold">AED {formatAmount(value)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-3 border-t pt-2 font-display text-lg font-bold">
          <dt>Balance due</dt>
          <dd>AED {formatAmount(due)}</dd>
        </div>
      </dl>
      {invoice.paid && received > (invoice.received ?? 0) && (
        <p className="text-sm text-muted-foreground">
          Marked as paid without a payment record. Use "Mark as unpaid" to record payments instead.
        </p>
      )}
      {payments.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {payments.map((payment) =>
            editing === payment.id ? (
              <li key={payment.id} className="p-3">
                <PaymentForm invoice={invoice} editing={payment} onDone={done} />
              </li>
            ) : (
              <li key={payment.id} className="space-y-2 p-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-sm">
                    <span className="block font-semibold">{formatDate(payment.date)}</span>
                    <span className="block text-muted-foreground">
                      {PAYMENT_METHOD_LABELS[payment.method]}
                      {payment.marked && " · Marked as paid"}
                    </span>
                    {payment.note && <span className="block wrap-anywhere">{payment.note}</span>}
                  </p>
                  <span className="shrink-0 font-display font-bold">
                    AED {formatAmount(payment.amount)}
                  </span>
                </div>
                {!invoice.paid && (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="h-10"
                      aria-label={`Correct payment of AED ${formatAmount(payment.amount)}`}
                      onClick={() => setEditing(payment.id)}
                    >
                      <Pencil aria-hidden /> Correct
                    </Button>
                    <Button
                      variant="ghost"
                      className="h-10"
                      aria-label={`Delete payment of AED ${formatAmount(payment.amount)}`}
                      onClick={() => setDeleting(payment)}
                    >
                      <Trash2 aria-hidden /> Delete
                    </Button>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}
      {editing === "new" ? (
        <PaymentForm invoice={invoice} onDone={done} />
      ) : (
        due > 0 && (
          <Button
            variant="secondary"
            className="h-12 w-full text-base"
            onClick={() => setEditing("new")}
          >
            <Plus aria-hidden /> Record payment
          </Button>
        )
      )}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete this payment?"
        description={
          deleting
            ? `The payment of AED ${formatAmount(deleting.amount)} on ${formatDate(deleting.date)} is removed, and the balance due goes back up.`
            : ""
        }
        confirmLabel="Delete payment"
        cancelLabel="Keep it"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void remove(deleting);
        }}
      />
    </section>
  );
}

function PaymentForm({
  invoice,
  editing,
  onDone,
}: {
  invoice: SavedDoc;
  editing?: Payment;
  onDone: () => void;
}) {
  const [input, setInput] = useState<PaymentInput>(() =>
    editing
      ? {
          date: editing.date,
          amount: (editing.amount / 100).toFixed(2),
          method: editing.method,
          note: editing.note,
        }
      : { date: todayIso(), amount: "", method: "bank_transfer", note: "" },
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<PaymentInput>) => {
    setError("");
    setInput({ ...input, ...patch });
  };

  const save = async () => {
    if (busy) return;
    try {
      if (editing) updatePayment(editing.id, input);
      else recordPayment(invoice.id, input);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : saveFailedMessage());
      return;
    }
    setBusy(true);
    try {
      await committed();
      toast.success(editing ? "Payment corrected" : "Payment recorded");
    } catch (problem) {
      console.error(problem);
      toast.error(saveFailedMessage());
    } finally {
      setBusy(false);
      onDone();
    }
  };

  return (
    <form
      noValidate
      aria-label={editing ? "Correct payment" : "Record payment"}
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Field
        id="paymentDate"
        label="Payment date"
        type="date"
        value={input.date}
        onChange={(date) => set({ date })}
      />
      <Field
        id="paymentAmount"
        label="Amount (AED)"
        inputMode="decimal"
        value={input.amount}
        onChange={(amount) => set({ amount })}
      />
      <p className="text-sm text-muted-foreground">
        Up to AED {formatAmount(payable(invoice, editing))}.
      </p>
      <div className="space-y-1.5">
        <label htmlFor="paymentMethod" className="block text-sm font-semibold">
          Method
        </label>
        <Select
          value={input.method}
          onValueChange={(value) => {
            const method = PAYMENT_METHODS.find((other) => other === value);
            if (method) set({ method });
          }}
        >
          <SelectTrigger id="paymentMethod" className="h-12 text-base">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAYMENT_METHODS.map((method) => (
              <SelectItem key={method} value={method} className="min-h-11 text-base">
                {PAYMENT_METHOD_LABELS[method]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Field
        id="paymentNote"
        label="Note (optional)"
        value={input.note}
        onChange={(note) => set({ note: note.slice(0, MAX_PAYMENT_NOTE) })}
      />
      {error && (
        <p role="alert" className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm">
          {error}
        </p>
      )}
      <Button type="submit" className="h-12 w-full text-base" disabled={busy}>
        Save payment
      </Button>
      <Button type="button" variant="ghost" className="h-12 w-full" onClick={onDone}>
        Cancel
      </Button>
    </form>
  );
}
