// A payment reminder's facts, fixed wording and checks. The AI only words the middle paragraph.
import { z } from "zod";

import { formatDate } from "./dates";
import { invoiceStatus, type SavedDoc } from "./document";
import { computeTotals, formatAmount } from "./money";
import { isEnglishText } from "./text";

export const reminderFactsSchema = z.object({
  number: z.string().regex(/^INV-\d{3,9}$/),
  amount: z.string().regex(/^AED \d{1,3}(,\d{3}){0,5}\.\d{2}$/),
  /** Empty when the invoice has no due date. */
  dueDate: z.string().regex(/^(\d{1,2} [A-Z][a-z]{2} \d{4})?$/),
  overdue: z.boolean(),
});

export type ReminderFacts = z.infer<typeof reminderFactsSchema>;

export function reminderFacts(doc: SavedDoc, today: string): ReminderFacts {
  return {
    number: doc.number,
    amount: `AED ${formatAmount(computeTotals(doc.items, doc.vatEnabled, doc.advance).total)}`,
    dueDate: formatDate(doc.dueDate),
    overdue: invoiceStatus(doc, today) === "Overdue",
  };
}

/** Used when the AI can't be reached or its wording isn't safe to send. */
export function standardReminder({ number, amount, dueDate, overdue }: ReminderFacts): string {
  const due = dueDate ? `, ${overdue ? "which was due" : "due"} on ${dueDate},` : "";
  return `This is a friendly reminder that invoice ${number} for ${amount}${due} is still unpaid. We would be grateful if you could arrange payment. If you have already paid, please ignore this message.`;
}

/** The facts must appear exactly, with no other figure, link or blank to fill in. */
export function isSafeReminder(text: string, { number, amount, dueDate }: ReminderFacts): boolean {
  const facts = [number, amount, dueDate].filter(Boolean);
  if (!facts.every((fact) => text.includes(fact))) return false;
  const rest = facts.reduce((left, fact) => left.split(fact).join(""), text);
  return text.length <= 600 && isEnglishText(text) && !/\d|%|@|\[|\{|<|https?:|www\./i.test(rest);
}

export const reminderMessage = (reminder: string, link: string, businessName: string) =>
  [
    "Hello,",
    "",
    reminder,
    "",
    "You can view the invoice here:",
    link,
    "",
    "Thank you,",
    businessName,
  ].join("\r\n");
