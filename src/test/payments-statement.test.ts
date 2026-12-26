import { beforeEach, describe, expect, it } from "vitest";

import { answerQuestion, type AskQuery } from "@/lib/ask";
import {
  amountDue,
  amountReceived,
  emptyDraft,
  invoiceStatus,
  matchesFilter,
} from "@/lib/document";
import { isSafeReminder, reminderFacts, standardReminder } from "@/lib/reminder";
import { buildStatement, clientSummaries, statementClients } from "@/lib/statement";
import {
  createCreditNote,
  deletePayment,
  getDocument,
  issueInvoice,
  listAllCreditNotes,
  listDocuments,
  recordPayment,
  saveDocument,
  setPaid,
  updatePayment,
} from "@/lib/storage";

import { signInTestAccount, TEST_BUSINESS } from "./account";

// Two rooms at 500 each: AED 1,050.00 with VAT.
const draft = (issueDate = "2026-11-01", clientName = "Blue Cafe") => ({
  ...emptyDraft(issueDate),
  clientName,
  dueDate: "2026-12-15",
  items: [{ id: "a", code: "", description: "Painting", quantity: "2", unitPrice: "500" }],
});
const issued = (issueDate?: string, clientName?: string) => {
  const { id } = saveDocument("invoice", draft(issueDate, clientName), TEST_BUSINESS);
  issueInvoice(id);
  return id;
};
const pay = (id: string, amount: string, date = "2026-11-10") =>
  recordPayment(id, { date, amount, method: "cash", note: "" });
const invoice = (id: string) => getDocument(id)!;

describe("payments", () => {
  beforeEach(() => signInTestAccount());

  it("never exceeds the balance due, which credit notes reduce", () => {
    const id = issued();
    expect(() => pay(id, "1050.01")).toThrow("1,050.00");
    createCreditNote(id, {
      reason: "One room not painted",
      choices: [{ itemId: "a", by: "quantity", value: "1" }],
      today: "2026-11-05",
    });
    expect(amountDue(invoice(id))).toBe(52500);
    const payment = pay(id, "500");
    expect(() => pay(id, "25.01")).toThrow("25.00");
    expect(() => updatePayment(payment.id, { ...payment, amount: "525.01" })).toThrow();
    updatePayment(payment.id, { ...payment, amount: "525" });
    expect(invoiceStatus(invoice(id), "2026-11-20")).toBe("Paid");
  });

  it("is only for issued invoices", () => {
    const { id } = saveDocument("invoice", draft(), TEST_BUSINESS);
    expect(() => pay(id, "1")).toThrow();
  });

  it("shows Part paid, then Overdue on the balance, until it is deleted", () => {
    const id = issued();
    const payment = pay(id, "50");
    expect(invoiceStatus(invoice(id), "2026-12-15")).toBe("Part paid");
    expect(invoiceStatus(invoice(id), "2026-12-16")).toBe("Overdue");
    expect(matchesFilter("Part paid", "unpaid")).toBe(true);
    expect(amountDue(invoice(id))).toBe(100000);
    const facts = reminderFacts(invoice(id), "2026-12-16");
    expect(facts).toMatchObject({ amount: "AED 1,000.00", partPaid: true });
    expect(isSafeReminder(standardReminder(facts), facts)).toBe(true);
    deletePayment(payment.id);
    expect(amountDue(invoice(id))).toBe(105000);
  });

  it("records the remaining balance when marked as paid, and undoes only that", () => {
    const id = issued();
    pay(id, "50");
    setPaid(id, true, "2026-11-20");
    expect(invoice(id).payments?.map((p) => [p.amount, p.marked])).toEqual([
      [5000, false],
      [100000, true],
    ]);
    expect(invoiceStatus(invoice(id), "2026-12-30")).toBe("Paid");
    setPaid(id, false);
    expect(amountDue(invoice(id))).toBe(100000);
  });

  it("keeps an invoice marked paid before payments existed as paid in full", () => {
    const old = { ...draft(), status: "issued" as const, paid: true };
    expect(invoiceStatus(old, "2026-12-30")).toBe("Paid");
    expect(amountDue(old)).toBe(0);
  });

  it("answers what is owed from the balance", () => {
    pay(issued(), "50");
    const owed: AskQuery = {
      answerable: true,
      want: "total",
      documents: "invoices",
      status: "unpaid",
      order: "most",
      clients: [],
      period: null,
    };
    expect(answerQuestion(owed, listDocuments(), "2026-11-20").text).toContain("AED 1,000.00");
    const paid = { ...owed, status: "paid" as const };
    expect(answerQuestion(paid, listDocuments(), "2026-11-20").text).toContain("AED 50.00");
  });
});

describe("statement of account", () => {
  beforeEach(() => signInTestAccount());

  const statement = (from = "", to = "") =>
    buildStatement(
      listDocuments(),
      listAllCreditNotes(),
      { client: "  blue   CAFE ", from, to },
      TEST_BUSINESS,
      "2026-12-26",
    )!;

  it("runs a balance over issued invoices, credit notes and payments by date", () => {
    const first = issued("2026-10-01");
    const second = issued("2026-11-01", "BLUE  CAFE");
    saveDocument("invoice", draft("2026-11-02"), TEST_BUSINESS); // a draft
    issued("2026-11-03", "Green Cafe");
    pay(first, "300", "2026-10-20");
    createCreditNote(second, {
      reason: "Discount",
      choices: [{ itemId: "a", by: "amount", value: "100" }],
      today: "2026-11-05",
    });
    pay(second, "200", "2026-11-10");

    expect(statementClients(listDocuments()).map((client) => client.key)).toEqual([
      "blue cafe",
      "green cafe",
    ]);
    const whole = statement();
    expect(whole.entries.map((entry) => entry.balance)).toEqual([
      105000, 75000, 180000, 169500, 149500,
    ]);
    expect([whole.opening, whole.closing]).toEqual([0, 149500]);
    const november = statement("2026-11-01", "2026-11-05");
    expect([november.opening, november.closing]).toEqual([75000, 169500]);
    expect(november.entries).toHaveLength(2);
  });

  it("keeps what was paid when a credit note follows an earlier mark-as-paid", () => {
    // As saved before payments were recorded: marked paid, with no payment.
    const old = { ...draft("2026-10-01"), status: "issued" as const, paid: true };
    const note = { credited: 10500, creditedAfterPaid: 10500 };
    expect(amountReceived({ ...old, ...note })).toBe(105000);
    expect(amountDue({ ...old, ...note })).toBe(0);
    // A credit already there when it was marked paid had come off what was paid.
    expect(amountReceived({ ...old, credited: 10500 })).toBe(94500);
  });

  it("shows an invoice marked paid before payments existed as settled", () => {
    const id = issued();
    setPaid(id, true, "2026-11-20");
    expect(statement().closing).toBe(0);
  });

  it("summarises every document client with statement totals", () => {
    const first = issued("2026-10-01");
    const second = issued("2026-11-01", "BLUE  CAFE");
    saveDocument("quote", draft("2026-11-02", "Quote Only"), TEST_BUSINESS);
    pay(first, "300", "2026-10-20");
    createCreditNote(second, {
      reason: "Discount",
      choices: [{ itemId: "a", by: "amount", value: "100" }],
      today: "2026-11-05",
    });
    pay(second, "200", "2026-11-10");

    expect(clientSummaries(listDocuments(), listAllCreditNotes())).toEqual([
      { key: "blue cafe", name: "BLUE CAFE", invoiced: 210000, paid: 50000, due: 149500 },
      { key: "quote only", name: "Quote Only", invoiced: 0, paid: 0, due: 0 },
    ]);
  });
});
