import { beforeEach, describe, expect, it, vi } from "vitest";

const gateway = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => gateway);

import { answerQuestion, CANNOT_ANSWER, type AskQuery } from "@/lib/ask";
import { understandQuestion } from "@/lib/ask.server";
import { emptyDraft, type SavedDoc } from "@/lib/document";

const invoice: SavedDoc = {
  ...emptyDraft("2026-12-01"),
  id: "arabic-test-invoice",
  kind: "invoice",
  number: "INV-001",
  status: "issued",
  clientName: "Blue Cafe",
  dueDate: "2026-12-10",
  items: [{ id: "item", code: "", description: "Work", quantity: "1", unitPrice: "1000" }],
  business: {} as SavedDoc["business"],
};
const base: AskQuery = {
  answerable: true, want: "total", documents: "invoices", status: "all",
  order: "most", clients: [], period: null,
};

async function* result(query: AskQuery) {
  yield { type: "response.output_text.delta", delta: JSON.stringify(query) };
  yield { type: "response.completed" };
}

describe("Arabic question pipeline", () => {
  beforeEach(() => vi.resetAllMocks());

  it("keeps Arabic client matching in the query and answers with exact saved facts in English", async () => {
    gateway.streamResponse.mockResolvedValue(result({
      ...base, clients: [{ said: "Blue Cafe", matches: ["Blue Cafe"] }],
    }));
    const query = await understandQuestion("كم فوترت مقهى بلو؟", "2026-12-25", ["Blue Cafe"]);
    const answer = answerQuestion(query, [invoice], "2026-12-25");
    expect(answer.text).toBe("You billed Blue Cafe AED 1,050.00 across 1 invoice.");
    expect(answer.sources.map((source) => source.id)).toEqual([invoice.id]);
    expect(JSON.parse(gateway.streamResponse.mock.calls[0]?.[0].input[0].content)).toEqual({
      today: "2026-12-25", clients: ["Blue Cafe"], question: "كم فوترت مقهى بلو؟",
    });
  });

  it("does not answer owner debt or unsupported Arabic date conditions", async () => {
    for (const question of ["كم عليّ من ديون؟", "متى دفع مقهى بلو؟", "كم المتأخر هذا الأسبوع؟"]) {
      gateway.streamResponse.mockResolvedValue(result({ ...base, answerable: false }));
      const query = await understandQuestion(question, "2026-12-25", ["Blue Cafe"]);
      expect(answerQuestion(query, [invoice], "2026-12-25").text).toBe(CANNOT_ANSWER);
    }
  });
});