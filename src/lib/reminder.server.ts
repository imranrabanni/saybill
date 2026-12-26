import { streamResponse } from "@lovable.dev/ai-gateway";

import type { ReminderFacts } from "./reminder";

const INSTRUCTIONS = `You write the body of a short, polite payment reminder for a small business in the UAE.
You are given JSON facts. Reply with two or three plain English sentences in simple, everyday words and nothing else.

Rules:
- Include "number", "amount" and, unless it is empty, "dueDate", each copied exactly as given.
- If overdue is true, the due date has passed. Otherwise just say it is unpaid and do not mention lateness.
- If partPaid is true, "amount" is the remaining balance on the invoice, not its full total: say so.
- Say that if payment has already been made, they can ignore the message.
- Do not add anything else: no names, greeting, sign-off, links, other numbers or dates, fees, penalties, deadlines, threats, payment methods or promises.`;

export async function writeReminder(facts: ReminderFacts): Promise<string> {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
    instructions: INSTRUCTIONS,
    input: [{ role: "user", content: JSON.stringify(facts) }],
    reasoning: { effort: "low" },
  });

  let output = "";
  let completed = false;
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") output += event.delta;
    if (event.type === "response.completed") completed = true;
  }
  if (!completed) throw new Error("AI response did not complete");
  return output.trim();
}
