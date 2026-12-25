import { describe, expect, it } from "vitest";

import { answerQuestion, CANNOT_ANSWER, type AskQuery } from "@/lib/ask";
import { emptyDraft, type DocKind, type SavedDoc } from "@/lib/document";

const doc = (kind: DocKind, id: string, client: string, price: string): SavedDoc => ({
  ...emptyDraft("2026-12-01"),
  id,
  kind,
  number: id,
  ...(kind === "invoice" ? { status: "issued" as const } : {}),
  clientName: client,
  dueDate: "2026-12-10",
  items: [{ id: "i", code: "", description: "Work", quantity: "1", unitPrice: price }],
  business: {} as SavedDoc["business"],
});

const docs: SavedDoc[] = [
  doc("quote", "q1", "Blue Cafe", "1000"),
  { ...doc("invoice", "inv1", "Blue Cafe", "1000"), quoteId: "q1" },
  doc("invoice", "inv2", "Blue Star", "200"),
  { ...doc("invoice", "inv3", "Blue Star", "5000"), paid: true },
  doc("quote", "q2", "Blue Star", "9000"),
];

const query = (changes: Partial<AskQuery>): AskQuery => ({
  answerable: true,
  want: "total",
  documents: "invoices",
  status: "unpaid",
  order: "most",
  clients: [],
  period: null,
  ...changes,
});

const ask = (changes: Partial<AskQuery>) => answerQuestion(query(changes), docs, "2026-12-25");

describe("Ask your invoices", () => {
  it("never counts quotes as owed, or an approved quote twice", () => {
    expect(ask({ want: "top_client" }).text).toBe("Blue Cafe owes you the most: AED 1,050.00.");
    expect(ask({ status: "overdue" }).text).toBe("AED 1,260.00 is overdue across 2 invoices.");
    const billed = ask({ status: "all", clients: [{ said: "Blue Cafe", matches: [] }] });
    expect(billed.text).toBe("You billed Blue Cafe AED 1,050.00 across 1 invoice.");
    expect(billed.sources.map((s) => s.id)).toEqual(["inv1"]);
  });

  it("asks or says so instead of guessing", () => {
    expect(ask({ clients: [{ said: "Blue", matches: ["Blue Cafe"] }] }).text).toContain(
      "Please ask again with the full name",
    );
    expect(ask({ clients: [{ said: "Green Cafe", matches: [] }] }).text).toBe(
      "I couldn't find any saved quotes or invoices for Green Cafe.",
    );
    expect(ask({ answerable: false }).text).toBe(CANNOT_ANSWER);
    expect(ask({ period: "this_week" }).text).toBe(CANNOT_ANSWER);
  });
});
