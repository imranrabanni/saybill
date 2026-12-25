// Guests: everything is kept in this browser (localStorage). Signed in: the account's records are
// loaded before the page shows, read from memory, and written to the database (account-data.ts).
// Only call these in the browser.
import { addDays, isIsoDate, todayIso } from "./dates";
import {
  formatNumber,
  invoiceFromQuote,
  isTrn,
  normalizeTrn,
  taxIdIssues,
  type Business,
  type DocKind,
  type Draft,
  type SavedDoc,
} from "./document";

const KEYS = {
  business: "saybill.business",
  data: "saybill.data",
  draft: "saybill.draft",
  links: "saybill.links",
};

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

/** null means guest: read and write this browser. */
export function setAccount(next: Account | null) {
  account = next;
  writes = [];
}

export const accountId = () => account?.userId ?? null;

/** Resolves once everything written so far is really saved (at once for guests). */
export async function committed(): Promise<void> {
  const current = writes;
  writes = [];
  await Promise.all(current);
}

export const saveFailedMessage = () =>
  account
    ? "That couldn't be saved to your account. Check your connection and try again."
    : "This browser couldn't save it. Its storage may be full or blocked.";

/** A new account starts blank: the made-up sample details are for guests only. */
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

/** Made-up details, shown until the owner enters their own. */
export const SAMPLE_BUSINESS: Business = {
  name: "Desert Palm Services (Sample)",
  address: "Office 12, Sample Building\nAl Quoz, Dubai, UAE",
  phone: "+971 50 000 0000",
  email: "hello@desertpalm.example",
  trn: "100000000000003",
  logo: "",
  bankName: "Sample Bank of the Gulf",
  accountTitle: "Desert Palm Services (Sample)",
  accountNumber: "0000123456789",
  iban: "AE00 0000 0000 0000 0000 000",
  swift: "SAMPAEXX",
};

export function usesSampleDetails(business: Business): boolean {
  return (["name", "phone", "trn", "accountNumber", "iban"] as const).some(
    (key) => business[key] === SAMPLE_BUSINESS[key],
  );
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function read<T>(slot: Slot, fallback: T): T {
  if (account) return account.records[slot] as T;
  return readLocal(KEYS[slot], fallback);
}

/** Throws when the browser refuses to store (full or blocked). Account writes: see committed(). */
function write(slot: Slot, value: unknown) {
  const owner = account;
  if (!owner) {
    localStorage.setItem(KEYS[slot], JSON.stringify(value));
    return;
  }
  const previous = owner.records;
  const next = { ...previous, [slot]: value } as AccountRecords;
  owner.records = next;
  // One at a time, so a change never reaches the database before the record it changes.
  const saved = queue.then(() => owner.persist(next, previous)).catch(async (error: unknown) => {
    // Show what the database really holds, so trying again uses the right numbers.
    owner.records = await owner.reload().catch(() => previous);
    throw error;
  });
  queue = saved.catch(() => undefined);
  saved.catch(() => undefined);
  writes.push(saved);
}

export function loadBusiness(): Business {
  if (account) return { ...BLANK_BUSINESS, ...account.records.business };
  addSampleDocuments();
  return { ...SAMPLE_BUSINESS, ...read<Partial<Business>>("business", {}) };
}

export const saveBusiness = (business: Business) => write("business", business);

export interface StoredDraft {
  text: string;
  draft: Draft | null;
}

// Unsaved work stays in this browser, kept apart for each account.
const draftKey = () => (account ? `${KEYS.draft}.${account.userId}` : KEYS.draft);

export const loadDraft = () => readLocal<StoredDraft>(draftKey(), { text: "", draft: null });

export const clearDraft = () => localStorage.removeItem(draftKey());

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

export interface Data {
  counters: Record<DocKind, number>;
  documents: StoredDoc[];
  /** Each logo is stored once, however many documents use it. */
  logos: Record<string, string>;
}

function loadData(): Data {
  const data = read<Data>("data", {
    counters: { quote: 0, invoice: 0 },
    documents: [],
    logos: {},
  });
  let changed = false;
  const documents = data.documents.map((doc) => {
    // Rename only the original samples; never renumber an owner's document.
    const number =
      doc.id === "sample-invoice" && doc.number === "INV-000"
        ? "SAMPLE-INV"
        : doc.id === "sample-quote" && doc.number === "Q-000"
          ? "SAMPLE-Q"
          : null;
    if (!number) return doc;
    changed = true;
    return { ...doc, number };
  });
  if (!changed) return data;
  const migrated = { ...data, documents };
  try {
    write("data", migrated);
  } catch {
    // The in-memory copy is still usable if browser storage is unavailable.
  }
  return migrated;
}

function hash(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return `${(h >>> 0).toString(36)}-${value.length}`;
}

function expand(doc: StoredDoc, logos: Data["logos"]): SavedDoc {
  const { logoId, ...business } = doc.business;
  return { ...doc, business: { ...business, logo: logos[logoId] ?? "" } };
}

/** Made-up documents. Their labels do not consume the owner's document numbers. */
function sampleDocuments(today: string): StoredDoc[] {
  const { logo: _logo, ...business } = SAMPLE_BUSINESS;
  const shared = {
    clientAddress: "",
    reference: "",
    scope: "",
    vatEnabled: true,
    advance: "",
    notes: [],
    business: { ...business, logoId: "" },
  };
  const item = (description: string, quantity: string, unitPrice: string) => ({
    id: "sample-item",
    code: "",
    description,
    quantity,
    unitPrice,
  });
  return [
    {
      ...shared,
      id: "sample-invoice",
      kind: "invoice",
      number: "SAMPLE-INV",
      clientName: "Palm Grove Cafe (Sample)",
      clientContact: "Sara",
      clientEmail: "accounts@palmgrove.example",
      issueDate: addDays(today, -30),
      dueDate: addDays(today, -16),
      items: [item("Room painting", "2", "500")],
    },
    {
      ...shared,
      id: "sample-quote",
      kind: "quote",
      number: "SAMPLE-Q",
      clientName: "Marina Dental Clinic (Sample)",
      clientContact: "",
      clientEmail: "",
      issueDate: today,
      dueDate: addDays(today, 14),
      items: [item("AC servicing", "3", "250")],
    },
  ];
}

/** On a first visit only: nothing is added once the owner has saved anything. */
function addSampleDocuments() {
  if (account) return;
  try {
    if (localStorage.getItem(KEYS.data) !== null) return;
    if (localStorage.getItem(KEYS.business) !== null) return;
    write("data", {
      counters: { quote: 0, invoice: 0 },
      documents: sampleDocuments(todayIso()),
      logos: {},
    } satisfies Data);
  } catch {
    // Storage is blocked or full: the app works without the samples.
  }
}

/** Newest first. */
export function listDocuments(): SavedDoc[] {
  addSampleDocuments();
  const data = loadData();
  return data.documents.map((doc) => expand(doc, data.logos)).reverse();
}

export function getDocument(id: string): SavedDoc | null {
  return listDocuments().find((doc) => doc.id === id) ?? null;
}

export function saveDocument(
  kind: DocKind,
  draft: Draft,
  business: Business,
  links: Pick<SavedDoc, "quoteId" | "clientTrn" | "supplyDate"> = {},
): SavedDoc {
  const identifierIssue = [
    ...taxIdIssues(draft.clientTrn ?? "", draft.clientTin ?? ""),
    ...taxIdIssues(business.trn, business.tin ?? ""),
  ][0];
  if (identifierIssue) throw new Error(identifierIssue.message);
  const data = loadData();
  const sequence = data.counters[kind] + 1;
  const { logo, ...details } = business;
  const logoId = logo ? hash(logo) : "";
  const doc: StoredDoc = {
    ...draft,
    ...links,
    notes: [],
    id: `${kind}-${sequence}`,
    kind,
    number: formatNumber(kind, sequence),
    business: { ...details, logoId },
  };
  write("data", {
    counters: { ...data.counters, [kind]: sequence },
    documents: [...data.documents, doc],
    logos: logo ? { ...data.logos, [logoId]: logo } : data.logos,
  } satisfies Data);
  return expand(doc, { [logoId]: logo });
}

export function setPaid(id: string, paid: boolean) {
  const data = loadData();
  write("data", {
    ...data,
    documents: data.documents.map((doc) => (doc.id === id ? { ...doc, paid } : doc)),
  } satisfies Data);
}

export function invoiceForQuote(quoteId: string): SavedDoc | null {
  return listDocuments().find((doc) => doc.quoteId === quoteId) ?? null;
}

/** Turns a quote into a Tax Invoice. A quote already approved returns its existing invoice. */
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
  if (!isTrn(business.trn)) throw new Error("A 15-digit business TRN is required");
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

/** A document's online link. `key` is what allows this browser to switch it off. */
export interface ShareLink {
  token: string;
  key: string;
}

const loadShareLinks = () => read<Record<string, ShareLink>>("links", {});

export const loadShareLink = (docId: string) => loadShareLinks()[docId] ?? null;

export const saveShareLink = (docId: string, link: ShareLink) =>
  write("links", { ...loadShareLinks(), [docId]: link });

export function removeShareLink(docId: string) {
  const { [docId]: _removed, ...rest } = loadShareLinks();
  write("links", rest);
}
