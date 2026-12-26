// All money maths lives here, in whole fils (1 AED = 100 fils), so nothing drifts.
export const VAT_PERCENT = 5;

/** Turns typed or AI-returned digits (including Arabic and Urdu digits) into a plain "1234.5". */
export function normalizeNumber(input: string): string {
  let s = input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, ".")
    .replace(/\u066C/g, ",")
    .replace(/\s/g, "");
  // Only strip commas that are clearly thousands separators; "12,50" stays invalid.
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, "");
  return s;
}

function parseScaled(input: string, decimals: number): number | null {
  const s = normalizeNumber(input);
  const match = /^(\d{1,9})(?:\.(\d*))?$/.exec(s);
  if (!match) return null;
  const fraction = (match[2] ?? "").replace(/0+$/, "");
  if (fraction.length > decimals) return null; // never round what the user wrote
  return Number(match[1]) * 10 ** decimals + Number(fraction.padEnd(decimals, "0") || "0");
}

/** Amount in fils, or null when empty or not a valid amount. */
export const parseAmount = (input: string) => parseScaled(input, 2);

/** Quantity in thousandths, or null when empty, zero or invalid. */
export const parseQuantity = (input: string) => parseScaled(input, 3) || null;

/** quantity x price, rounded half up to the nearest fils. */
export function lineAmount(quantity: string, unitPrice: string): number | null {
  const q = parseQuantity(quantity);
  const p = parseAmount(unitPrice);
  if (q === null || p === null) return null;
  return Number((BigInt(q) * BigInt(p) + 500n) / 1000n);
}

const vatOf = (fils: number) => Math.floor((fils * VAT_PERCENT + 50) / 100);

export const VAT_CHOICES = ["standard", "zero", "exempt", "outOfScope"] as const;
export type VatChoice = (typeof VAT_CHOICES)[number];

export const VAT_CHOICE_LABELS: Record<VatChoice, string> = {
  standard: `VAT ${VAT_PERCENT}%`,
  zero: "Zero-rated 0%",
  exempt: "No VAT (exempt)",
  outOfScope: "Out of scope",
};

export interface PricedItem {
  quantity: string;
  unitPrice: string;
  /** The typed price already contains VAT. Missing (older documents) means it doesn't. */
  vatInclusive?: boolean;
  /** Missing means 5%. Documents saved before this choice go through document.ts `linesOf`. */
  vat?: VatChoice;
}

/** VAT is worked out on 5% lines only. */
export const isStandard = (item: Pick<PricedItem, "vat">) => (item.vat ?? "standard") === "standard";

/** The part of a VAT-inclusive amount that isn't VAT: amount / 1.05, to the nearest fils. */
const withoutVat = (fils: number) =>
  Math.floor((fils * 200 + 100 + VAT_PERCENT) / (2 * (100 + VAT_PERCENT)));

/** A typed amount as the taxable amount. Only a 5% price can have VAT inside it. */
const taxable = (fils: number, item: PricedItem) =>
  isStandard(item) && item.vatInclusive ? withoutVat(fils) : fils;

/** The price for one, without VAT. */
export function netRate(item: PricedItem): number | null {
  const price = parseAmount(item.unitPrice);
  return price === null ? null : taxable(price, item);
}

/** The line amount without VAT. */
export function netAmount(item: PricedItem): number | null {
  const amount = lineAmount(item.quantity, item.unitPrice);
  return amount === null ? null : taxable(amount, item);
}

/**
 * VAT for each line, in fils; nothing unless the line is 5%. An inclusive line's VAT is what was
 * typed minus its taxable amount. Exclusive lines share the VAT on their sum: rounding leftovers
 * go to the lines that lost the most, so the lines always add up to the VAT total.
 */
export function lineVats(items: PricedItem[]): number[] {
  const amounts = items.map((item) =>
    isStandard(item) ? (lineAmount(item.quantity, item.unitPrice) ?? 0) : 0,
  );
  const vats = items.map((item, index) => {
    const amount = amounts[index] ?? 0;
    return item.vatInclusive
      ? amount - withoutVat(amount)
      : Math.floor((amount * VAT_PERCENT) / 100);
  });
  const exclusive = amounts
    .map((amount, index) => ({ amount, index, lost: (amount * VAT_PERCENT) % 100 }))
    .filter(({ index }) => !items[index]?.vatInclusive);
  const leftover =
    vatOf(exclusive.reduce((sum, line) => sum + line.amount, 0)) -
    exclusive.reduce((sum, line) => sum + (vats[line.index] ?? 0), 0);
  exclusive
    .sort((a, b) => b.lost - a.lost || a.index - b.index)
    .slice(0, leftover)
    .forEach(({ index }) => {
      vats[index] = (vats[index] ?? 0) + 1;
    });
  return vats;
}

export interface Totals {
  subtotal: number;
  vat: number;
  advance: number;
  total: number;
}

export function computeTotals(items: PricedItem[], advance: string): Totals {
  const subtotal = items.reduce((sum, item) => sum + (netAmount(item) ?? 0), 0);
  const vat = lineVats(items).reduce((sum, line) => sum + line, 0);
  const advanceFils = parseAmount(advance) ?? 0;
  return { subtotal, vat, advance: advanceFils, total: subtotal + vat - advanceFils };
}

/** 105000 -> "1,050.00" */
export function formatAmount(fils: number): string {
  const sign = fils < 0 ? "-" : "";
  const abs = Math.abs(fils);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${whole}.${String(abs % 100).padStart(2, "0")}`;
}
