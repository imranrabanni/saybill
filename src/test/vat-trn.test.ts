import { beforeEach, describe, expect, it } from "vitest";

import {
  documentTitle,
  draftFromExtraction,
  emptyDraft,
  findIssues,
  totalsOf,
  vatChoicesFor,
  type Business,
  type DraftItem,
} from "@/lib/document";
import type { Extraction } from "@/lib/extraction";
import type { VatChoice } from "@/lib/money";
import {
  amendInvoice,
  approveQuote,
  getDocument,
  issueInvoice,
  saveBusiness,
  saveDocument,
} from "@/lib/storage";

import { signInTestAccount, TEST_BUSINESS } from "./account";

const unregistered: Business = { ...TEST_BUSINESS, trn: "" };
const line = (vat: VatChoice): DraftItem => ({
  id: "a",
  code: "",
  description: "Painting",
  quantity: "1",
  unitPrice: "100",
  vat,
});
const draft = (vat: VatChoice) => ({
  ...emptyDraft("2026-12-25"),
  clientName: "Blue Cafe",
  items: [line(vat)],
});
const none = { clientTrn: "", supplyDate: "" };
const amend = { reason: "VAT corrected", supplyDate: "", today: "2026-12-26" };

describe("no VAT without a TRN", () => {
  beforeEach(() => signInTestAccount(undefined, unregistered));

  it("offers only exempt and out of scope, with exempt by default", () => {
    expect(vatChoicesFor(false)).toEqual(["exempt", "outOfScope"]);
    expect(emptyDraft("2026-12-25", false).items[0]?.vat).toBe("exempt");
    expect(vatChoicesFor(true)).toEqual(["standard", "zero", "exempt", "outOfScope"]);
    expect(emptyDraft("2026-12-25", true).items[0]?.vat).toBe("standard");
  });

  it("adds none from typed, spoken or photographed words, and says so", () => {
    const item = { code: null, description: "Work", quantity: "1", unit_price: "100" };
    const found: Extraction = {
      client_name: "Blue Cafe",
      client_contact: null,
      client_address: null,
      client_email: null,
      reference: null,
      scope: null,
      items: ([null, "standard", "zero", "exempt", "outOfScope"] as const).map((vat_treatment) => ({
        ...item,
        price_includes_vat: vat_treatment === "standard",
        vat_treatment,
      })),
      due_in_days: null,
      due_date: null,
      advance: null,
      foreign_currency: null,
    };
    const result = draftFromExtraction(found, "2026-12-25", false);
    expect(result.items.map((each) => each.vat)).toEqual([
      "exempt",
      "exempt",
      "exempt",
      "exempt",
      "outOfScope",
    ]);
    expect(totalsOf(result)).toMatchObject({ subtotal: 50000, vat: 0, total: 50000 });
    expect(result.notes.join(" ")).toContain("Add your TRN in Settings");
  });

  it("refuses to save 5% or 0% lines and leaves the amounts alone", () => {
    for (const vat of ["standard", "zero"] as const) {
      for (const kind of ["quote", "invoice"] as const) {
        expect(() => saveDocument(kind, draft(vat), unregistered)).toThrow("TRN");
      }
      const typed = draft(vat);
      expect(findIssues(typed, false).map((issue) => issue.field)).toEqual(["vat-choice-a"]);
      expect(totalsOf(typed).total).toBe(vat === "standard" ? 10500 : 10000);
      expect(typed.items[0]?.vat).toBe(vat);
    }
    const saved = saveDocument("invoice", draft("exempt"), unregistered);
    expect(documentTitle(saved)).toBe("INVOICE");
    expect(() => amendInvoice(saved.id, draft("standard"), amend)).toThrow("TRN");
    expect(() =>
      saveDocument("invoice", draft("standard"), unregistered, { additionalTo: saved.id }),
    ).toThrow("TRN");
  });

  it("approves an all exempt or out of scope quote as an Invoice", () => {
    for (const vat of ["exempt", "outOfScope"] as const) {
      const quote = saveDocument("quote", draft(vat), unregistered);
      const invoice = approveQuote(quote.id, unregistered, "2026-12-26", none);
      expect(documentTitle(invoice)).toBe("INVOICE");
      expect(totalsOf(invoice).total).toBe(10000);
    }
  });

  it("needs the TRN to approve a 5% or zero-rated quote", () => {
    for (const vat of ["standard", "zero"] as const) {
      const quote = saveDocument("quote", draft(vat), TEST_BUSINESS);
      expect(() => approveQuote(quote.id, unregistered, "2026-12-26", none)).toThrow("TRN");
    }
  });

  it("won't issue a VAT draft once the TRN is gone, and keeps its figures", () => {
    const saved = saveDocument("invoice", draft("standard"), TEST_BUSINESS);
    expect(() => issueInvoice(saved.id)).toThrow("TRN");
    expect(totalsOf(getDocument(saved.id)!).total).toBe(10500);
    expect(documentTitle(getDocument(saved.id)!)).toBe("TAX INVOICE");
  });

  it("adds a newly saved TRN to an older draft when it is amended", () => {
    const saved = saveDocument("invoice", draft("exempt"), unregistered);
    saveBusiness(TEST_BUSINESS);
    amendInvoice(saved.id, draft("standard"), amend);
    issueInvoice(saved.id);
    expect(documentTitle(getDocument(saved.id)!)).toBe("TAX INVOICE");
    expect(getDocument(saved.id)!.business.trn).toBe(TEST_BUSINESS.trn);
  });
});
