// A client's Statement of Account: what was charged, credited and paid, with a running balance.
// Issued invoices only. All sums are in whole fils.
import type { CreditNote } from "./credit";
import {
  amountReceived,
  invoiceValue,
  PAYMENT_METHOD_LABELS,
  totalsOf,
  type Business,
  type SavedDoc,
} from "./document";
import { documentName } from "./share";

export interface StatementEntry {
  date: string;
  label: string;
  charge: number;
  credit: number;
  /** After this entry. */
  balance: number;
}

export interface Statement {
  kind: "statement";
  /** Names the downloaded file. */
  number: string;
  business: Business;
  client: {
    name: string;
    address: string;
    contact: string;
    email: string;
    trn: string;
    tin: string;
  };
  /** Empty means from the start, or up to the latest. */
  from: string;
  to: string;
  today: string;
  opening: number;
  entries: StatementEntry[];
  charges: number;
  credits: number;
  closing: number;
}

/** Names match however they are capitalised or spaced. */
export const statementKey = (name: string) => name.toLowerCase().replace(/\s+/g, " ").trim();

const issued = (docs: SavedDoc[]) =>
  docs.filter((doc) => doc.kind === "invoice" && doc.status === "issued");

/** Clients with an issued invoice, under their latest spelling, in name order. */
export function statementClients(docs: SavedDoc[]): { key: string; name: string }[] {
  const names = new Map<string, string>();
  // Newest first, so the first spelling seen is the latest.
  for (const doc of issued(docs)) {
    const key = statementKey(doc.clientName);
    if (!names.has(key)) names.set(key, doc.clientName.replace(/\s+/g, " ").trim());
  }
  return [...names]
    .map(([key, name]) => ({ key, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface ClientSummary {
  key: string;
  name: string;
  /** Issued invoice values before advances, credit notes or payments. */
  invoiced: number;
  /** Advances and payments, including an invoice marked as paid. */
  paid: number;
  /** The statement's closing balance; a minus sign is in the client's favour. */
  due: number;
}

/** Every named client on the account's documents, using the statement's money rules. */
export function clientSummaries(docs: SavedDoc[], notes: CreditNote[]): ClientSummary[] {
  const names = new Map<string, string>();
  for (const doc of docs) {
    const name = doc.clientName.replace(/\s+/g, " ").trim();
    if (!name) continue;
    const key = statementKey(name);
    if (!names.has(key)) names.set(key, name);
  }

  return [...names]
    .map(([key, name]) => {
      const invoices = issued(docs).filter((doc) => statementKey(doc.clientName) === key);
      const invoiceIds = new Set(invoices.map((invoice) => invoice.id));
      const invoiced = invoices.reduce((sum, invoice) => sum + invoiceValue(invoice), 0);
      const paid = invoices.reduce(
        (sum, invoice) => sum + totalsOf(invoice).advance + amountReceived(invoice),
        0,
      );
      const credited = notes
        .filter((note) => invoiceIds.has(note.invoiceId))
        .reduce((sum, note) => sum + note.difference + note.vat, 0);
      return { key, name, invoiced, paid, due: invoiced - paid - credited };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

interface Choice {
  client: string;
  from: string;
  to: string;
}

/** null when the client has no issued invoice. `docs` are newest first, as listed. */
export function buildStatement(
  docs: SavedDoc[],
  notes: CreditNote[],
  { client, from, to }: Choice,
  business: Business,
  today: string,
): Statement | null {
  const key = statementKey(client);
  const invoices = issued(docs).filter((doc) => statementKey(doc.clientName) === key);
  const latest = invoices[0];
  if (!latest) return null;

  // Within one day: invoices, then advances, credit notes and payments.
  const all: (Omit<StatementEntry, "balance"> & { order: number })[] = [];
  for (const invoice of [...invoices].reverse()) {
    const add = (order: number, date: string, label: string, charge: number, credit: number) =>
      all.push({ order, date, label, charge, credit });
    const { number, issueDate } = invoice;
    add(0, issueDate, `${documentName(invoice)} ${number}`, invoiceValue(invoice), 0);
    const { advance } = totalsOf(invoice);
    if (advance > 0) add(1, issueDate, `Advance on ${number}`, 0, advance);
    for (const note of notes.filter((other) => other.invoiceId === invoice.id)) {
      add(
        2,
        note.issueDate,
        `Credit note ${note.number} (${number})`,
        0,
        note.difference + note.vat,
      );
    }
    for (const payment of invoice.payments ?? []) {
      const method = PAYMENT_METHOD_LABELS[payment.method];
      add(3, payment.date, `Payment, ${method.toLowerCase()} (${number})`, 0, payment.amount);
    }
    // Marked as paid before payments were recorded: paid in full, on a date nobody noted.
    const unrecorded = amountReceived(invoice) - (invoice.received ?? 0);
    if (unrecorded > 0) add(3, issueDate, `Marked as paid (${number})`, 0, unrecorded);
  }
  all.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

  let balance = 0;
  let opening = 0;
  const entries: StatementEntry[] = [];
  for (const { order: _order, ...entry } of all) {
    if (to && entry.date > to) continue;
    balance += entry.charge - entry.credit;
    if (from && entry.date < from) opening = balance;
    else entries.push({ ...entry, balance });
  }
  const name = latest.clientName.replace(/\s+/g, " ").trim();
  return {
    kind: "statement",
    number: `Statement-${name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
    business,
    client: {
      name,
      address: latest.clientAddress,
      contact: latest.clientContact,
      email: latest.clientEmail,
      trn: latest.clientTrn ?? "",
      tin: latest.clientTin ?? "",
    },
    from,
    to,
    today,
    opening,
    entries,
    charges: entries.reduce((sum, entry) => sum + entry.charge, 0),
    credits: entries.reduce((sum, entry) => sum + entry.credit, 0),
    closing: balance,
  };
}
