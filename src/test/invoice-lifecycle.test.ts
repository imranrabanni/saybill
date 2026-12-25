import { beforeEach, describe, expect, it } from "vitest";

import { answerQuestion, type AskQuery } from "@/lib/ask";
import { creditNoteNumber } from "@/lib/credit";
import { amountDue, emptyDraft, invoiceStatus } from "@/lib/document";
import { smartCheck } from "@/lib/smart-check";
import {
  amendInvoice,
  approveQuote,
  cancelQuote,
  createCreditNote,
  deleteQuote,
  getDocument,
  issueInvoice,
  listDocuments,
  saveDocument,
  setPaid,
} from "@/lib/storage";

import { signInTestAccount, TEST_BUSINESS } from "./account";

// Two rooms at 500 each: 1,000 + 50 VAT.
const draft = {
  ...emptyDraft("2026-12-25"),
  clientName: "Blue Cafe",
  items: [{ id: "a", code: "", description: "Painting", quantity: "2", unitPrice: "500" }],
};
const business = { ...TEST_BUSINESS, name: "The Bridge Hub" };
const reason = { reason: "Price agreed again", supplyDate: "", today: "2026-12-26" };
const issuedInvoice = () => {
  const { id } = saveDocument("invoice", draft, business);
  issueInvoice(id);
  return id;
};
const owed: AskQuery = {
  answerable: true,
  want: "total",
  documents: "invoices",
  status: "unpaid",
  order: "most",
  clients: [],
  period: null,
};

describe("quotes", () => {
  beforeEach(() => signInTestAccount());

  it("never reuses a number, even after deleting the latest quote", () => {
    deleteQuote(saveDocument("quote", draft, business).id);
    expect(saveDocument("quote", draft, business).number).toBe("Q-002");
  });

  it("cannot approve a cancelled quote, or cancel or delete an approved one", () => {
    const cancelled = saveDocument("quote", draft, business);
    cancelQuote(cancelled.id);
    const none = { clientTrn: "", supplyDate: "" };
    expect(() => approveQuote(cancelled.id, business, "2026-12-26", none)).toThrow();

    const quote = saveDocument("quote", draft, business);
    approveQuote(quote.id, business, "2026-12-26", none);
    expect(() => cancelQuote(quote.id)).toThrow();
    expect(() => deleteQuote(quote.id)).toThrow();
  });
});

describe("draft and issued invoices", () => {
  beforeEach(() => signInTestAccount());

  it("starts as a draft, amended only with a reason, keeping the history", () => {
    const { id, status } = saveDocument("invoice", draft, business);
    expect(status).toBe("draft");
    expect(() => setPaid(id, true)).toThrow();
    const changed = { ...draft, clientName: "Green Cafe" };
    expect(() => amendInvoice(id, changed, { ...reason, reason: " " })).toThrow();
    amendInvoice(id, changed, reason);
    expect(getDocument(id)?.amendments).toEqual([
      {
        date: "2026-12-26",
        reason: "Price agreed again",
        changes: ["Client name: Blue Cafe → Green Cafe"],
      },
    ]);
  });

  it("cannot be amended once issued", () => {
    const id = issuedInvoice();
    expect(() => amendInvoice(id, { ...draft, clientName: "Other" }, reason)).toThrow("issued");
  });

  it("leaves drafts out of what is owed and out of Smart check", () => {
    saveDocument("invoice", draft, business);
    expect(answerQuestion(owed, listDocuments(), "2026-12-26").sources).toEqual([]);
    expect(smartCheck("invoice", draft, listDocuments())).toEqual([]);
  });
});

describe("credit notes", () => {
  beforeEach(() => signInTestAccount());

  const credit = (id: string, value: string) =>
    createCreditNote(id, {
      reason: "One room not painted",
      choices: [{ itemId: "a", by: "amount", value }],
      today: "2026-12-26",
    });

  it("takes initials from the business name and the invoice's digits", () => {
    expect(creditNoteNumber("The Bridge Hub", "INV-003", 1)).toBe("TBH-CN-003");
    expect(creditNoteNumber("The Bridge Hub", "INV-003", 2)).toBe("TBH-CN-003-2");
  });

  it("starts a second note from the corrected value and never goes below zero", () => {
    const id = issuedInvoice();
    const first = credit(id, "400");
    expect(first).toMatchObject({
      originalValue: 100000,
      correctedValue: 60000,
      difference: 40000,
      vat: 2000,
    });
    expect(amountDue(getDocument(id)!)).toBe(63000);
    expect(answerQuestion(owed, listDocuments(), "2026-12-26").text).toContain("AED 630.00");

    expect(() => credit(id, "600.01")).toThrow("600.00");
    const second = credit(id, "600");
    expect(second).toMatchObject({ number: "TBH-CN-001-2", originalValue: 60000, correctedValue: 0 });
    expect(second.vat).toBe(3000);
    expect(invoiceStatus(getDocument(id)!, "2026-12-26")).toBe("Credited");
    expect(() => credit(id, "1")).toThrow();
  });

  it("cannot credit one line twice in the same note", () => {
    const id = issuedInvoice();
    const line = { itemId: "a", by: "amount" as const, value: "1000" };
    expect(() =>
      createCreditNote(id, { reason: "Twice", choices: [line, line], today: "2026-12-26" }),
    ).toThrow("only be credited once");
  });

  it("is only for issued invoices", () => {
    const { id } = saveDocument("invoice", draft, business);
    expect(() => credit(id, "1")).toThrow();
  });
});
