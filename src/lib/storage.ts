// The signed-in account's records are loaded before the page shows, read from memory, and written
// to the database (account-data.ts). Only the unsaved draft is kept in this browser.
// Only call these in the browser.
import { describeChanges } from "./changes";
import { buildCreditNote, type CreditChoice, type CreditNote } from "./credit";
import { isIsoDate, todayIso } from "./dates";
import {
  amountDue,
  chargesVat,
  findIssues,
  formatNumber,
  hasTrn,
  invoiceFromQuote,
  isTrn,
  linesOf,
  normalizeTrn,
  taxIdIssues,
  totalsOf,
  VAT_NEEDS_TRN,
  type Amendment,
  type Business,
  type DocKind,
  type Draft,
  type Payment,
  type PaymentMethod,
  type SavedDoc,
} from "./document";
import { formatAmount, parseAmount } from "./money";

const DRAFT_KEY = "saybill.draft";

type Slot = "business" | "data" | "links";

export interface AccountRecords {
  business: Partial<Business>;
  data: Data;
  links: Record<string, ShareLink>;
}

export interface Account {
  userId: string;
  records: AccountRecords;
  /** Writes what differs to the database; rejects when it is refused. */
  persist: (next: AccountRecords, previous: AccountRecords) => Promise<void>;
  reload: () => Promise<AccountRecords>;
}

let account: Account | null = null;
let queue: Promise<unknown> = Promise.resolve();
let writes: Promise<void>[] = [];
let pending = 0; // writes not yet saved
let revision = 0; // moves on every write
let latestRefresh = 0;
let version = 0; // moves when the database's records replace what is held
const listeners = new Set<() => void>();

/** Lets a page read again when the records held change underneath it. */
export function subscribeRecords(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const recordsVersion = () => version;

// The database returns fields in its own order, so compare with the keys sorted.
const fingerprint = (value: unknown) =>
  JSON.stringify(value, (_key, item: unknown) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
      : item,
  );

function replaceRecords(owner: Account, records: AccountRecords) {
  if (fingerprint(records) === fingerprint(owner.records)) return;
  owner.records = records;
  version++;
  listeners.forEach((listener) => listener());
}

/**
 * Reads the records again without clearing what is on screen. The result is dropped if anything
 * was written meanwhile, or the sign-in changed, so it never undoes a change being saved.
 */
export async function refreshAccount(): Promise<void> {
  const owner = account;
  if (!owner) return;
  const mine = ++latestRefresh;
  await queue;
  if (pending > 0) return; // the next page reads again
  const started = revision;
  const records = await owner.reload();
  if (account !== owner || revision !== started || mine !== latestRefresh) return;
  replaceRecords(owner, records);
}

/** null means nobody is signed in: there are no records to read or write. */
export function setAccount(next: Account | null) {
  account = next;
  writes = [];
}

export const accountId = () => account?.userId ?? null;

function signedIn(): Account {
  if (!account) throw new Error("Not signed in");
  return account;
}

/** Resolves once everything written so far is really saved. */
export async function committed(): Promise<void> {
  const current = writes;
  writes = [];
  await Promise.all(current);
}

export const saveFailedMessage = () =>
  "That couldn't be saved to your account. Check your connection and try again.";

/** What a new account starts with. */
const BLANK_BUSINESS: Business = {
  name: "",
  address: "",
  phone: "",
  email: "",
  trn: "",
  logo: "",
  bankName: "",
  accountTitle: "",
  accountNumber: "",
  iban: "",
  swift: "",
};

/** Throws when signed out. Whether the database took the change: see committed(). */
function write(slot: Slot, value: unknown) {
  const owner = signedIn();
  const previous = owner.records;
  const next = { ...previous, [slot]: value } as AccountRecords;
  owner.records = next;
  revision++;
  pending++;
  // One at a time, so a change never reaches the database before the record it changes.
  const saved = queue.then(() => owner.persist(next, previous)).catch(async (error: unknown) => {
    // Show what the database really holds, so trying again uses the right numbers.
    replaceRecords(owner, await owner.reload().catch(() => previous));
    throw error;
  }).finally(() => {
    pending--;
  });
  queue = saved.catch(() => undefined);
  saved.catch(() => undefined);
  writes.push(saved);
}

export function loadBusiness(): Business {
  return { ...BLANK_BUSINESS, ...signedIn().records.business };
}

export const saveBusiness = (business: Business) => write("business", business);

export interface StoredDraft {
  text: string;
  draft: Draft | null;
}

// Unsaved work stays in this browser, kept apart for each account.
const draftKey = () => `${DRAFT_KEY}.${signedIn().userId}`;

export function loadDraft(): StoredDraft {
  const empty: StoredDraft = { text: "", draft: null };
  try {
    const raw = localStorage.getItem(draftKey());
    return raw ? (JSON.parse(raw) as StoredDraft) : empty;
  } catch {
    return empty;
  }
}

export function clearDraft() {
  if (account) localStorage.removeItem(draftKey());
}

export function storeDraft(value: StoredDraft) {
  try {
    localStorage.setItem(draftKey(), JSON.stringify(value));
  } catch {
    // Losing the unsaved draft on reload is acceptable; saving a document reports errors.
  }
}

export interface StoredDoc extends Omit<SavedDoc, "business"> {
  business: Omit<Business, "logo"> & { logoId: string };
}

export interface StoredCreditNote extends Omit<CreditNote, "business"> {
  business: StoredDoc["business"];
}

export interface Data {
  /** The highest number ever used, so a deleted quote's number is never given out again. */
  counters: Record<DocKind, number>;
  documents: StoredDoc[];
  creditNotes: StoredCreditNote[];
  /** Oldest first. */
  payments: Payment[];
  /** Each logo is stored once, however many documents use it. */
  logos: Record<string, string>;
}

const loadData = (): Data => signedIn().records.data;

function hash(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return `${(h >>> 0).toString(36)}-${value.length}`;
}

function expand<T extends { business: StoredDoc["business"] }>(doc: T, logos: Data["logos"]) {
  const { logoId, ...business } = doc.business;
  return { ...doc, business: { ...business, logo: logos[logoId] ?? "" } };
}

/** Newest first. */
export function listDocuments(): SavedDoc[] {
  const data = loadData();
  const credited = new Map<string, number>();
  const afterPaid = new Map<string, number>();
  for (const note of data.creditNotes) {
    const value = note.difference + note.vat;
    credited.set(note.invoiceId, (credited.get(note.invoiceId) ?? 0) + value);
    if (note.afterPaid) {
      afterPaid.set(note.invoiceId, (afterPaid.get(note.invoiceId) ?? 0) + value);
    }
  }
  const payments = new Map<string, Payment[]>();
  for (const payment of data.payments) {
    payments.set(payment.invoiceId, [...(payments.get(payment.invoiceId) ?? []), payment]);
  }
  return data.documents
    .map((doc): SavedDoc => {
      const amount = credited.get(doc.id);
      const later = afterPaid.get(doc.id);
      const paid = payments.get(doc.id)?.sort((a, b) => a.date.localeCompare(b.date));
      return {
        ...expand(doc, data.logos),
        ...(amount ? { credited: amount } : {}),
        ...(later ? { creditedAfterPaid: later } : {}),
        ...(paid
          ? { payments: paid, received: paid.reduce((sum, payment) => sum + payment.amount, 0) }
          : {}),
      };
    })
    .reverse();
}

export function getDocument(id: string): SavedDoc | null {
  return listDocuments().find((doc) => doc.id === id) ?? null;
}

export function saveDocument(
  kind: DocKind,
  draft: Draft,
  business: Business,
  links: Pick<SavedDoc, "quoteId" | "clientTrn" | "supplyDate" | "additionalTo"> = {},
): SavedDoc {
  const identifierIssue = [
    ...taxIdIssues(draft.clientTrn ?? "", draft.clientTin ?? ""),
    ...taxIdIssues(business.trn, business.tin ?? ""),
  ][0];
  if (identifierIssue) throw new Error(identifierIssue.message);
  if (!hasTrn(business) && chargesVat(draft)) throw new Error(VAT_NEEDS_TRN);
  const original = links.additionalTo ? getDocument(links.additionalTo) : null;
  if (links.additionalTo && original?.status !== "issued") {
    throw new Error("Additional invoices need an issued invoice");
  }
  const data = loadData();
  const sequence = data.counters[kind] + 1;
  const { logo, ...details } = business;
  const logoId = logo ? hash(logo) : "";
  // Saved with a VAT choice on every line, in place of the old switch.
  const { vatEnabled: _switch, ...fields } = draft;
  const doc: StoredDoc = {
    ...fields,
    items: linesOf(draft),
    ...links,
    ...(original ? { originalNumber: original.number } : {}),
    ...(kind === "invoice" ? { status: "draft" as const } : {}),
    notes: [],
    id: `${kind}-${sequence}`,
    kind,
    number: formatNumber(kind, sequence),
    business: { ...details, logoId },
  };
  write("data", {
    ...data,
    counters: { ...data.counters, [kind]: sequence },
    documents: [...data.documents, doc],
    logos: logo ? { ...data.logos, [logoId]: logo } : data.logos,
  } satisfies Data);
  return expand(doc, { [logoId]: logo });
}

function replaceDocument(id: string, change: (doc: StoredDoc) => StoredDoc) {
  const data = loadData();
  write("data", {
    ...data,
    documents: data.documents.map((doc) => (doc.id === id ? change(doc) : doc)),
  } satisfies Data);
}

function issuedInvoice(id: string): SavedDoc {
  const invoice = getDocument(id);
  if (invoice?.kind !== "invoice" || invoice.status !== "issued") {
    throw new Error("Only an issued invoice can do that");
  }
  return invoice;
}

export interface PaymentInput {
  date: string;
  /** As typed. */
  amount: string;
  method: PaymentMethod;
  note: string;
}

export const MAX_PAYMENT_NOTE = 500;

/** The most a payment can be: the balance due, not counting the payment being corrected. */
export function payable(invoice: SavedDoc, editing?: Payment): number {
  const others = (invoice.received ?? 0) - (editing?.amount ?? 0);
  return Math.max(0, totalsOf(invoice).total - (invoice.credited ?? 0) - others);
}

function checkedPayment(invoice: SavedDoc, input: PaymentInput, editing?: Payment) {
  if (invoice.paid) throw new Error("This invoice is already marked as paid.");
  const amount = parseAmount(input.amount);
  if (!amount) throw new Error("Enter the amount received, up to 2 decimals.");
  if (!isIsoDate(input.date)) throw new Error("Choose the payment date.");
  const most = payable(invoice, editing);
  // A correction may always lower an amount, even if a credit note has since shrunk the balance.
  if (amount > Math.max(most, editing?.amount ?? 0)) {
    throw new Error(`A payment can't be more than the balance due, AED ${formatAmount(most)}.`);
  }
  return {
    date: input.date,
    amount,
    method: input.method,
    note: input.note.trim().slice(0, MAX_PAYMENT_NOTE),
  };
}

function writePayments(change: (payments: Payment[]) => Payment[]) {
  const data = loadData();
  write("data", { ...data, payments: change(data.payments) } satisfies Data);
}

export function recordPayment(invoiceId: string, input: PaymentInput, marked = false): Payment {
  const payment: Payment = {
    ...checkedPayment(issuedInvoice(invoiceId), input),
    id: crypto.randomUUID(),
    invoiceId,
    marked,
  };
  writePayments((payments) => [...payments, payment]);
  return payment;
}

function findPayment(id: string): Payment {
  const payment = loadData().payments.find((other) => other.id === id);
  if (!payment) throw new Error("Payment not found");
  return payment;
}

export function updatePayment(id: string, input: PaymentInput) {
  const old = findPayment(id);
  const next = { ...old, ...checkedPayment(issuedInvoice(old.invoiceId), input, old) };
  writePayments((payments) => payments.map((other) => (other.id === id ? next : other)));
}

export function deletePayment(id: string) {
  findPayment(id);
  writePayments((payments) => payments.filter((other) => other.id !== id));
}

/** Whether "Mark as unpaid" has something to undo. */
export const canUnmark = (invoice: SavedDoc) =>
  Boolean(invoice.paid) || (invoice.payments?.some((payment) => payment.marked) ?? false);

/**
 * Paid records a payment for the remaining balance. Unpaid removes what "Mark as paid" did;
 * payments entered by hand stay.
 */
export function setPaid(id: string, paid: boolean, today = todayIso()) {
  const invoice = issuedInvoice(id);
  if (!paid) {
    if (invoice.paid) replaceDocument(id, (doc) => ({ ...doc, paid: false }));
    if (invoice.payments?.some((payment) => payment.marked)) {
      writePayments((payments) =>
        payments.filter((payment) => payment.invoiceId !== id || !payment.marked),
      );
    }
    return;
  }
  const due = amountDue(invoice);
  if (due > 0) {
    recordPayment(
      id,
      { date: today, amount: (due / 100).toFixed(2), method: "other", note: "" },
      true,
    );
  } else {
    // Nothing to receive, such as an advance that covered it all.
    replaceDocument(id, (doc) => ({ ...doc, paid: true }));
  }
}

/** Why a draft can't be issued with the VAT on its lines, or null. */
export function issueProblem(invoice: SavedDoc): string | null {
  if (!chargesVat(invoice)) return null;
  if (!hasTrn(loadBusiness())) return VAT_NEEDS_TRN;
  if (!hasTrn(invoice.business)) {
    return "This draft was saved without your TRN. Amend it and save, to add your TRN, before issuing.";
  }
  return null;
}

/** A draft becomes Issued, for good. */
export function issueInvoice(id: string) {
  const invoice = getDocument(id);
  if (invoice?.kind !== "invoice") throw new Error("Invoice not found");
  if (invoice.status === "issued") return;
  const problem = issueProblem(invoice);
  if (problem) throw new Error(problem);
  replaceDocument(id, (doc) => ({ ...doc, status: "issued" }));
}

export function amendInvoice(
  id: string,
  draft: Draft,
  { reason, supplyDate, today }: { reason: string; supplyDate: string; today: string },
) {
  const invoice = getDocument(id);
  if (invoice?.kind !== "invoice") throw new Error("Invoice not found");
  if (invoice.status === "issued") throw new Error("An issued invoice can't be amended.");
  if (!reason.trim()) throw new Error("Say why you are changing it.");
  const business = loadBusiness();
  const issue = findIssues(draft, hasTrn(business))[0];
  if (issue) throw new Error(issue.message);
  const { vatEnabled: _switch, ...fields } = draft;
  const next = {
    ...fields,
    items: linesOf(draft),
    ...(isIsoDate(supplyDate) ? { supplyDate } : {}),
  };
  // A draft saved before the TRN was added takes it on once it charges VAT.
  const identifiers =
    chargesVat(draft) && !hasTrn(invoice.business)
      ? { trn: business.trn, ...(business.tin ? { tin: business.tin } : {}) }
      : null;
  const changes = [
    ...(identifiers ? [`Your business TRN added: ${identifiers.trn}`] : []),
    ...describeChanges(invoice, next),
  ];
  if (changes.length === 0) throw new Error("Nothing has changed yet.");
  const amendment: Amendment = { date: today, reason: reason.trim(), changes };
  replaceDocument(id, ({ supplyDate: _old, vatEnabled: _oldSwitch, ...doc }) => ({
    ...doc,
    ...next,
    business: { ...doc.business, ...identifiers },
    notes: [],
    amendments: [...(doc.amendments ?? []), amendment],
  }));
}

export function invoiceForQuote(quoteId: string): SavedDoc | null {
  return listDocuments().find((doc) => doc.quoteId === quoteId) ?? null;
}

/** A quote that can still be cancelled or deleted. */
function unapprovedQuote(id: string): SavedDoc {
  const quote = getDocument(id);
  if (quote?.kind !== "quote") throw new Error("Quote not found");
  if (invoiceForQuote(id)) throw new Error("An approved quote can't be cancelled or deleted.");
  return quote;
}

/** The database switches its online link off with it. */
export function cancelQuote(id: string) {
  unapprovedQuote(id);
  replaceDocument(id, (doc) => ({ ...doc, cancelled: true }));
}

/** Its number stays used. Its online link is switched off too. */
export function deleteQuote(id: string) {
  unapprovedQuote(id);
  const data = loadData();
  write("data", { ...data, documents: data.documents.filter((doc) => doc.id !== id) } satisfies Data);
}

/** Turns a quote into a draft invoice. A quote already approved returns its existing invoice. */
export function approveQuote(
  quoteId: string,
  business: Business,
  today: string,
  { clientTrn, clientTin, supplyDate }: { clientTrn: string; clientTin?: string; supplyDate: string },
): SavedDoc {
  const existing = invoiceForQuote(quoteId);
  if (existing) return existing;
  const quote = getDocument(quoteId);
  if (quote?.kind !== "quote") throw new Error("Quote not found");
  if (quote.cancelled) throw new Error("A cancelled quote can't be approved");
  if (chargesVat(quote) && !hasTrn(business)) {
    throw new Error("A 15-digit business TRN is required");
  }
  const tin = clientTin ?? quote.clientTin ?? "";
  const issue = taxIdIssues(clientTrn, tin)[0];
  if (issue) throw new Error(issue.message);

  return saveDocument(
    "invoice",
    { ...invoiceFromQuote(quote, today), clientTrn: normalizeTrn(clientTrn), clientTin: normalizeTrn(tin) },
    { ...business, trn: normalizeTrn(business.trn) },
    {
      quoteId,
      ...(isTrn(clientTrn) ? { clientTrn: normalizeTrn(clientTrn) } : {}),
      ...(isIsoDate(supplyDate) ? { supplyDate } : {}),
    },
  );
}

/** Every credit note, oldest first. */
export function listAllCreditNotes(): CreditNote[] {
  const data = loadData();
  return data.creditNotes.map((note) => expand(note, data.logos));
}

/** Oldest first. */
export function listCreditNotes(invoiceId: string): CreditNote[] {
  const data = loadData();
  return data.creditNotes
    .filter((note) => note.invoiceId === invoiceId)
    .map((note) => expand(note, data.logos));
}

export function getCreditNote(id: string): CreditNote | null {
  const data = loadData();
  const note = data.creditNotes.find((other) => other.id === id);
  return note ? expand(note, data.logos) : null;
}

/** Locked from the moment it is made. The server works the figures out again before saving. */
export function createCreditNote(
  invoiceId: string,
  input: { reason: string; choices: "full" | CreditChoice[]; today: string },
): CreditNote {
  issuedInvoice(invoiceId);
  const data = loadData();
  const stored = data.documents.find((doc) => doc.id === invoiceId);
  if (!stored) throw new Error("Invoice not found");
  const earlier = data.creditNotes.filter((note) => note.invoiceId === invoiceId);
  const note: StoredCreditNote = buildCreditNote(stored, earlier, input);
  write("data", { ...data, creditNotes: [...data.creditNotes, note] } satisfies Data);
  return expand(note, data.logos);
}

/** A document's online link. `key` is what allows its owner to switch it off. */
export interface ShareLink {
  token: string;
  key: string;
}

const loadShareLinks = () => signedIn().records.links;

export const loadShareLink = (docId: string) => loadShareLinks()[docId] ?? null;

export const saveShareLink = (docId: string, link: ShareLink) =>
  write("links", { ...loadShareLinks(), [docId]: link });

export function removeShareLink(docId: string) {
  const { [docId]: _removed, ...rest } = loadShareLinks();
  write("links", rest);
}
