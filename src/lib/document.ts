import { addDays, daysBetween, isIsoDate } from "./dates";
import type { Extraction } from "./extraction";
import { UNREADABLE } from "./media-input";
import {
  computeTotals,
  normalizeNumber,
  parseAmount,
  parseQuantity,
  VAT_CHOICE_LABELS,
  VAT_CHOICES,
  type VatChoice,
} from "./money";
import { ENGLISH_HINT, isEnglishText, toLatin } from "./text";

export type DocKind = "quote" | "invoice";

export interface Business {
  name: string;
  address: string;
  phone: string;
  email: string;
  trn: string;
  tin?: string;
  logo: string; // PNG data URL, or empty
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  iban: string;
  swift: string;
}

export interface DraftItem {
  id: string;
  code: string;
  description: string;
  quantity: string;
  unitPrice: string;
  /** The unit price already contains VAT. Missing on older documents: exclusive. */
  vatInclusive?: boolean;
  /** The line's VAT treatment. Missing on documents saved before the choice existed. */
  vat?: VatChoice;
}

export interface Draft {
  clientName: string;
  clientAddress: string;
  clientContact: string;
  clientEmail: string;
  clientTrn?: string;
  clientTin?: string;
  reference: string;
  scope: string;
  issueDate: string;
  dueDate: string;
  items: DraftItem[];
  /** DEPRECATED: the old document-wide VAT switch, only on documents saved with it. */
  vatEnabled?: boolean;
  advance: string;
  /** Things the user should double check, shown above the preview. */
  notes: string[];
}

export interface SavedDoc extends Draft {
  id: string;
  kind: DocKind;
  number: string;
  /** Business details as they were when saved, so later changes don't rewrite old documents. */
  business: Business;
  /** Set on a Tax Invoice made by approving a quote. */
  quoteId?: string;
  supplyDate?: string;
  /** Set on an invoice marked as paid without a payment record (as before payments existed). */
  paid?: boolean;
  /** Invoices only: a draft can be amended, an issued invoice never. */
  status?: "draft" | "issued";
  /** Quotes only. */
  cancelled?: boolean;
  amendments?: Amendment[];
  /** Set on an additional invoice: the issued invoice it adds to. */
  additionalTo?: string;
  originalNumber?: string;
  /** Fils taken off by credit notes, VAT included. Worked out when read, never stored. */
  credited?: number;
  /** The part of `credited` added after the invoice was marked as paid. */
  creditedAfterPaid?: number;
  /** Fils of recorded payments. Worked out when read, never stored. */
  received?: number;
  /** The payment records, oldest first. Only on the owner's own screens. */
  payments?: Payment[];
}

export const PAYMENT_METHODS = ["bank_transfer", "cash", "cheque", "card", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  bank_transfer: "Bank transfer",
  cash: "Cash",
  cheque: "Cheque",
  card: "Card",
  other: "Other",
};

export interface Payment {
  id: string;
  invoiceId: string;
  date: string;
  /** Fils. */
  amount: number;
  method: PaymentMethod;
  note: string;
  /** Recorded by "Mark as paid", so "Mark as unpaid" removes it. */
  marked: boolean;
}

export interface Amendment {
  date: string;
  reason: string;
  changes: string[];
}

export type InvoiceStatus = "Draft" | "Unpaid" | "Part paid" | "Paid" | "Overdue" | "Credited";

/** A line's VAT choice; documents saved before it existed take it from their VAT switch. */
export const lineVatChoice = (item: DraftItem, vatEnabled?: boolean): VatChoice =>
  item.vat ?? (vatEnabled === false ? "exempt" : "standard");

type Lines = Pick<Draft, "items" | "vatEnabled">;

/** The lines with their VAT choice filled in: what every sum and layout works from. */
export const linesOf = (doc: Lines): (DraftItem & { vat: VatChoice })[] =>
  doc.items.map((item) => ({ ...item, vat: lineVatChoice(item, doc.vatEnabled) }));

export const totalsOf = (doc: Lines & Pick<Draft, "advance">) =>
  computeTotals(linesOf(doc), doc.advance);

/** VAT can only be charged, at 5% or 0%, by a business with a TRN. */
export const hasTrn = (business: Pick<Business, "trn">) => isTrn(business.trn);

const isTaxed = (vat: VatChoice) => vat === "standard" || vat === "zero";

/** Whether any line is VAT 5% or Zero-rated 0%. */
export const chargesVat = (doc: Lines) => linesOf(doc).some((line) => isTaxed(line.vat));

/** The choices a line can be given. */
export const vatChoicesFor = (taxRegistered: boolean): readonly VatChoice[] =>
  taxRegistered ? VAT_CHOICES : VAT_CHOICES.filter((choice) => !isTaxed(choice));

export const VAT_HINT = "Add your TRN in Settings to turn VAT on.";

export const VAT_NEEDS_TRN =
  "VAT 5% and Zero-rated 0% need your business TRN. Add it in Settings, or change those lines to No VAT (exempt) or Out of scope.";

type Priced = Pick<
  SavedDoc,
  "items" | "vatEnabled" | "advance" | "credited" | "creditedAfterPaid" | "received" | "paid"
>;

/** What the work is worth, VAT included, before any advance or credit note. */
export function invoiceValue(doc: Priced): number {
  const { subtotal, vat } = totalsOf(doc);
  return subtotal + vat;
}

/** The total less credit notes and payments received, never below zero. */
const balance = (doc: Priced) =>
  Math.max(0, totalsOf(doc).total - (doc.credited ?? 0) - (doc.received ?? 0));

/** What is left to pay. Nothing once marked as paid. */
export const amountDue = (doc: Priced) => (doc.paid ? 0 : balance(doc));

/**
 * Payments received. An invoice marked paid without a record counts as paid in full; a credit
 * note made afterwards is owed back to the client and doesn't shrink what they paid.
 */
export function amountReceived(doc: Priced): number {
  const received = doc.received ?? 0;
  if (!doc.paid) return received;
  const before = (doc.credited ?? 0) - (doc.creditedAfterPaid ?? 0);
  return Math.max(received, totalsOf(doc).total - before);
}

export const isFullyCredited = (doc: Priced) =>
  (doc.credited ?? 0) > 0 && (doc.credited ?? 0) >= invoiceValue(doc);

/** Whether sums, reminders and checks include it: issued invoices, and quotes not cancelled. */
export const counts = (doc: Pick<SavedDoc, "kind" | "status" | "cancelled">) =>
  doc.kind === "quote" ? !doc.cancelled : doc.status === "issued";

export type InvoiceFilter = "unpaid" | "overdue" | "paid";

/**
 * The Invoices list's chips. Unpaid includes part paid and overdue; drafts and credited show
 * under All only.
 */
export function matchesFilter(status: InvoiceStatus, filter: InvoiceFilter | undefined): boolean {
  if (filter === "unpaid") {
    return status === "Unpaid" || status === "Part paid" || status === "Overdue";
  }
  if (filter === "overdue") return status === "Overdue";
  if (filter === "paid") return status === "Paid";
  return true;
}

/**
 * Overdue means a balance is left past the due date; on the due date itself it is still just
 * unpaid or part paid.
 */
export function invoiceStatus(
  doc: Priced & Pick<SavedDoc, "dueDate" | "status">,
  today: string,
): InvoiceStatus {
  if (doc.status !== "issued") return "Draft";
  const received = doc.received ?? 0;
  if (
    (doc.credited ?? 0) > 0 &&
    (isFullyCredited(doc) || (!doc.paid && received === 0 && balance(doc) === 0))
  ) {
    return "Credited";
  }
  if (doc.paid || (received > 0 && balance(doc) === 0)) return "Paid";
  if (isIsoDate(doc.dueDate) && doc.dueDate < today) return "Overdue";
  return received > 0 ? "Part paid" : "Unpaid";
}

export function emptyItem(taxRegistered = true): DraftItem {
  return {
    id: Math.random().toString(36).slice(2),
    code: "",
    description: "",
    quantity: "1",
    unitPrice: "",
    vatInclusive: false,
    vat: taxRegistered ? "standard" : "exempt",
  };
}

export function emptyDraft(today: string, taxRegistered = true): Draft {
  return {
    clientName: "",
    clientAddress: "",
    clientContact: "",
    clientEmail: "",
    reference: "",
    scope: "",
    issueDate: today,
    dueDate: "",
    items: [emptyItem(taxRegistered)],
    advance: "",
    notes: [],
  };
}

export function draftFromExtraction(
  found: Extraction,
  today: string,
  taxRegistered = true,
): Draft {
  // Anything resting on an unreadable part is left empty, so it gets asked for.
  const known = (value: string | null) => (value?.includes(UNREADABLE) ? "" : (value ?? ""));
  const text = (value: string | null) => toLatin(known(value)).trim();
  const number = (value: string | null) => normalizeNumber(known(value));

  let dueDate = "";
  if (found.due_in_days !== null && found.due_in_days >= 0 && found.due_in_days <= 3650) {
    dueDate = addDays(today, found.due_in_days);
  } else if (found.due_date && isIsoDate(found.due_date)) {
    dueDate = found.due_date;
  }

  const notes: string[] = [];
  if (found.foreign_currency) {
    notes.push(
      `A price was given in ${found.foreign_currency}. Enter it in AED; nothing was converted.`,
    );
  }

  // Without a TRN nothing said or photographed can add VAT: the typed prices stand as they are.
  if (
    !taxRegistered &&
    found.items.some(
      (item) =>
        item.price_includes_vat || (item.vat_treatment && isTaxed(item.vat_treatment)),
    )
  ) {
    notes.push(`VAT was mentioned, but none is added without a TRN. Check each price. ${VAT_HINT}`);
  }

  const items = found.items.map((item): DraftItem => {
    const said = item.vat_treatment ?? "standard";
    const vat = taxRegistered ? said : said === "outOfScope" ? said : "exempt";
    return {
      ...emptyItem(taxRegistered),
      code: text(item.code),
      description: text(item.description),
      quantity: number(item.quantity),
      unitPrice: number(item.unit_price),
      vat,
      vatInclusive: vat === "standard" && item.price_includes_vat,
    };
  });

  return {
    ...emptyDraft(today, taxRegistered),
    clientName: text(found.client_name),
    clientAddress: text(found.client_address),
    clientContact: text(found.client_contact),
    clientEmail: text(found.client_email),
    reference: text(found.reference),
    scope: text(found.scope),
    dueDate,
    items: items.length > 0 ? items : [emptyItem(taxRegistered)],
    advance: number(found.advance),
    notes,
  };
}

export interface Issue {
  /** id of the form field to focus */
  field: string;
  message: string;
}

/** Everything that must be fixed before a document can be saved. */
export function findIssues(draft: Draft, taxRegistered = true): Issue[] {
  const issues: Issue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });

  if (!draft.clientName.trim()) add("clientName", "What is the client's name?");
  for (const issue of taxIdIssues(draft.clientTrn ?? "", draft.clientTin ?? "")) {
    add(issue.field === "trn" ? "clientTrn" : "clientTin", issue.message);
  }

  draft.items.forEach((item, index) => {
    const label = item.description.trim() || `item ${index + 1}`;
    if (!item.description.trim()) {
      add(`description-${item.id}`, `What is item ${index + 1}?`);
    }
    if (!item.quantity.trim()) add(`quantity-${item.id}`, `How many for "${label}"?`);
    else if (parseQuantity(item.quantity) === null) {
      add(`quantity-${item.id}`, `Check the quantity for "${label}".`);
    }
    if (!item.unitPrice.trim()) add(`unitPrice-${item.id}`, `What is the price for "${label}"?`);
    else if (parseAmount(item.unitPrice) === null) {
      add(`unitPrice-${item.id}`, `Check the price for "${label}" (up to 2 decimals).`);
    }
  });

  if (!taxRegistered) {
    linesOf(draft).forEach((item, index) => {
      if (!isTaxed(item.vat)) return;
      const label = item.description.trim() || `item ${index + 1}`;
      add(
        `vat-choice-${item.id}`,
        `"${label}" has ${VAT_CHOICE_LABELS[item.vat]}. Add your TRN in Settings, or change its VAT choice.`,
      );
    });
  }

  if (draft.items.length === 0) add("add-item", "Add at least one item.");
  if (!isIsoDate(draft.issueDate)) add("issueDate", "Choose the document date.");

  if (draft.advance.trim()) {
    if (parseAmount(draft.advance) === null) add("advance", "Check the advance amount.");
    else if (totalsOf(draft).total < 0) {
      add("advance", "The advance is more than the total.");
    }
  }

  const textFields: [string, string][] = [
    ["clientName", draft.clientName],
    ["clientAddress", draft.clientAddress],
    ["clientContact", draft.clientContact],
    ["clientEmail", draft.clientEmail],
    ["reference", draft.reference],
    ["scope", draft.scope],
    ...draft.items.flatMap((item): [string, string][] => [
      [`code-${item.id}`, item.code],
      [`description-${item.id}`, item.description],
    ]),
  ];
  for (const [field, value] of textFields) {
    if (!isEnglishText(value)) add(field, ENGLISH_HINT);
  }

  return issues;
}

export interface Titled {
  kind: DocKind;
  /** Shared copies are read back with optional fields that may be undefined. */
  items: readonly { vat?: VatChoice | undefined }[];
  business: Pick<Business, "trn">;
}

/**
 * With a TRN, any 5% or zero-rated line makes it a Tax Invoice. Documents saved before lines had
 * a VAT choice keep the title they had.
 */
export function documentTitle(doc: Titled): "QUOTE" | "INVOICE" | "TAX INVOICE" {
  if (doc.kind === "quote") return "QUOTE";
  if (!doc.business.trn.trim()) return "INVOICE";
  const earlier = doc.items.every((item) => item.vat === undefined);
  const taxed = doc.items.some((item) => item.vat === "standard" || item.vat === "zero");
  return earlier || taxed ? "TAX INVOICE" : "INVOICE";
}

/** A UAE TRN is 15 digits; spaces and dashes are ignored. */
export const normalizeTrn = (input: string) => normalizeNumber(input).replace(/-/g, "");
export const isTrn = (input: string) => /^\d{15}$/.test(normalizeTrn(input));
export const isTin = (input: string) => /^\d{10}$/.test(normalizeTrn(input));

/** Keep an edited TIN; refresh only a blank or previously derived value. */
export function tinFromTrn(trn: string, previousTrn: string, tin: string): string {
  const previous = isTrn(previousTrn) ? normalizeTrn(previousTrn).slice(0, 10) : "";
  return isTrn(trn) && (!tin.trim() || normalizeTrn(tin) === previous)
    ? normalizeTrn(trn).slice(0, 10)
    : tin;
}

export function taxIdIssues(trn: string, tin: string): Issue[] {
  const issues: Issue[] = [];
  if (trn.trim() && !isTrn(trn)) issues.push({ field: "trn", message: "Enter a 15-digit TRN, or leave it blank." });
  if (tin.trim() && !isTin(tin)) issues.push({ field: "tin", message: "Enter a 10-digit TIN, or leave it blank." });
  return issues;
}

/** Why a document can't be saved with these business details, or null. */
export function businessProblem(business: Business): string | null {
  if (!isBusinessReady(business)) return "Add your business name, in English, in Settings first.";
  const issue = taxIdIssues(business.trn, business.tin ?? "")[0];
  return issue ? `Settings: ${issue.message}` : null;
}

/** The date of supply is printed only when it differs from the issue date. */
export function printedSupplyDate(doc: Pick<SavedDoc, "issueDate" | "supplyDate">): string {
  return doc.supplyDate && doc.supplyDate !== doc.issueDate ? doc.supplyDate : "";
}

/** The business name is required and, like all printed text, must be in English. */
export function isBusinessReady(business: Business): boolean {
  const printed = Object.entries(business).filter(([key]) => key !== "logo");
  return business.name.trim() !== "" && printed.every(([, value]) => isEnglishText(value ?? ""));
}

/**
 * A quote as an invoice issued today: same client, items, VAT choices and advance.
 * The quote's number of days to pay now counts from today.
 */
export function invoiceFromQuote(quote: Draft, today: string): Draft {
  const days = isIsoDate(quote.dueDate) ? daysBetween(quote.issueDate, quote.dueDate) : -1;
  return {
    clientName: quote.clientName,
    clientAddress: quote.clientAddress,
    clientContact: quote.clientContact,
    clientEmail: quote.clientEmail,
    ...(quote.clientTrn !== undefined ? { clientTrn: quote.clientTrn } : {}),
    ...(quote.clientTin !== undefined ? { clientTin: quote.clientTin } : {}),
    reference: quote.reference,
    scope: quote.scope,
    issueDate: today,
    dueDate: days >= 0 ? addDays(today, days) : "",
    // Only a 5% line has an inclusive/exclusive choice.
    items: linesOf(quote).map((item) =>
      item.vat === "standard" ? item : { ...item, vatInclusive: false },
    ),
    advance: quote.advance,
    notes: [],
  };
}

/** Q-001, INV-001. Numbers are never reused. */
export function formatNumber(kind: DocKind, sequence: number): string {
  return `${kind === "quote" ? "Q" : "INV"}-${String(sequence).padStart(3, "0")}`;
}
