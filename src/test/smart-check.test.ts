import { describe, expect, it } from "vitest";

import { emptyDraft, findIssues, type DocKind, type SavedDoc } from "@/lib/document";
import { smartCheck } from "@/lib/smart-check";
import { SAMPLE_BUSINESS } from "@/lib/storage";

const draft = (price: string, clientName = "Blue Cafe") => ({
  ...emptyDraft("2026-12-25"), clientName, vatEnabled: false,
  items: [{ id: "a", code: "", description: "Painting", quantity: "1", unitPrice: price }],
});
const doc = (id: string, price: string, kind: DocKind = "invoice", client = "Blue Cafe"): SavedDoc => ({
  ...draft(price, client), id, number: id, kind, business: SAMPLE_BUSINESS,
});

describe("Smart check", () => {
  it("matches only the same client, exact total and document kind", () => {
    const history = [doc("INV-001", "100"), doc("Q-001", "100", "quote"), doc("INV-002", "100", "invoice", "Green Cafe")];
    const warnings = smartCheck("invoice", draft("100", " BLUE   CAFE "), history);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.message).toContain("INV-001");
    expect(warnings[0]?.message).toContain("AED 100.00");
    expect(warnings[0]?.message).not.toContain("Q-001");
    expect(warnings[0]?.message).not.toContain("INV-002");
    expect(smartCheck("invoice", draft("100.01"), history)).toEqual([]);
  });

  it("does not flag a quote and its converted invoice as duplicates", () => {
    const quote = doc("Q-001", "100", "quote");
    const invoice = { ...doc("INV-001", "100"), quoteId: quote.id };
    expect(smartCheck("invoice", draft("100"), [quote])).toEqual([]);
    expect(smartCheck("quote", draft("100"), [invoice])).toEqual([]);
  });

  it("requires three earlier same-client, same-kind documents for high warnings", () => {
    const history = [doc("INV-001", "100"), doc("INV-002", "110")];
    expect(smartCheck("invoice", draft("1000"), history)).toEqual([]);
    expect(smartCheck("invoice", draft("1000"), [...history, doc("Q-001", "100", "quote"), doc("INV-003", "100", "invoice", "Green Cafe")])).toEqual([]);
    const warnings = smartCheck("invoice", draft("221"), [...history, doc("INV-003", "120")]);
    expect(warnings[0]?.kind).toBe("high_amount");
    expect(warnings[0]?.message).toContain("median total of AED 110.00 across 3 earlier invoices for Blue Cafe");
    expect(smartCheck("invoice", draft("220"), [...history, doc("INV-003", "120")])).toEqual([]);
  });

  it("uses the exact median for odd and even histories rather than an outlier-sensitive average", () => {
    const history = [doc("1", "100"), doc("2", "100.01"), doc("3", "10000")];
    expect(smartCheck("quote", draft("201"), history.map((d) => ({ ...d, kind: "quote" })))[0]?.kind).toBe("high_amount");
    const even = [doc("1", "90"), doc("2", "100"), doc("3", "100.01"), doc("4", "110")];
    expect(smartCheck("invoice", draft("200.01"), even)).toEqual([]);
    expect(smartCheck("invoice", draft("200.02"), even)[0]?.kind).toBe("high_amount");
  });

  it("compares computed totals including inclusive VAT and advances", () => {
    const current = { ...draft("105"), vatEnabled: true, advance: "5", items: [{ ...draft("105").items[0]!, vatInclusive: true }] };
    expect(smartCheck("invoice", current, [doc("INV-001", "100")])[0]?.kind).toBe("duplicate");
  });

  it("ignores sample documents and their conversions once any owner document exists", () => {
    const sample = doc("sample-invoice", "100");
    const converted = { ...doc("INV-002", "100"), quoteId: "sample-quote" };
    expect(smartCheck("invoice", draft("100"), [sample])[0]?.kind).toBe("duplicate");
    expect(smartCheck("invoice", draft("100"), [sample, converted, doc("Q-001", "50", "quote", "Other Client")])).toEqual([]);
  });

  it("leaves missing client and price handling to the existing required-field checks", () => {
    const missing = draft("", "");
    expect(findIssues(missing).map((issue) => issue.field)).toEqual(["clientName", "unitPrice-a"]);
    expect(smartCheck("invoice", missing, [doc("INV-001", "0")])).toEqual([]);
  });
});