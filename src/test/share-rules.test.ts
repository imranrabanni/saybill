import { describe, expect, it, vi } from "vitest";

// A stand-in for the online tables.
type Row = Record<string, unknown>;
const tables = new Map<string, Row[]>();
const table = (name: string) => {
  const rows = tables.get(name) ?? [];
  tables.set(name, rows);
  return rows;
};
vi.mock("@/integrations/supabase/client.server", () => {
  const query = (name: string, change?: Row) => {
    const filters: [string, unknown][] = [];
    const matching = () =>
      table(name).filter((row) => filters.every(([key, value]) => row[key] === value));
    const result = async () => ({
      data: matching().map((row) => Object.assign(row, change)),
      error: null,
    });
    const chain = {
      eq: (key: string, value: unknown) => (filters.push([key, value]), chain),
      maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
      select: result,
      then: (done: (value: unknown) => unknown) => result().then(done),
    };
    return chain;
  };
  return {
    supabaseAdmin: {
      from: (name: string) => ({
        insert: async (row: Row) => {
          table(name).push(row);
          return { error: null };
        },
        select: () => query(name),
        update: (change: Row) => query(name, change),
      }),
    },
  };
});

const { createShare, readShare, switchOffShare } = await import("@/lib/share.server");
const { emailSubject, mailtoUrl, sharedDocumentSchema } = await import("@/lib/share");

const doc = sharedDocumentSchema.parse({
  id: "invoice-1",
  kind: "invoice",
  number: "INV-001",
  clientName: "Blue Cafe",
  clientAddress: "",
  clientContact: "",
  clientEmail: "",
  reference: "",
  scope: "",
  issueDate: "2026-12-25",
  dueDate: "",
  items: [{ id: "a", code: "", description: "Painting", quantity: "2", unitPrice: "500" }],
  vatEnabled: true,
  advance: "",
  quoteId: "quote-1",
  business: {
    name: "Desert Palm",
    address: "",
    phone: "",
    email: "",
    trn: "",
    logo: "",
    bankName: "",
    accountTitle: "",
    accountNumber: "",
    iban: "",
    swift: "",
  },
});

describe("sending by link", () => {
  it("names the document in the email subject", () => {
    expect(emailSubject(doc)).toBe("Invoice INV-001 from Desert Palm");
    expect(emailSubject({ ...doc, kind: "quote", number: "Q-001" })).toBe(
      "Quote Q-001 from Desert Palm",
    );
    expect(emailSubject({ ...doc, business: { ...doc.business, trn: "100000000000003" } })).toBe(
      "Tax Invoice INV-001 from Desert Palm",
    );
  });

  it("addresses the email to the customer with the link in the message", () => {
    const url = new URL(mailtoUrl("sara@bluecafe.example", doc, "https://x.example/share/abc"));
    expect(url.pathname).toBe("sara@bluecafe.example");
    expect(url.searchParams.get("body")).toContain("https://x.example/share/abc");
  });

  it("copies only that document, with no link to others", () => {
    expect(doc).not.toHaveProperty("quoteId");
  });

  it("uses a long random link that shows only its own document", async () => {
    const first = await createShare(doc);
    const second = await createShare({ ...doc, number: "INV-002" });

    expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(second.token).not.toBe(first.token);
    expect((await readShare(first.token))?.number).toBe("INV-001");
    expect(await readShare("guess")).toBeNull();
  });

  it("never carries bank details on a quote, even in a copy made before", async () => {
    const business = { ...doc.business, bankName: "Test Bank", iban: "AE00 0000" };
    for (const kind of ["quote", "invoice"] as const) {
      const { token } = await createShare({ ...doc, kind, business });
      expect((await readShare(token))?.business.iban).toBe(kind === "quote" ? "" : "AE00 0000");
    }
  });

  it("shows what has been paid and credited, only from the account that made the link", async () => {
    const { token, key } = await createShare(doc);
    const pay = (user_id: string, amount: number) =>
      table("payments").push({ user_id, invoice_id: "invoice-1", amount });
    pay("owner", 30000);
    pay("stranger", 99900);
    table("credit_notes").push({
      user_id: "owner",
      invoice_id: "invoice-1",
      content: { difference: 10000, vat: 500 },
    });
    // Someone holding the link can file it under their own account, but not with the right key.
    const link = { token, document_id: "invoice-1" };
    table("share_links").push({ ...link, user_id: "stranger", switch_off_key: "guess" });
    expect(await readShare(token)).not.toHaveProperty("received");

    table("share_links").push({ ...link, user_id: "owner", switch_off_key: key });
    expect(await readShare(token)).toMatchObject({ received: 30000, credited: 10500 });
  });

  it("shows a credit or an earlier mark-as-paid even with no payment recorded", async () => {
    const { token, key } = await createShare({ ...doc, id: "invoice-7" });
    const owned = { user_id: "owner", invoice_id: "invoice-7" };
    table("share_links").push({ ...owned, token, document_id: "invoice-7", switch_off_key: key });
    table("documents").push({ user_id: "owner", id: "invoice-7", content: {} });
    table("credit_notes").push({ ...owned, content: { difference: 10000, vat: 500 } });
    expect(await readShare(token)).toMatchObject({ paid: false, received: 0, credited: 10500 });

    table("documents").at(-1)!["content"] = { paid: true };
    expect(await readShare(token)).toMatchObject({ paid: true, credited: 10500 });
  });

  it("is no longer available once switched off, and only the sender can do that", async () => {
    const { token, key } = await createShare(doc);
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(switchOffShare(token, "someone-else")).rejects.toThrow();
    expect(await readShare(token)).not.toBeNull();

    await switchOffShare(token, key);
    expect(await readShare(token)).toBeNull();
  });
});
