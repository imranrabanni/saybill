// What an amendment changed, in words, for the invoice's history.
import { formatDate } from "./dates";
import { linesOf, totalsOf, type Draft, type DraftItem, type SavedDoc } from "./document";
import { formatAmount, VAT_CHOICE_LABELS } from "./money";

const FIELDS = [
  ["clientName", "Client name"],
  ["clientAddress", "Client address"],
  ["clientContact", "Contact"],
  ["clientEmail", "Client email"],
  ["clientTrn", "Customer TRN"],
  ["clientTin", "Customer TIN"],
  ["reference", "Reference"],
  ["scope", "Scope"],
  ["issueDate", "Date"],
  ["dueDate", "Due date"],
  ["supplyDate", "Date of supply"],
  ["advance", "Advance"],
] as const;

const line = (item: DraftItem) => `"${item.description}", ${item.quantity} x AED ${item.unitPrice}`;

type Amendable = Draft & Pick<SavedDoc, "supplyDate">;

/** Empty when nothing that shows on the invoice changed. */
export function describeChanges(before: Amendable, after: Amendable): string[] {
  const shown = (key: (typeof FIELDS)[number][0], value: string) =>
    (key.endsWith("Date") ? formatDate(value) : value) || "(empty)";
  const changes: string[] = [];
  for (const [key, label] of FIELDS) {
    const from = (before[key] ?? "").trim();
    const to = (after[key] ?? "").trim();
    if (from !== to) changes.push(`${label}: ${shown(key, from)} → ${shown(key, to)}`);
  }

  const old = new Map(linesOf(before).map((item) => [item.id, item]));
  for (const item of linesOf(after)) {
    const was = old.get(item.id);
    old.delete(item.id);
    if (!was) {
      changes.push(`Added line ${line(item)}`);
      continue;
    }
    for (const [key, label] of [
      ["description", "description"],
      ["code", "code"],
      ["quantity", "quantity"],
      ["unitPrice", "price"],
    ] as const) {
      if (was[key] !== item[key]) {
        changes.push(`Line "${was.description}" ${label}: ${was[key] || "(empty)"} → ${item[key] || "(empty)"}`);
      }
    }
    if (was.vat !== item.vat) {
      changes.push(
        `Line "${was.description}" VAT: ${VAT_CHOICE_LABELS[was.vat]} → ${VAT_CHOICE_LABELS[item.vat]}`,
      );
    }
    if (item.vat === "standard" && Boolean(was.vatInclusive) !== Boolean(item.vatInclusive)) {
      changes.push(`Line "${was.description}": price now VAT ${item.vatInclusive ? "inclusive" : "exclusive"}`);
    }
  }
  for (const item of old.values()) changes.push(`Removed line ${line(item)}`);

  const total = (draft: Draft) => formatAmount(totalsOf(draft).total);
  if (total(before) !== total(after)) {
    changes.push(`Total: AED ${total(before)} → AED ${total(after)}`);
  }
  return changes;
}
