import { beforeEach, describe, expect, it } from "vitest";

import { documentTitle, draftFromExtraction, findIssues } from "@/lib/document";
import type { Extraction } from "@/lib/extraction";
import { computeTotals, formatAmount } from "@/lib/money";
import { SAMPLE_BUSINESS, saveDocument } from "@/lib/storage";

// "Painted two rooms for Sara at Blue Cafe, 500 dirhams each, due in 14 days."
const found: Extraction = {
  client_name: "Blue Cafe",
  client_contact: "Sara",
  client_address: null,
  client_email: null,
  reference: null,
  scope: null,
  items: [{ code: null, description: "Room painting", quantity: "2", unit_price: "500" }],
  due_in_days: 14,
  due_date: null,
  advance: null,
  vat_requested: null,
  prices_include_vat: false,
  foreign_currency: null,
};
const draft = draftFromExtraction(found, "2026-12-25");

describe("billing rules", () => {
  beforeEach(() => localStorage.clear());

  it("adds 5% VAT and shows two decimals", () => {
    const totals = computeTotals(draft.items, true, "");
    expect([totals.subtotal, totals.vat, totals.total].map(formatAmount)).toEqual([
      "1,000.00",
      "50.00",
      "1,050.00",
    ]);
  });

  it("leaves VAT out when switched off and takes off an advance", () => {
    expect(computeTotals(draft.items, false, "").total).toBe(100000);
    expect(computeTotals(draft.items, true, "200").total).toBe(85000);
  });

  it("works out the due date from the number of days", () => {
    expect(draft.dueDate).toBe("2027-01-08");
  });

  it("asks for a missing price or client name instead of guessing", () => {
    const incomplete = draftFromExtraction(
      {
        ...found,
        client_name: null,
        items: [{ code: null, description: "Room painting", quantity: "2", unit_price: null }],
      },
      "2026-12-25",
    );
    expect(incomplete.clientName).toBe("");
    expect(incomplete.items[0]?.unitPrice).toBe("");
    expect(findIssues(incomplete).map((issue) => issue.message)).toEqual([
      "What is the client's name?",
      'What is the price for "Room painting"?',
    ]);
  });

  it("titles invoices Tax Invoice only when a TRN is filled in", () => {
    expect(documentTitle("invoice", { trn: "" })).toBe("INVOICE");
    expect(documentTitle("invoice", { trn: "100000000000003" })).toBe("TAX INVOICE");
    expect(documentTitle("quote", { trn: "100000000000003" })).toBe("QUOTE");
  });

  it("numbers quotes and invoices separately", () => {
    const numbers = (["quote", "invoice", "invoice", "quote"] as const).map(
      (kind) => saveDocument(kind, draft, SAMPLE_BUSINESS).number,
    );
    expect(numbers).toEqual(["Q-001", "INV-001", "INV-002", "Q-002"]);
  });
});
