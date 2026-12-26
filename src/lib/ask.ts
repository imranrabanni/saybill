// "Ask your invoices": the AI only turns a question into the fixed query below.
// Every filter, sum, comparison and sentence comes from this code and the saved documents.
import { z } from "zod";

import { addDays, formatDate } from "./dates";
import {
  amountDue,
  amountReceived,
  counts,
  invoiceStatus,
  invoiceValue,
  isFullyCredited,
  matchesFilter,
  totalsOf,
  type SavedDoc,
} from "./document";
import { formatAmount, parseAmount } from "./money";
import { isEnglishText } from "./text";

export const MAX_QUESTION_LENGTH = 300;
export const MAX_CLIENT_NAMES = 200;

export const askQuerySchema = z.object({
  answerable: z.boolean(),
  want: z.enum(["total", "top_client", "top_document"]),
  documents: z.enum(["invoices", "quotes"]),
  status: z.enum(["all", "unpaid", "overdue", "paid", "open", "approved"]),
  order: z.enum(["most", "least"]),
  clients: z.array(z.object({ said: z.string(), matches: z.array(z.string()) })),
  period: z.string().nullable(),
});

export type AskQuery = z.infer<typeof askQuerySchema>;

export interface AnswerSource {
  id: string;
  number: string;
  client: string;
  date: string;
  /** The amount this document adds to the answer, in fils. */
  amount: number;
}

export interface Answer {
  text: string;
  sources: AnswerSource[];
}

export const CANNOT_ANSWER =
  "I can't answer that from your saved quotes and invoices. Try asking who owes you, what's overdue, or what you billed a client.";

const clientKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const hasWords = (name: string, wanted: string) => {
  const words = name.split(/[^a-z0-9]+/);
  const asked = wanted.split(/[^a-z0-9]+/).filter(Boolean);
  return asked.length > 0 && asked.every((word) => words.includes(word));
};

/** The saved clients a name in the question could mean. More than one means: ask. */
function findClients({ said, matches }: AskQuery["clients"][number], docs: SavedDoc[]) {
  const names = new Set(docs.map((doc) => clientKey(doc.clientName)));
  const wanted = clientKey(said);
  if (names.has(wanted)) return [wanted];
  const found = new Set(matches.map(clientKey).filter((name) => names.has(name)));
  for (const name of names) if (hasWords(name, wanted)) found.add(name);
  if (found.size === 0) {
    // "Sara" may be the contact person at a client.
    for (const doc of docs) {
      if (hasWords(clientKey(doc.clientContact), wanted)) found.add(clientKey(doc.clientName));
    }
  }
  return [...found];
}

/** Every period is the start of an issue date: "2026-12" or "2026". Null means not supported. */
function periodPrefix(period: string | null, today: string): string | null {
  if (period === null) return "";
  if (period === "this_month") return today.slice(0, 7);
  if (period === "last_month") return addDays(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  if (period === "this_year") return today.slice(0, 4);
  if (period === "last_year") return String(Number(today.slice(0, 4)) - 1);
  return /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(period) ? period : null;
}

const aed = (fils: number) => `AED ${formatAmount(fils)}`;
const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;
const list = (names: string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
const sum = (sources: AnswerSource[]) => sources.reduce((total, s) => total + s.amount, 0);

export function answerQuestion(query: AskQuery, docs: SavedDoc[], today: string): Answer {
  const reply = (text: string, sources: AnswerSource[] = []) => ({ text, sources });

  const { want, documents, status, order } = query;
  const quotes = documents === "quotes";
  const prefix = periodPrefix(query.period, today);
  const allowed = quotes ? ["all", "open", "approved"] : ["all", "unpaid", "overdue", "paid"];
  if (!query.answerable || prefix === null || !allowed.includes(status)) return reply(CANNOT_ANSWER);

  // Newest first, so each client is shown under their latest spelling.
  const displayNames = new Map<string, string>();
  for (const doc of docs) {
    const key = clientKey(doc.clientName);
    if (!displayNames.has(key)) displayNames.set(key, doc.clientName);
  }
  const display = (key: string) => displayNames.get(key) ?? key;

  const named: string[] = [];
  for (const client of query.clients) {
    const found = findClients(client, docs);
    const said = client.said.trim() && isEnglishText(client.said) ? client.said.trim() : "that client";
    if (found.length === 0) return reply(`I couldn't find any saved quotes or invoices for ${said}.`);
    if (found.length > 1) {
      return reply(
        `That could be ${found.map(display).join(" or ")}. Please ask again with the full name.`,
      );
    }
    const [key = ""] = found;
    if (!named.includes(key)) named.push(key);
  }

  const approved = new Set(docs.map((doc) => doc.quoteId));
  const owing = status === "unpaid" || status === "overdue";
  const matchesStatus = (doc: SavedDoc) => {
    if (status === "all") return true;
    if (status === "open") return !approved.has(doc.id);
    if (status === "approved") return approved.has(doc.id);
    const current = invoiceStatus(doc, today);
    // Money received counts as paid, even when a balance is left.
    if (status === "paid") return current === "Paid" || (doc.received ?? 0) > 0;
    if (status === "overdue") return current === "Overdue";
    return matchesFilter(current, "unpaid");
  };

  let advances = 0;
  // Quotes and invoices are never added together, so an approved quote counts once.
  // Drafts and cancelled quotes never count; credit notes come off what they were raised on.
  const pool = docs
    .filter((doc) => doc.kind === (quotes ? "quote" : "invoice"))
    .filter((doc) => counts(doc) && !isFullyCredited(doc))
    .filter((doc) => doc.issueDate.startsWith(prefix) && matchesStatus(doc))
    .map((doc) => {
      // Owed is what is left to pay; billed and quoted include anything paid in advance, and so
      // does paid, along with the payments received.
      const partPaid = status === "paid" && invoiceStatus(doc, today) !== "Paid";
      const amount = owing
        ? amountDue(doc)
        : partPaid
          ? totalsOf(doc).advance + amountReceived(doc)
          : invoiceValue(doc) - (doc.credited ?? 0);
      return {
        key: clientKey(doc.clientName),
        advance: owing ? 0 : Math.min(parseAmount(doc.advance) ?? 0, amount),
        source: {
          id: doc.id,
          number: doc.number,
          client: doc.clientName,
          date: doc.issueDate,
          amount,
        },
      };
    })
    .filter(({ source }) => !owing || source.amount > 0);

  // Ranking compares everyone unless the question names two or more clients.
  const restrict = named.length > 1 || (want !== "top_client" && named.length === 1);
  const chosen = restrict ? pool.filter(({ key }) => named.includes(key)) : pool;
  const sources = chosen.map(({ source }) => source);
  for (const { advance } of chosen) advances += advance;

  const month = prefix.length === 7 ? formatDate(`${prefix}-01`).slice(2) : prefix;
  const when = prefix ? ` dated in ${month}` : "";
  const adjective = status === "all" ? "" : `${status} `;
  const noun = quotes ? "quote" : "invoice";
  const client = named.length > 0 ? list(named.map(display)) : "";

  if (sources.length === 0) {
    // Say why a client's work may seem to be missing.
    const drafts =
      !quotes && docs.some((doc) => doc.kind === "invoice" && doc.status !== "issued")
        ? " Draft invoices aren't counted."
        : "";
    const where = when ? ` on ${noun}s${when}` : "";
    const forClient = client ? ` for ${client}` : "";
    if (status === "overdue") {
      return reply(`${client ? `${client} has nothing` : "Nothing is"} overdue${where}.${drafts}`);
    }
    if (status === "unpaid") {
      const nobody = named.length > 1 ? `${client} owe` : client ? `${client} owes` : "";
      return reply(`${nobody ? `${nobody} you nothing` : "Nobody owes you anything"}${where}.${drafts}`);
    }
    if (status === "paid") {
      return reply(`No payments are recorded on invoices${forClient}${where}.${drafts}`);
    }
    const quoted =
      !quotes &&
      client &&
      docs.some(
        (doc) => doc.kind === "quote" && !doc.cancelled && named.includes(clientKey(doc.clientName)),
      );
    return reply(
      `You have no ${adjective}${noun}s${forClient}${when}.${quoted ? " There is a quote, which isn't billed." : ""}${drafts}`,
    );
  }

  if (want === "total") {
    const amount = aed(sum(sources));
    const count = `${plural(sources.length, `${adjective}${noun}`)}${when}`;
    const one = named.length === 1 ? client : "";
    const lead = named.length > 1 ? `For ${client}, ` : "";
    const you = lead ? "you" : "You";
    if (quotes) {
      if (status !== "all") {
        const verb = sources.length === 1 ? "is" : "are";
        const state = status === "open" ? `${verb} still open` : `${verb === "is" ? "was" : "were"} approved`;
        const whose = one ? ` for ${one}` : "";
        const total = `${plural(sources.length, "quote")}${when}${whose} ${state}, worth ${amount}.`;
        return reply(`${lead}${total} Quotes aren't money owed.`, sources);
      }
      return reply(
        one
          ? `You quoted ${one} ${amount} across ${count}.`
          : `${lead}${you}'ve quoted ${amount} across ${count}.`,
        sources,
      );
    }
    if (status === "overdue") {
      return reply(
        one
          ? `${one} has ${amount} overdue across ${plural(sources.length, "invoice")}${when}.`
          : `${lead}${amount} is overdue across ${plural(sources.length, "invoice")}${when}.`,
        sources,
      );
    }
    if (status === "unpaid") {
      return reply(
        one
          ? `${one} owes you ${amount} across ${count}.`
          : `${lead}${you}'re owed ${amount} across ${count}.`,
        sources,
      );
    }
    const inAdvance = advances > 0 ? ` That includes ${aed(advances)} paid in advance.` : "";
    if (status === "paid") {
      const marked = `${plural(sources.length, "invoice")}${when} with payments`;
      return reply(
        one
          ? `${one} has paid ${amount} across ${marked}.`
          : `${lead}${you}'ve been paid ${amount} across ${marked}.`,
        sources,
      );
    }
    const billed = one ? `You billed ${one}` : `${lead}${you} billed`;
    return reply(`${billed} ${amount} across ${count}.${inAdvance}`, sources);
  }

  const direction = order === "most" ? -1 : 1;

  if (want === "top_document") {
    sources.sort((a, b) => direction * (a.amount - b.amount));
    const best = sources.filter((s) => s.amount === sources[0]?.amount);
    const size = order === "most" ? "biggest" : "smallest";
    const amount = aed(best[0]?.amount ?? 0);
    const whose = client ? ` for ${client}` : "";
    const text =
      best.length === 1
        ? `Your ${size} ${adjective}${noun}${whose}${when} is ${best[0]?.number}${client ? "" : ` for ${best[0]?.client}`}: ${amount}.`
        : `${list(best.map((s) => s.number))} are tied as your ${size} ${adjective}${noun}s${whose}${when}: ${amount} each.`;
    return reply(text, best);
  }

  const keys = named.length > 1 ? named : [...new Set(chosen.map(({ key }) => key))];
  const ranked = keys
    .map((key) => {
      const theirs = chosen.filter((entry) => entry.key === key).map(({ source }) => source);
      return { key, sources: theirs, amount: sum(theirs) };
    })
    .sort((a, b) => direction * (a.amount - b.amount));
  const winners = ranked.filter((entry) => entry.amount === ranked[0]?.amount);
  const who = list(winners.map((entry) => display(entry.key)));
  const amount = aed(winners[0]?.amount ?? 0);
  const rank = order === "most" ? "the most" : "the least";
  const phrase = quotes
    ? `You've quoted ${who} ${rank}`
    : status === "unpaid"
      ? `${who} ${winners.length === 1 ? "owes" : "owe"} you ${rank}`
      : status === "overdue"
        ? `${who} ${winners.length === 1 ? "has" : "have"} ${rank} overdue`
        : status === "paid"
          ? `${who} ${winners.length === 1 ? "has" : "have"} paid you ${rank}`
          : `You've billed ${who} ${rank}`;
  const rest = named.length > 1 ? ranked.filter((entry) => !winners.includes(entry)) : [];
  const compared = rest.length
    ? `, compared with ${list(rest.map((entry) => `${aed(entry.amount)} for ${display(entry.key)}`))}`
    : "";
  return reply(
    `${phrase}${when ? ` on ${noun}s${when}` : ""}: ${amount}${winners.length > 1 ? " each" : ""}${compared}.`,
    (named.length > 1 ? ranked : winners).flatMap((entry) => entry.sources),
  );
}
