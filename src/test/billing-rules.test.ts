import { beforeEach, describe, expect, it } from "vitest";

import { documentTitle, draftFromExtraction, findIssues, printedSupplyDate } from "@/lib/document";
import type { Extraction } from "@/lib/extraction";
import { computeTotals, formatAmount, lineAmount, lineVats, netAmount, netRate } from "@/lib/money";
import { approveQuote, listDocuments, SAMPLE_BUSINESS, saveDocument } from "@/lib/storage";

// "Painted two rooms for Sara at Blue Cafe, 500 dirhams each, due in 14 days."
const found: Extraction = {
  client_name: "Blue Cafe",
  client_contact: "Sara",
  client_address: null,
  client_email: null,
  reference: null,
  scope: null,
  items: [
    {
      code: null,
      description: "Room painting",
      quantity: "2",
      unit_price: "500",
      price_includes_vat: false,
    },
  ],
  due_in_days: 14,
  due_date: null,
  advance: null,
  vat_requested: null,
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
        items: [{ ...found.items[0]!, unit_price: null }],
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

describe("approving a quote", () => {
  beforeEach(() => localStorage.clear());

  const none = { clientTrn: "", supplyDate: "" };

  it("makes a tax invoice with the next INV number, today's date and the same details", () => {
    saveDocument("invoice", draft, SAMPLE_BUSINESS);
    const quote = saveDocument("quote", draft, SAMPLE_BUSINESS);
    const invoice = approveQuote(quote.id, SAMPLE_BUSINESS, "2027-01-20", none);

    expect(invoice.number).toBe("INV-002");
    expect(invoice.quoteId).toBe(quote.id);
    expect(invoice.issueDate).toBe("2027-01-20");
    expect(invoice.dueDate).toBe("2027-02-03"); // still 14 days to pay
    expect(invoice.clientName).toBe("Blue Cafe");
    expect(invoice.items).toEqual(quote.items);
    expect(documentTitle(invoice.kind, invoice.business)).toBe("TAX INVOICE");
  });

  it("converts a quote only once", () => {
    const quote = saveDocument("quote", draft, SAMPLE_BUSINESS);
    const first = approveQuote(quote.id, SAMPLE_BUSINESS, "2027-01-20", none);
    const again = approveQuote(quote.id, SAMPLE_BUSINESS, "2027-01-21", none);

    expect(again.id).toBe(first.id);
    expect(listDocuments().filter((doc) => doc.kind === "invoice")).toHaveLength(1);
  });

  it("requires a 15-digit business TRN", () => {
    const quote = saveDocument("quote", draft, SAMPLE_BUSINESS);
    for (const trn of ["", "12345"]) {
      expect(() =>
        approveQuote(quote.id, { ...SAMPLE_BUSINESS, trn }, "2027-01-20", none),
      ).toThrow();
    }
    expect(SAMPLE_BUSINESS.trn).toMatch(/^\d{15}$/);
  });

  it("includes 5% VAT even when the quote had none", () => {
    const quote = saveDocument("quote", { ...draft, vatEnabled: false }, SAMPLE_BUSINESS);
    const invoice = approveQuote(quote.id, SAMPLE_BUSINESS, "2027-01-20", none);

    expect(computeTotals(invoice.items, invoice.vatEnabled, invoice.advance).total).toBe(105000);
  });

  it("prints the date of supply only when it differs from the issue date", () => {
    expect(printedSupplyDate({ issueDate: "2027-01-20", supplyDate: "2027-01-20" })).toBe("");
    expect(printedSupplyDate({ issueDate: "2027-01-20", supplyDate: "2027-01-15" })).toBe(
      "2027-01-15",
    );
  });

  it("shows line VAT that adds up to the VAT total", () => {
    const tenFils = { quantity: "1", unitPrice: "0.10" };
    const vats = lineVats([tenFils, tenFils, tenFils]);

    expect(vats.reduce((sum, vat) => sum + vat, 0)).toBe(
      computeTotals([tenFils, tenFils, tenFils], true, "").vat,
    );
  });
});

describe("VAT inclusive or exclusive lines", () => {
  beforeEach(() => localStorage.clear());

  const inclusive = { quantity: "1", unitPrice: "1050", vatInclusive: true };
  const exclusive = { quantity: "2", unitPrice: "500", vatInclusive: false };
  const amounts = (totals: ReturnType<typeof computeTotals>) =>
    [totals.subtotal, totals.vat, totals.total].map(formatAmount);

  it("takes the VAT out of an inclusive price", () => {
    expect(amounts(computeTotals([inclusive], true, ""))).toEqual([
      "1,000.00",
      "50.00",
      "1,050.00",
    ]);
    expect(netRate(inclusive, true)).toBe(100000);
    expect(netAmount(inclusive, true)).toBe(100000);
  });

  it("keeps the customer's total exactly as typed", () => {
    for (const unitPrice of ["0.10", "0.11", "99.99", "100", "1234.57"]) {
      const line = { quantity: "3", unitPrice, vatInclusive: true };
      expect(computeTotals([line, line], true, "").total).toBe(2 * lineAmount("3", unitPrice)!);
    }
  });

  it("mixes both kinds on one document", () => {
    expect(amounts(computeTotals([inclusive, exclusive], true, ""))).toEqual([
      "2,000.00",
      "100.00",
      "2,100.00",
    ]);
    expect(lineVats([inclusive, exclusive])).toEqual([5000, 5000]);
  });

  it("uses typed amounts when VAT is off", () => {
    expect(amounts(computeTotals([inclusive], false, ""))).toEqual([
      "1,050.00",
      "0.00",
      "1,050.00",
    ]);
  });

  it("marks a line inclusive only when the AI found that the price includes VAT", () => {
    const result = draftFromExtraction(
      { ...found, items: [{ ...found.items[0]!, price_includes_vat: true }, found.items[0]!] },
      "2026-12-25",
    );
    expect(result.items.map((item) => item.vatInclusive)).toEqual([true, false]);
  });

  it("keeps the choice when a quote is approved", () => {
    const quote = saveDocument(
      "quote",
      { ...draft, items: [{ ...draft.items[0]!, ...inclusive }] },
      SAMPLE_BUSINESS,
    );
    const invoice = approveQuote(quote.id, SAMPLE_BUSINESS, "2027-01-20", {
      clientTrn: "",
      supplyDate: "",
    });

    expect(invoice.items[0]?.vatInclusive).toBe(true);
    expect(computeTotals(invoice.items, invoice.vatEnabled, invoice.advance).total).toBe(105000);
  });

  it("keeps the totals of documents saved before this choice existed", () => {
    const old = { quantity: "1", unitPrice: "0.10" };
    expect(amounts(computeTotals([old, old, old], true, ""))).toEqual(["0.30", "0.02", "0.32"]);
  });
});
