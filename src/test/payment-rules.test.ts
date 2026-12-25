import { beforeEach, describe, expect, it } from "vitest";

import { invoiceStatus } from "@/lib/document";
import { isSafeReminder, reminderFacts, standardReminder } from "@/lib/reminder";
import {
  getDocument,
  listDocuments,
  SAMPLE_BUSINESS,
  saveBusiness,
  saveDocument,
  setPaid,
} from "@/lib/storage";
import { todayIso } from "@/lib/dates";

describe("paid and overdue", () => {
  beforeEach(() => localStorage.clear());

  it("is overdue only when unpaid and past the due date", () => {
    const due = { dueDate: "2026-12-20" };
    expect(invoiceStatus(due, "2026-12-20")).toBe("Unpaid");
    expect(invoiceStatus(due, "2026-12-21")).toBe("Overdue");
    expect(invoiceStatus({ ...due, paid: true }, "2026-12-21")).toBe("Paid");
    expect(invoiceStatus({ dueDate: "" }, "2026-12-21")).toBe("Unpaid");
  });

  it("marks an invoice as paid, and undoes it", () => {
    listDocuments();
    setPaid("sample-invoice", true);
    expect(invoiceStatus(getDocument("sample-invoice")!, todayIso())).toBe("Paid");
    setPaid("sample-invoice", false);
    expect(invoiceStatus(getDocument("sample-invoice")!, todayIso())).toBe("Overdue");
  });
});

describe("first visit samples", () => {
  beforeEach(() => localStorage.clear());

  it("has one overdue invoice and one open quote", () => {
    const [quote, invoice, ...others] = listDocuments();
    expect(others).toEqual([]);
    expect(quote?.kind).toBe("quote");
    expect(invoice?.kind).toBe("invoice");
    expect(invoiceStatus(invoice!, todayIso())).toBe("Overdue");
  });

  it("leaves the owner's numbers starting at 001", () => {
    const [sample] = listDocuments();
    expect(saveDocument("invoice", sample!, SAMPLE_BUSINESS).number).toBe("INV-001");
    expect(saveDocument("quote", sample!, SAMPLE_BUSINESS).number).toBe("Q-001");
  });

  it("renames old samples without changing saved documents or counters", () => {
    const samples = listDocuments();
    const saved = saveDocument("invoice", samples[0]!, SAMPLE_BUSINESS);
    const stored = JSON.parse(localStorage.getItem("saybill.data")!) as {
      documents: Array<{ id: string; number: string }>;
    };
    stored.documents = stored.documents.map((doc) =>
      doc.id === "sample-invoice"
        ? { ...doc, number: "INV-000" }
        : doc.id === "sample-quote"
          ? { ...doc, number: "Q-000" }
          : doc,
    );
    localStorage.setItem("saybill.data", JSON.stringify(stored));

    const documents = listDocuments();
    expect(documents.find((doc) => doc.id === "sample-invoice")?.number).toBe("SAMPLE-INV");
    expect(documents.find((doc) => doc.id === "sample-quote")?.number).toBe("SAMPLE-Q");
    expect(getDocument(saved.id)).toEqual(saved);
    expect(saveDocument("quote", samples[0]!, SAMPLE_BUSINESS).number).toBe("Q-001");
  });

  it("adds nothing once the owner has saved something", () => {
    saveBusiness({ ...SAMPLE_BUSINESS, name: "My Shop" });
    expect(listDocuments()).toEqual([]);
  });
});

describe("payment reminder", () => {
  beforeEach(() => localStorage.clear());

  const facts = {
    number: "INV-001",
    amount: "AED 1,050.00",
    dueDate: "9 Dec 2026",
    overdue: true,
  };

  it("uses the invoice's number, amount due and due date", () => {
    const invoice = listDocuments().find((doc) => doc.kind === "invoice")!;
    expect(
      reminderFacts({ ...invoice, dueDate: "2026-12-09", advance: "50" }, "2026-12-25"),
    ).toEqual({ ...facts, number: "SAMPLE-INV", amount: "AED 1,000.00" });
  });

  it("has a plain standard wording with the same details", () => {
    expect(isSafeReminder(standardReminder(facts), facts)).toBe(true);
    expect(isSafeReminder(standardReminder({ ...facts, dueDate: "" }), facts)).toBe(false);
  });

  it("never calls an invoice overdue before its due date has passed", () => {
    const early = { ...facts, overdue: false };
    expect(isSafeReminder(standardReminder(early), early)).toBe(true);
    expect(
      isSafeReminder("Invoice INV-001 for AED 1,050.00, due 9 Dec 2026, is overdue.", early),
    ).toBe(false);
  });

  it("rejects AI wording that changes or invents anything", () => {
    const good = "Invoice INV-001 for AED 1,050.00 was due on 9 Dec 2026.";
    expect(isSafeReminder(good, facts)).toBe(true);
    for (const bad of [
      good.replace("1,050.00", "1,050"),
      `${good} A 5% late fee applies.`,
      `${good} Please pay within 7 days.`,
      `${good} Pay at https://pay.example`,
      `Dear [name], ${good}`,
      `${good} A late fee applies. Please pay tomorrow.`,
    ]) {
      expect(isSafeReminder(bad, facts)).toBe(false);
    }
  });
});
