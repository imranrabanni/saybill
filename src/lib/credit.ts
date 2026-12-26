// Credit notes against issued invoices, in whole fils. A line can never give back more than it
// has left, so all the notes on an invoice together can never take it below zero.
import { documentTitle, linesOf, type Business, type SavedDoc, type DraftItem } from "./document";
import { ENGLISH_HINT, isEnglishText } from "./text";
import { formatAmount, lineVats, netAmount, parseAmount, parseQuantity } from "./money";

export interface CreditLine {
  itemId: string;
  description: string;
  /** Empty when credited by amount. */
  quantity: string;
  /** Without VAT. */
  net: number;
  vat: number;
}

export interface CreditNote {
  id: string;
  kind: "creditNote";
  number: string;
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  issueDate: string;
  reason: string;
  lines: CreditLine[];
  /** Without VAT: the value before this note, what it takes off and what is left. */
  originalValue: number;
  difference: number;
  correctedValue: number;
  /** VAT on the difference. */
  vat: number;
  clientName: string;
  clientAddress: string;
  clientContact: string;
  clientEmail: string;
  clientTrn?: string;
  /** Whether the invoice is a Tax Invoice. Missing on earlier notes: decided by the TRN. */
  taxInvoice?: boolean;
  /** Made once the invoice was already marked as paid, so it doesn't change what was paid. */
  afterPaid?: boolean;
  /** As on the invoice. */
  business: Business;
}

export interface CreditChoice {
  itemId: string;
  by: "quantity" | "amount";
  value: string;
}

export interface CreditableLine {
  item: DraftItem;
  /** The line's whole value and VAT, then what is still left to credit. */
  net: number;
  vat: number;
  netLeft: number;
  vatLeft: number;
  /** In thousandths. */
  quantityLeft: number;
}

type Earlier = Pick<CreditNote, "lines" | "difference">[];

type Credited = Pick<SavedDoc, "items" | "vatEnabled">;

export function creditableLines(invoice: Credited, earlier: Earlier): CreditableLine[] {
  const items = linesOf(invoice);
  const vats = lineVats(items);
  const done = earlier.flatMap((note) => note.lines);
  return items.map((item, index) => {
    const net = netAmount(item) ?? 0;
    const vat = vats[index] ?? 0;
    let netLeft = net;
    let vatLeft = vat;
    let quantityLeft = parseQuantity(item.quantity) ?? 0;
    for (const line of done.filter((other) => other.itemId === item.id)) {
      netLeft -= line.net;
      vatLeft -= line.vat;
      quantityLeft -= parseQuantity(line.quantity) ?? 0;
    }
    if (netLeft <= 0 && vatLeft <= 0) quantityLeft = 0;
    return { item, net, vat, netLeft, vatLeft, quantityLeft: Math.max(0, quantityLeft) };
  });
}

/** `whole * part / of`, rounded half up. */
const share = (whole: number, part: number, of: number) =>
  Number((BigInt(whole) * BigInt(part) * 2n + BigInt(of)) / (BigInt(of) * 2n));

/** 2500 (thousandths) -> "2.5" */
export const formatQuantity = (thousandths: number) => String(thousandths / 1000);

function creditLine(line: CreditableLine, choice: CreditChoice | "all"): CreditLine {
  const { item, net, vat, netLeft, vatLeft, quantityLeft } = line;
  const whole = parseQuantity(item.quantity) ?? 0;
  const name = `"${item.description}"`;
  const made = (quantity: string, amount: number, tax: number) => ({
    itemId: item.id,
    description: item.description,
    quantity,
    net: amount,
    vat: amount === netLeft ? vatLeft : Math.min(tax, vatLeft),
  });

  if (choice === "all") {
    const untouched = quantityLeft > 0 && netLeft === share(net, quantityLeft, whole);
    return made(untouched ? formatQuantity(quantityLeft) : "", netLeft, vatLeft);
  }
  if (choice.by === "quantity") {
    const quantity = parseQuantity(choice.value);
    if (quantity === null) throw new Error(`Enter the quantity to credit for ${name}.`);
    if (quantity > quantityLeft) {
      throw new Error(`Only ${formatQuantity(quantityLeft)} of ${name} can still be credited.`);
    }
    const amount = quantity === quantityLeft ? netLeft : Math.min(netLeft, share(net, quantity, whole));
    return made(formatQuantity(quantity), amount, share(vat, quantity, whole));
  }
  const amount = parseAmount(choice.value);
  if (!amount) throw new Error(`Enter the amount to credit for ${name}.`);
  if (amount > netLeft) {
    throw new Error(`Only AED ${formatAmount(netLeft)} (before VAT) of ${name} can still be credited.`);
  }
  return made("", amount, share(vat, amount, net));
}

/** The lines and figures of the next credit note, or an Error saying what to change. */
export function planCredit(invoice: Credited, earlier: Earlier, choices: "full" | CreditChoice[]) {
  // A line named twice would be measured against what is left twice.
  if (choices !== "full" && new Set(choices.map((c) => c.itemId)).size !== choices.length) {
    throw new Error("Each line can only be credited once on a credit note.");
  }
  const available = creditableLines(invoice, earlier).filter(
    (line) => line.netLeft > 0 || line.vatLeft > 0,
  );
  if (available.length === 0) throw new Error("This invoice has already been credited in full.");
  const lines =
    choices === "full"
      ? available.map((line) => creditLine(line, "all"))
      : choices.map((choice) => {
          const line = available.find((other) => other.item.id === choice.itemId);
          if (!line) throw new Error("That line has already been credited in full.");
          return creditLine(line, choice);
        });
  if (lines.length === 0) throw new Error("Choose at least one line to credit.");

  const value = linesOf(invoice).reduce((sum, item) => sum + (netAmount(item) ?? 0), 0);
  const originalValue = value - earlier.reduce((sum, note) => sum + note.difference, 0);
  const difference = lines.reduce((sum, line) => sum + line.net, 0);
  return {
    lines,
    originalValue,
    difference,
    correctedValue: originalValue - difference,
    vat: lines.reduce((sum, line) => sum + line.vat, 0),
  };
}

type CreditedInvoice<B> = Credited &
  Pick<
    SavedDoc,
    | "id"
    | "number"
    | "issueDate"
    | "clientName"
    | "clientAddress"
    | "clientContact"
    | "clientEmail"
    | "clientTrn"
    | "paid"
  > & { business: B };

/** The next credit note on an invoice, every figure worked out from the invoice itself. */
export function buildCreditNote<B extends { name: string; trn: string }>(
  invoice: CreditedInvoice<B>,
  earlier: Earlier,
  { reason, choices, today }: { reason: string; choices: "full" | CreditChoice[]; today: string },
): Omit<CreditNote, "business"> & { business: B } {
  if (!reason.trim()) throw new Error("Give the reason for the credit note.");
  if (!isEnglishText(reason)) throw new Error(ENGLISH_HINT);
  const nth = earlier.length + 1;
  return {
    ...planCredit(invoice, earlier, choices),
    id: `credit-${invoice.id.split("-")[1]}-${nth}`,
    kind: "creditNote",
    number: creditNoteNumber(invoice.business.name, invoice.number, nth),
    invoiceId: invoice.id,
    invoiceNumber: invoice.number,
    invoiceDate: invoice.issueDate,
    taxInvoice: documentTitle({ ...invoice, kind: "invoice" }) === "TAX INVOICE",
    ...(invoice.paid ? { afterPaid: true } : {}),
    issueDate: today,
    reason: reason.trim(),
    clientName: invoice.clientName,
    clientAddress: invoice.clientAddress,
    clientContact: invoice.clientContact,
    clientEmail: invoice.clientEmail,
    ...(invoice.clientTrn ? { clientTrn: invoice.clientTrn } : {}),
    business: invoice.business,
  };
}

/** "The Bridge Hub" and INV-003: TBH-CN-003, then TBH-CN-003-2. */
export function creditNoteNumber(businessName: string, invoiceNumber: string, nth: number) {
  const initials = (businessName.match(/[A-Za-z0-9]+(?:['’][A-Za-z]+)*/g) ?? [])
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
  const digits = invoiceNumber.replace(/\D/g, "");
  return `${initials}-CN-${digits}${nth > 1 ? `-${nth}` : ""}`;
}

export const creditNoteName = (note: {
  business: Pick<Business, "trn">;
  taxInvoice?: boolean | undefined;
}) =>
  note.business.trn.trim() && note.taxInvoice !== false ? "Tax Credit Note" : "Credit Note";
