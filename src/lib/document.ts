import { addDays, daysBetween, isIsoDate } from "./dates";
import type { Extraction } from "./extraction";
import { UNREADABLE } from "./media-input";
import { computeTotals, normalizeNumber, parseAmount, parseQuantity } from "./money";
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
  vatEnabled: boolean;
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
  /** Set on an invoice the owner marked as paid. */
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
}

export interface Amendment {
  date: string;
  reason: string;
  changes: string[];
}

export type InvoiceStatus = "Draft" | "Unpaid" | "Paid" | "Overdue" | "Credited";

type Priced = Pick<SavedDoc, "items" | "vatEnabled" | "advance" | "credited">;

/** What the work is worth, VAT included, before any advance or credit note. */
export function invoiceValue(doc: Priced): number {
  const { subtotal, vat } = computeTotals(doc.items, doc.vatEnabled, doc.advance);
  return subtotal + vat;
}

/** What is left to pay: the total less credit notes, never below zero. */
export function amountDue(doc: Priced): number {
  const { total } = computeTotals(doc.items, doc.vatEnabled, doc.advance);
  return Math.max(0, total - (doc.credited ?? 0));
}

export const isFullyCredited = (doc: Priced) =>
  (doc.credited ?? 0) > 0 && (doc.credited ?? 0) >= invoiceValue(doc);

/** Whether sums, reminders and checks include it: issued invoices, and quotes not cancelled. */
export const counts = (doc: Pick<SavedDoc, "kind" | "status" | "cancelled">) =>
  doc.kind === "quote" ? !doc.cancelled : doc.status === "issued";

export type InvoiceFilter = "unpaid" | "overdue" | "paid";

/** The Invoices list's chips. Unpaid includes overdue; drafts and credited show under All only. */
export function matchesFilter(status: InvoiceStatus, filter: InvoiceFilter | undefined): boolean {
  if (filter === "unpaid") return status === "Unpaid" || status === "Overdue";
  if (filter === "overdue") return status === "Overdue";
  if (filter === "paid") return status === "Paid";
  return true;
}

/** Overdue means unpaid and past the due date; on the due date itself it is still just unpaid. */
export function invoiceStatus(
  doc: Priced & Pick<SavedDoc, "paid" | "dueDate" | "status">,
  today: string,
): InvoiceStatus {
  if (doc.status !== "issued") return "Draft";
  if ((doc.credited ?? 0) > 0 && (isFullyCredited(doc) || (!doc.paid && amountDue(doc) === 0))) {
    return "Credited";
  }
  if (doc.paid) return "Paid";
  return isIsoDate(doc.dueDate) && doc.dueDate < today ? "Overdue" : "Unpaid";
}

export function emptyItem(): DraftItem {
  return {
    id: Math.random().toString(36).slice(2),
    code: "",
    description: "",
    quantity: "1",
    unitPrice: "",
    vatInclusive: false,
  };
}

export function emptyDraft(today: string): Draft {
  return {
    clientName: "",
    clientAddress: "",
    clientContact: "",
    clientEmail: "",
    reference: "",
    scope: "",
    issueDate: today,
    dueDate: "",
    items: [emptyItem()],
    vatEnabled: true,
    advance: "",
    notes: [],
  };
}

export function draftFromExtraction(found: Extraction, today: string): Draft {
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

  const items = found.items.map((item) => ({
    ...emptyItem(),
    code: text(item.code),
    description: text(item.description),
    quantity: number(item.quantity),
    unitPrice: number(item.unit_price),
    vatInclusive: item.price_includes_vat,
  }));

  return {
    ...emptyDraft(today),
    clientName: text(found.client_name),
    clientAddress: text(found.client_address),
    clientContact: text(found.client_contact),
    clientEmail: text(found.client_email),
    reference: text(found.reference),
    scope: text(found.scope),
    dueDate,
    items: items.length > 0 ? items : [emptyItem()],
    vatEnabled: found.vat_requested ?? true,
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
export function findIssues(draft: Draft): Issue[] {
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

  if (draft.items.length === 0) add("add-item", "Add at least one item.");
  if (!isIsoDate(draft.issueDate)) add("issueDate", "Choose the document date.");

  if (draft.advance.trim()) {
    if (parseAmount(draft.advance) === null) add("advance", "Check the advance amount.");
    else if (computeTotals(draft.items, draft.vatEnabled, draft.advance).total < 0) {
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

export function documentTitle(
  kind: DocKind,
  business: Pick<Business, "trn">,
): "QUOTE" | "INVOICE" | "TAX INVOICE" {
  if (kind === "quote") return "QUOTE";
  return business.trn.trim() ? "TAX INVOICE" : "INVOICE";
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

/** Why this document can't be saved with these business details, or null. */
export function businessProblem(
  business: Business,
  kind: DocKind,
  vatEnabled: boolean,
): string | null {
  if (!isBusinessReady(business)) return "Add your business name, in English, in Settings first.";
  const issue = taxIdIssues(business.trn, business.tin ?? "")[0];
  if (issue) return `Settings: ${issue.message}`;
  if (kind === "invoice" && business.trn.trim() && !vatEnabled) {
    return "Tax invoices include 5% VAT. Switch VAT on, or save as a Quote.";
  }
  return null;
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
 * A quote as a tax invoice issued today: same client, items and advance, always with VAT.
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
    // A quote without VAT had no inclusive/exclusive choice, so VAT goes on top.
    items: quote.items.map((item) =>
      quote.vatEnabled ? { ...item } : { ...item, vatInclusive: false },
    ),
    vatEnabled: true,
    advance: quote.advance,
    notes: [],
  };
}

/** Q-001, INV-001. Numbers are never reused. */
export function formatNumber(kind: DocKind, sequence: number): string {
  return `${kind === "quote" ? "Q" : "INV"}-${String(sequence).padStart(3, "0")}`;
}
