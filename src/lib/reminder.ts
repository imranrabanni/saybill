// A payment reminder's facts, fixed wording and checks. The AI only words the middle paragraph.
import { z } from "zod";

import { formatDate } from "./dates";
import { amountDue, invoiceStatus, type SavedDoc } from "./document";
import { formatAmount } from "./money";
import { toLatin } from "./text";

export const reminderFactsSchema = z.object({
  number: z.string().regex(/^INV-\d{3,9}$/),
  amount: z.string().regex(/^AED \d{1,3}(,\d{3}){0,5}\.\d{2}$/),
  /** Empty when the invoice has no due date. */
  dueDate: z.string().regex(/^(\d{1,2} [A-Z][a-z]{2} \d{4})?$/),
  overdue: z.boolean(),
  /** Something was already paid, so the amount is what is left. */
  partPaid: z.boolean(),
});

export type ReminderFacts = z.infer<typeof reminderFactsSchema>;

export function reminderFacts(doc: SavedDoc, today: string): ReminderFacts {
  return {
    number: doc.number,
    amount: `AED ${formatAmount(amountDue(doc))}`,
    dueDate: formatDate(doc.dueDate),
    overdue: invoiceStatus(doc, today) === "Overdue",
    partPaid: (doc.received ?? 0) > 0,
  };
}

/** Used when the AI can't be reached or its wording isn't safe to send. */
export function standardReminder(facts: ReminderFacts): string {
  const { number, amount, dueDate, overdue, partPaid } = facts;
  const due = dueDate ? `, ${overdue ? "which was due" : "due"} on ${dueDate},` : "";
  const owed = partPaid
    ? `a balance of ${amount} on invoice ${number}${due}`
    : `invoice ${number} for ${amount}${due}`;
  return `This is a friendly reminder that ${owed} is still unpaid. We would be grateful if you could arrange payment. If you have already paid, please ignore this message.`;
}

// The only words AI wording may use around the facts. Anything else, such as a fee or a deadline,
// means the standard text is used instead.
const WORDS = new Set(
  `a about all already am amount an and any appreciate appreciated are arrange arranged as at attention
  balance be been but can check convenience could date dear disregard due for friendly from gentle grateful had has
  have hello hope if ignore in invoice is it its just kind kindly know let like look made may message
  much not note of on once or our outstanding paid payment please polite received remain remaining remains remind
  reminder settle settled so still thank thanks that the there this to unpaid us very was we we'd we're were
  when which will with would writing yet you you've your`.split(/\s+/),
);
const OVERDUE_WORDS = new Set(["overdue", "past", "passed"]);

/** The facts must appear exactly, with only allowed words around them. */
export function isSafeReminder(
  text: string,
  { number, amount, dueDate, overdue }: ReminderFacts,
): boolean {
  const facts = [number, amount, dueDate].filter(Boolean);
  if (text.length > 600 || !facts.every((fact) => text.includes(fact))) return false;
  const rest = toLatin(facts.reduce((left, fact) => left.split(fact).join(" "), text));
  // No other figures, symbols, links or blanks to fill in.
  if (!/^[A-Za-z\s.,;:'!?()-]*$/.test(rest)) return false;
  return (rest.toLowerCase().match(/[a-z']+/g) ?? []).every(
    (word) => WORDS.has(word) || (overdue && OVERDUE_WORDS.has(word)),
  );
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
