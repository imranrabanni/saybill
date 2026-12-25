import { findIssues, type DocKind, type Draft, type SavedDoc } from "./document";
import { computeTotals, formatAmount } from "./money";

export interface SmartWarning {
  kind: "duplicate" | "high_amount";
  message: string;
}

const clientKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
const isSample = (doc: SavedDoc) =>
  doc.id === "sample-invoice" || doc.id === "sample-quote" || doc.quoteId === "sample-quote";
const totalOf = (doc: Draft) => computeTotals(doc.items, doc.vatEnabled, doc.advance).total;

/** Optional cautions only: required fields remain the existing editor's responsibility. */
export function smartCheck(kind: DocKind, draft: Draft, saved: SavedDoc[]): SmartWarning[] {
  if (findIssues(draft).length > 0) return [];
  const own = saved.filter((doc) => !isSample(doc));
  const documents = own.length > 0 ? own : saved;
  // Same-kind history means a quote and its converted invoice are never compared as duplicates
  // or counted together when establishing the baseline.
  const history = documents.filter((doc) =>
    doc.kind === kind && clientKey(doc.clientName) === clientKey(draft.clientName) &&
    findIssues(doc).length === 0,
  );
  const amount = totalOf(draft);
  const warnings: SmartWarning[] = [];
  const duplicates = history.filter((doc) => totalOf(doc) === amount);
  if (duplicates.length > 0) {
    const numbers = duplicates.slice(0, 3).map((doc) => doc.number).join(", ");
    const more = duplicates.length > 3 ? ` and ${duplicates.length - 3} more` : "";
    warnings.push({
      kind: "duplicate",
      message: `Possible duplicate: ${numbers}${more} ${duplicates.length === 1 ? "has" : "have"} the same client (${draft.clientName.trim()}) and total of AED ${formatAmount(amount)} as this ${kind}.`,
    });
  }
  // A small, robust baseline: at least three earlier same-kind documents, then >2× their median.
  if (history.length >= 3) {
    const amounts = history.map(totalOf).sort((a, b) => a - b);
    const middle = Math.floor(amounts.length / 2);
    const upper = BigInt(amounts[middle] ?? 0);
    const twiceMedian = amounts.length % 2 === 0
      ? upper + BigInt(amounts[middle - 1] ?? 0)
      : upper * 2n;
    if (twiceMedian > 0n && BigInt(amount) > twiceMedian) {
      const median = Number((twiceMedian + 1n) / 2n);
      warnings.push({
        kind: "high_amount",
        message: `Unusually high amount: AED ${formatAmount(amount)} is more than twice the median total of AED ${formatAmount(median)} across ${history.length} earlier ${kind}s for ${draft.clientName.trim()}. This compares document totals after VAT and advances.`,
      });
    }
  }
  return warnings;
}