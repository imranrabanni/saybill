import { addDays, isIsoDate } from "./dates";
import type { Extraction } from "./extraction";
import { computeTotals, normalizeNumber, parseAmount, parseQuantity } from "./money";
import { ENGLISH_HINT, isEnglishText, toLatin } from "./text";

export type DocKind = "quote" | "invoice";

export interface Business {
  name: string;
  address: string;
  phone: string;
  email: string;
  trn: string;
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
}

export interface Draft {
  clientName: string;
  clientAddress: string;
  clientContact: string;
  clientEmail: string;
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
}

export function emptyItem(): DraftItem {
  return {
    id: Math.random().toString(36).slice(2),
    code: "",
    description: "",
    quantity: "1",
    unitPrice: "",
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
  const text = (value: string | null) => toLatin(value ?? "").trim();
  const number = (value: string | null) => normalizeNumber(value ?? "");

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
  if (found.prices_include_vat) {
    notes.push(
      "You said the price includes VAT. Prices here are before VAT, so check the amounts or switch VAT off.",
    );
  }

  const items = found.items.map((item) => ({
    ...emptyItem(),
    code: text(item.code),
    description: text(item.description),
    quantity: number(item.quantity),
    unitPrice: number(item.unit_price),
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

export function documentTitle(kind: DocKind, business: Pick<Business, "trn">): string {
  if (kind === "quote") return "QUOTE";
  return business.trn.trim() ? "TAX INVOICE" : "INVOICE";
}

/** Q-001, INV-001. Numbers are never reused. */
export function formatNumber(kind: DocKind, sequence: number): string {
  return `${kind === "quote" ? "Q" : "INV"}-${String(sequence).padStart(3, "0")}`;
}
