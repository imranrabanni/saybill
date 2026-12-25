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

/**
 * VAT for each line, in fils. Rounding leftovers go to the lines that lost the most,
 * so the lines always add up to the VAT total.
 */
export function lineVats(items: { quantity: string; unitPrice: string }[]): number[] {
  const amounts = items.map((item) => lineAmount(item.quantity, item.unitPrice) ?? 0);
  const vats = amounts.map((amount) => Math.floor((amount * VAT_PERCENT) / 100));
  const total = vatOf(amounts.reduce((sum, amount) => sum + amount, 0));
  const leftover = total - vats.reduce((sum, vat) => sum + vat, 0);
  amounts
    .map((amount, index) => ({ index, lost: (amount * VAT_PERCENT) % 100 }))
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

export function computeTotals(
  items: { quantity: string; unitPrice: string }[],
  vatEnabled: boolean,
  advance: string,
): Totals {
  const subtotal = items.reduce(
    (sum, item) => sum + (lineAmount(item.quantity, item.unitPrice) ?? 0),
    0,
  );
  const vat = vatEnabled ? vatOf(subtotal) : 0;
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
