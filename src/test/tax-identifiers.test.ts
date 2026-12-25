import { beforeEach, describe, expect, it } from "vitest";

import { emptyDraft, findIssues, taxIdIssues, tinFromTrn } from "@/lib/document";
import { buildPdf } from "@/lib/pdf";
import { sharedDocumentSchema } from "@/lib/share";
import { approveQuote, getDocument, listDocuments, saveBusiness, saveDocument } from "@/lib/storage";

import { signInTestAccount, TEST_BUSINESS } from "./account";

const customerTrn = "123456789012345";
const customerTin = "9876543210";
const business = { ...TEST_BUSINESS, tin: "1000000000" };
const draft = {
  ...emptyDraft("2026-12-25"), clientName: "Blue Cafe", clientTrn: customerTrn, clientTin: customerTin,
  items: [{ id: "a", code: "", description: "Painting", quantity: "1", unitPrice: "100" }],
};

describe("optional tax identifiers", () => {
  beforeEach(() => signInTestAccount());

  it("fills TIN from a valid TRN and preserves an edited TIN", () => {
    expect(tinFromTrn(customerTrn, "", "")).toBe("1234567890");
    expect(tinFromTrn("222222222222222", customerTrn, "1234567890")).toBe("2222222222");
    expect(tinFromTrn(customerTrn, "", customerTin)).toBe(customerTin);
    expect(tinFromTrn("123", "", "")).toBe("");
  });

  it("allows blanks but asks for 15-digit TRN and 10-digit TIN", () => {
    expect(taxIdIssues("", "")).toEqual([]);
    expect(taxIdIssues(customerTrn, customerTin)).toEqual([]);
    for (const trn of ["12345678901234", "1234567890123456", "abcdefghijklmno"]) {
      expect(taxIdIssues(trn, "")[0]?.field).toBe("trn");
    }
    for (const tin of ["123456789", "12345678901", "abcdefghij"]) {
      expect(taxIdIssues("", tin)[0]?.field).toBe("tin");
    }
    expect(findIssues({ ...draft, clientTrn: "123", clientTin: "123" }).map((i) => i.field)).toEqual(["clientTrn", "clientTin"]);
    expect(() => saveDocument("quote", { ...draft, clientTin: "123" }, business)).toThrow("10-digit TIN");
  });

  it("saves both customer identifiers on new quotes and direct invoices", () => {
    for (const kind of ["quote", "invoice"] as const) {
      const saved = saveDocument(kind, draft, business);
      expect(getDocument(saved.id)).toMatchObject({ clientTrn: customerTrn, clientTin: customerTin, business: { tin: business.tin } });
    }
  });

  it("carries identifiers through approval and allows the prefilled values to be edited", () => {
    const quote = saveDocument("quote", draft, business);
    const invoice = approveQuote(quote.id, business, "2026-12-26", { clientTrn: quote.clientTrn!, supplyDate: "" });
    expect(invoice).toMatchObject({ clientTrn: customerTrn, clientTin: customerTin });
    const second = saveDocument("quote", draft, business);
    expect(approveQuote(second.id, business, "2026-12-26", { clientTrn: "", clientTin: "", supplyDate: "" })).toMatchObject({ clientTrn: "", clientTin: "" });
  });

  it("keeps all four identifiers in the shared copy and single PDF layout", () => {
    const saved = saveDocument("invoice", draft, business);
    const shared = sharedDocumentSchema.parse(saved);
    expect(shared).toMatchObject({ clientTrn: customerTrn, clientTin: customerTin, business: { trn: business.trn, tin: business.tin } });
    const pdf = buildPdf(saved).output();
    for (const value of [business.trn, business.tin, customerTrn, customerTin]) expect(pdf).toContain(value);
  });

  it("never backfills identifiers on existing saved documents", () => {
    const { clientTin: _tin, ...legacyDraft } = draft;
    const old = saveDocument("invoice", legacyDraft, TEST_BUSINESS);
    const before = JSON.stringify(listDocuments());
    saveBusiness(business);
    expect(JSON.stringify(listDocuments())).toBe(before);
    expect(getDocument(old.id)?.clientTin).toBeUndefined();
    expect(getDocument(old.id)?.business.tin).toBeUndefined();
    const shared = sharedDocumentSchema.parse(old);
    expect(shared.business.tin).toBeUndefined();
    expect(buildPdf(old).output()).not.toContain("TIN:");
  });
});