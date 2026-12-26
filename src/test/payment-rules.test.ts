import { beforeEach, describe, expect, it } from "vitest";

import { emptyDraft, invoiceStatus, matchesFilter } from "@/lib/document";
import { isSafeReminder, reminderFacts, standardReminder } from "@/lib/reminder";
import { getDocument, issueInvoice, saveDocument, setPaid } from "@/lib/storage";
import { todayIso } from "@/lib/dates";

import { signInTestAccount, TEST_BUSINESS } from "./account";

// Two rooms at 500, long past due.
const saveOverdueInvoice = () =>
  saveDocument(
    "invoice",
    {
      ...emptyDraft("2026-01-01"),
      clientName: "Blue Cafe",
      dueDate: "2026-01-15",
      items: [{ id: "a", code: "", description: "Painting", quantity: "2", unitPrice: "500" }],
    },
    TEST_BUSINESS,
  );

describe("paid and overdue", () => {
  beforeEach(() => signInTestAccount());

  it("is overdue only when unpaid and past the due date", () => {
    const due = {
      dueDate: "2026-12-20",
      status: "issued" as const,
      items: [{ id: "a", code: "", description: "Painting", quantity: "1", unitPrice: "100" }],
      vatEnabled: true,
      advance: "",
    };
    expect(invoiceStatus(due, "2026-12-20")).toBe("Unpaid");
    expect(invoiceStatus(due, "2026-12-21")).toBe("Overdue");
    expect(invoiceStatus({ ...due, paid: true }, "2026-12-21")).toBe("Paid");
    expect(invoiceStatus({ ...due, dueDate: "" }, "2026-12-21")).toBe("Unpaid");
  });

  it("marks an invoice as paid, and undoes it", () => {
    const { id } = saveOverdueInvoice();
    issueInvoice(id);
    setPaid(id, true);
    expect(invoiceStatus(getDocument(id)!, todayIso())).toBe("Paid");
    setPaid(id, false);
    expect(invoiceStatus(getDocument(id)!, todayIso())).toBe("Overdue");
  });
});

describe("payment reminder", () => {
  beforeEach(() => signInTestAccount());

  const facts = {
    number: "INV-001",
    amount: "AED 1,050.00",
    dueDate: "9 Dec 2026",
    overdue: true,
    partPaid: false,
  };

  it("uses the invoice's number, amount due and due date", () => {
    const invoice = saveOverdueInvoice();
    expect(
      reminderFacts({ ...invoice, status: "issued", dueDate: "2026-12-09", advance: "50" }, "2026-12-25"),
    ).toEqual({ ...facts, amount: "AED 1,000.00" });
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

describe("invoice filters", () => {
  it("counts overdue as unpaid, and shows drafts and credited under All only", () => {
    expect(matchesFilter("Overdue", "unpaid")).toBe(true);
    expect(matchesFilter("Unpaid", "overdue")).toBe(false);
    expect(matchesFilter("Paid", "unpaid")).toBe(false);
    for (const status of ["Draft", "Credited"] as const) {
      expect(matchesFilter(status, undefined)).toBe(true);
      for (const filter of ["unpaid", "overdue", "paid"] as const) {
        expect(matchesFilter(status, filter)).toBe(false);
      }
    }
  });
});
