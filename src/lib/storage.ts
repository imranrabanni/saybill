// The signed-in account's records are loaded before the page shows, read from memory, and written
// to the database (account-data.ts). Only the unsaved draft is kept in this browser.
// Only call these in the browser.
import { isIsoDate } from "./dates";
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

export interface Data {
  counters: Record<DocKind, number>;
  documents: StoredDoc[];
  /** Each logo is stored once, however many documents use it. */
  logos: Record<string, string>;
}

const loadData = (): Data => signedIn().records.data;

function hash(value: string): string {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return `${(h >>> 0).toString(36)}-${value.length}`;
}

function expand(doc: StoredDoc, logos: Data["logos"]): SavedDoc {
  const { logoId, ...business } = doc.business;
  return { ...doc, business: { ...business, logo: logos[logoId] ?? "" } };
}

/** Newest first. */
export function listDocuments(): SavedDoc[] {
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
