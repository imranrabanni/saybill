import { beforeEach, describe, expect, it } from "vitest";

import { planCredit } from "@/lib/credit";
import {
  documentTitle,
  draftFromExtraction,
  emptyDraft,
  invoiceFromQuote,
  linesOf,
  totalsOf,
  type DraftItem,
} from "@/lib/document";
import type { Extraction } from "@/lib/extraction";
import type { VatChoice } from "@/lib/money";
import { buildPdf } from "@/lib/pdf";
import { approveQuote, createCreditNote, issueInvoice, saveDocument } from "@/lib/storage";

import { signInTestAccount, TEST_BUSINESS } from "./account";

const line = (id: string, vat?: VatChoice): DraftItem => ({
  id,
  code: "",
  description: `Work ${id}`,
  quantity: "1",
  unitPrice: "100",
  ...(vat ? { vat } : {}),
});
const draft = (...items: DraftItem[]) => ({
  ...emptyDraft("2026-12-25"),
  clientName: "Blue Cafe",
  items,
});
const mixed = draft(
  line("a", "standard"),
  line("b", "zero"),
  line("c", "exempt"),
  line("d", "outOfScope"),
);
const trn = TEST_BUSINESS.trn;

describe("VAT on each line", () => {
  beforeEach(() => signInTestAccount());

  it("is 5% by default and charged only on 5% lines", () => {
    expect(emptyDraft("2026-12-25").items[0]?.vat).toBe("standard");
    expect(totalsOf(mixed)).toMatchObject({ subtotal: 40000, vat: 500, total: 40500 });
  });

  it("titles a Tax Invoice only with a TRN and a 5% or zero-rated line", () => {
    const title = (items: DraftItem[], number = trn) =>
      documentTitle({ kind: "invoice", items, business: { trn: number } });
    expect(title([line("a", "zero"), line("b", "exempt")])).toBe("TAX INVOICE");
    expect(title([line("a", "standard")])).toBe("TAX INVOICE");
    expect(title([line("a", "exempt"), line("b", "outOfScope")])).toBe("INVOICE");
    expect(title([line("a", "standard")], "")).toBe("INVOICE");
  });

  it("takes older documents' choice from their VAT switch, keeping figures and title", () => {
    const on = { ...draft(line("a")), vatEnabled: true };
    const off = { ...draft(line("a")), vatEnabled: false };
    expect(linesOf(on)[0]?.vat).toBe("standard");
    expect(linesOf(off)[0]?.vat).toBe("exempt");
    expect([totalsOf(on).total, totalsOf(off).total]).toEqual([10500, 10000]);
    for (const old of [on, off]) {
      expect(documentTitle({ ...old, kind: "invoice", business: { trn } })).toBe("TAX INVOICE");
    }
    expect(invoiceFromQuote(off, "2026-12-26").items[0]?.vat).toBe("exempt");
  });

  it("keeps each line's choice when a quote is approved", () => {
    const quote = saveDocument("quote", mixed, TEST_BUSINESS);
    const invoice = approveQuote(quote.id, TEST_BUSINESS, "2026-12-26", {
      clientTrn: "",
      supplyDate: "",
    });
    expect(invoice.items.map((item) => item.vat)).toEqual([
      "standard",
      "zero",
      "exempt",
      "outOfScope",
    ]);
    expect(totalsOf(invoice).total).toBe(40500);
  });

  it("gives VAT back on a credit note only for lines that charged it", () => {
    expect(planCredit(mixed, [], "full")).toMatchObject({ difference: 40000, vat: 500 });
    const exempt = planCredit(mixed, [], [{ itemId: "c", by: "amount", value: "100" }]);
    expect(exempt).toMatchObject({ difference: 10000, vat: 0 });
  });

  it("calls a credit note a tax credit note only against a Tax Invoice", () => {
    for (const [vat, taxInvoice] of [
      ["zero", true],
      ["exempt", false],
    ] as const) {
      const { id } = saveDocument("invoice", draft(line("a", vat)), TEST_BUSINESS);
      issueInvoice(id);
      const note = createCreditNote(id, { reason: "Agreed", choices: "full", today: "2026-12-26" });
      expect(note.taxInvoice).toBe(taxInvoice);
    }
  });

  it("follows what was said about VAT, per line", () => {
    const item = {
      code: null,
      description: "Work",
      quantity: "1",
      unit_price: "100",
      price_includes_vat: true,
    };
    const found: Extraction = {
      client_name: "Blue Cafe",
      client_contact: null,
      client_address: null,
      client_email: null,
      reference: null,
      scope: null,
      items: ([null, "zero", "exempt", "outOfScope"] as const).map((vat_treatment) => ({
        ...item,
        vat_treatment,
      })),
      due_in_days: null,
      due_date: null,
      advance: null,
      foreign_currency: null,
    };
    const { items } = draftFromExtraction(found, "2026-12-25");
    expect(items.map((each) => each.vat)).toEqual(["standard", "zero", "exempt", "outOfScope"]);
    expect(items.map((each) => each.vatInclusive)).toEqual([true, false, false, false]);
  });

  it("prints the balance once something is paid or credited", () => {
    const saved = saveDocument("invoice", mixed, TEST_BUSINESS);
    const printed = (extra: object) => buildPdf({ ...saved, ...extra }).output();
    expect(printed({})).not.toContain("Balance due");
    expect(printed({ credited: 10000 })).toContain("Balance due");
    expect(printed({ paid: true })).toContain("Payments received");
  });

  it("prints bank details on invoices and never on quotes", () => {
    for (const kind of ["quote", "invoice"] as const) {
      const saved = saveDocument(kind, mixed, TEST_BUSINESS);
      const text = buildPdf(saved).output();
      expect(text.includes(TEST_BUSINESS.iban)).toBe(kind === "invoice");
    }
  });
});
