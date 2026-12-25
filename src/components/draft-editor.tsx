import { Plus, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { emptyItem, findIssues, tinFromTrn, type DocKind, type Draft, type DraftItem } from "@/lib/document";
import {
  computeTotals,
  formatAmount,
  lineVats,
  netAmount,
  netRate,
  VAT_PERCENT,
} from "@/lib/money";

interface Props {
  draft: Draft;
  /** The business has a TRN, so its invoices are tax invoices. */
  taxRegistered: boolean;
  onChange: (draft: Draft) => void;
  onSave: (kind: DocKind) => void;
  onDiscard: () => void;
  /** Set when the form can only make or change an invoice. */
  invoiceOnly?: { heading: string; saveLabel: string };
  /** Extra fields just above the save buttons. */
  children?: ReactNode;
}

function focusField(id: string) {
  const element = document.getElementById(id);
  element?.scrollIntoView({ block: "center" });
  element?.focus({ preventScroll: true });
}

export function DraftEditor(props: Props) {
  const { draft, taxRegistered, onChange, onSave, onDiscard, invoiceOnly, children } = props;
  const issues = findIssues(draft);
  const totals = computeTotals(draft.items, draft.vatEnabled, draft.advance);
  const vats = taxRegistered && draft.vatEnabled ? lineVats(draft.items) : null;
  const errorFor = (field: string) => issues.find((issue) => issue.field === field)?.message;

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    onChange({ ...draft, [key]: value });
  const setItem = (id: string, patch: Partial<DraftItem>) =>
    set(
      "items",
      draft.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  const field = (
    key:
      | "clientName"
      | "clientAddress"
      | "clientContact"
      | "clientEmail"
      | "reference"
      | "scope"
      | "issueDate"
      | "dueDate"
      | "advance",
  ) => ({
    id: key,
    value: draft[key],
    error: errorFor(key),
    onChange: (value: string) => set(key, value),
  });

  const save = (kind: DocKind) => {
    const first = issues[0];
    if (first) focusField(first.field);
    else onSave(kind);
  };

  return (
    <section id="preview" aria-labelledby="preview-heading" className="scroll-mt-4 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="preview-heading" className="font-display text-xl font-bold text-navy dark:text-foreground">
          {invoiceOnly?.heading ?? "Check the details"}
        </h2>
        <Button variant="link" className="h-12 px-2 text-brand-blue" onClick={onDiscard}>
          {invoiceOnly ? "Cancel" : "Discard"}
        </Button>
      </div>

      {(issues.length > 0 || draft.notes.length > 0) && (
        <div className="rounded-lg border border-orange bg-orange/5 p-4">
          {draft.notes.map((note) => (
            <p key={note} className="mb-2 text-sm font-medium">
              {note}
            </p>
          ))}
          {issues.length > 0 && (
            <>
              <p className="font-semibold text-navy dark:text-foreground">We need a bit more before saving:</p>
              <ul>
                {issues.map((issue) => (
                  <li key={`${issue.field}-${issue.message}`}>
                    <button
                      type="button"
                      className="min-h-11 w-full text-left text-sm font-medium text-brand-blue underline underline-offset-4"
                      onClick={() => focusField(issue.field)}
                    >
                      {issue.message}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <div className="space-y-4">
        <Field label="Client name (Bill To)" {...field("clientName")} />
        <Field label="Client address (optional)" {...field("clientAddress")} />
        <Field label="Contact person or phone (optional)" {...field("clientContact")} />
        <Field label="Client email (optional)" type="email" {...field("clientEmail")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="clientTrn" label="Customer TRN" inputMode="numeric" value={draft.clientTrn ?? ""}
            error={errorFor("clientTrn")}
            onChange={(clientTrn) => onChange({ ...draft, clientTrn, clientTin: tinFromTrn(clientTrn, draft.clientTrn ?? "", draft.clientTin ?? "") })} />
          <Field id="clientTin" label="Customer TIN" inputMode="numeric" value={draft.clientTin ?? ""}
            error={errorFor("clientTin")} onChange={(value) => set("clientTin", value)} />
        </div>
        <p className="text-sm text-muted-foreground">Optional: TRN has 15 digits and TIN has 10. TIN fills from a valid TRN; you can edit it.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" type="date" {...field("issueDate")} />
          <Field
            label={invoiceOnly ? "Due date (optional)" : "Due date / Valid until (optional)"}
            type="date"
            {...field("dueDate")}
          />
        </div>
        {!invoiceOnly && (
          <p className="text-sm text-muted-foreground">
            This date prints as Due Date on an invoice and Valid Until on a quote.
          </p>
        )}
        <Field label="Reference (optional)" {...field("reference")} />
        <Field label="Scope (optional)" multiline {...field("scope")} />
      </div>

      <div className="space-y-3">
        <h3 className="font-display text-base font-bold text-navy dark:text-foreground">Items</h3>
        {draft.items.map((item, index) => {
          const amount = netAmount(item, draft.vatEnabled);
          const rate = netRate(item, draft.vatEnabled);
          return (
            <fieldset key={item.id} className="space-y-3 rounded-lg border p-4">
              <legend className="sr-only">Item {index + 1}</legend>
              <Field
                id={`description-${item.id}`}
                label="Description"
                multiline
                value={item.description}
                error={errorFor(`description-${item.id}`)}
                onChange={(description) => setItem(item.id, { description })}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  id={`quantity-${item.id}`}
                  label="Quantity"
                  inputMode="decimal"
                  value={item.quantity}
                  error={errorFor(`quantity-${item.id}`)}
                  onChange={(quantity) => setItem(item.id, { quantity })}
                />
                <Field
                  id={`unitPrice-${item.id}`}
                  label="Price each (AED)"
                  inputMode="decimal"
                  value={item.unitPrice}
                  error={errorFor(`unitPrice-${item.id}`)}
                  onChange={(unitPrice) => setItem(item.id, { unitPrice })}
                />
                <Field
                  id={`code-${item.id}`}
                  label="Code (optional)"
                  value={item.code}
                  placeholder={String(index + 1).padStart(2, "0")}
                  error={errorFor(`code-${item.id}`)}
                  onChange={(code) => setItem(item.id, { code })}
                />
              </div>
              {draft.vatEnabled && (
                <div
                  role="radiogroup"
                  aria-label={`VAT on item ${index + 1} price`}
                  className="grid grid-cols-2 gap-2"
                >
                  {[false, true].map((inclusive) => (
                    <label
                      key={String(inclusive)}
                      className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-md border px-2 text-sm font-semibold text-navy dark:text-foreground has-checked:border-brand-blue has-checked:bg-brand-blue/10"
                    >
                      <input
                        type="radio"
                        name={`vat-${item.id}`}
                        className="size-4 shrink-0 accent-brand-blue"
                        checked={Boolean(item.vatInclusive) === inclusive}
                        onChange={() => setItem(item.id, { vatInclusive: inclusive })}
                      />
                      VAT {inclusive ? "inclusive" : "exclusive"}
                    </label>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <Button
                  variant="ghost"
                  className="h-12 px-3 text-muted-foreground"
                  onClick={() =>
                    set(
                      "items",
                      draft.items.filter((other) => other.id !== item.id),
                    )
                  }
                >
                  <Trash2 aria-hidden /> Remove
                </Button>
                <div className="text-right tabular-nums">
                  <p className="font-bold text-navy dark:text-foreground">
                    {amount === null ? "AED —" : `AED ${formatAmount(amount)}`}
                  </p>
                  {draft.vatEnabled && item.vatInclusive && rate !== null && (
                    <p className="text-sm text-muted-foreground">
                      Without VAT, AED {formatAmount(rate)} each
                    </p>
                  )}
                  {vats && amount !== null && (
                    <p className="text-sm text-muted-foreground">
                      VAT {VAT_PERCENT}%: AED {formatAmount(vats[index] ?? 0)}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>
          );
        })}
        <Button
          id="add-item"
          variant="secondary"
          className="h-12 w-full text-base"
          onClick={() => set("items", [...draft.items, emptyItem()])}
        >
          <Plus aria-hidden /> Add item
        </Button>
      </div>

      <div className="space-y-4">
        <label className="flex min-h-12 items-center justify-between gap-3 rounded-lg border px-4">
          <span className="font-semibold text-navy dark:text-foreground">Add {VAT_PERCENT}% VAT</span>
          <Switch
            checked={draft.vatEnabled}
            onCheckedChange={(checked) => set("vatEnabled", checked)}
          />
        </label>
        {taxRegistered && !draft.vatEnabled && (
          <p className="text-sm font-medium">
            Tax invoices include {VAT_PERCENT}% VAT. Switch it on to save this as an invoice.
          </p>
        )}
        <Field label="Advance already paid (optional)" inputMode="decimal" {...field("advance")} />
        <dl className="space-y-2 rounded-lg border p-4 tabular-nums" data-testid="totals">
          <Row label="Subtotal" value={formatAmount(totals.subtotal)} />
          {draft.vatEnabled && (
            <Row label={`VAT (${VAT_PERCENT}%)`} value={formatAmount(totals.vat)} />
          )}
          {totals.advance > 0 && <Row label="Advance" value={formatAmount(totals.advance)} />}
          <div className="flex justify-between gap-3 border-t pt-3 font-display text-xl font-bold text-navy dark:text-foreground">
            <dt>Total</dt>
            <dd>AED {formatAmount(totals.total)}</dd>
          </div>
        </dl>
      </div>

      {children}

      {invoiceOnly ? (
        <Button className="h-14 w-full text-base" onClick={() => save("invoice")}>
          {invoiceOnly.saveLabel}
        </Button>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Button className="h-14 text-base" onClick={() => save("invoice")}>
            Save as Invoice
          </Button>
          <Button variant="secondary" className="h-14 text-base" onClick={() => save("quote")}>
            Save as Quote
          </Button>
        </div>
      )}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
