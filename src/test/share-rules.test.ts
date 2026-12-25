import { describe, expect, it, vi } from "vitest";

// A stand-in for the online table.
const rows = new Map<string, Record<string, unknown>>();
vi.mock("@/integrations/supabase/client.server", () => {
  const query = (change?: Record<string, unknown>) => {
    const filters: [string, unknown][] = [];
    const matching = () =>
      [...rows.values()].filter((row) => filters.every(([key, value]) => row[key] === value));
    const chain = {
      eq: (key: string, value: unknown) => (filters.push([key, value]), chain),
      maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
      select: async () => ({
        data: matching().map((row) => Object.assign(row, change)),
        error: null,
      }),
    };
    return chain;
  };
  return {
    supabaseAdmin: {
      from: () => ({
        insert: async (row: Record<string, unknown>) => {
          rows.set(row["token"] as string, row);
          return { error: null };
        },
        select: () => query(),
        update: (change: Record<string, unknown>) => query(change),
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

  it("is no longer available once switched off, and only the sender can do that", async () => {
    const { token, key } = await createShare(doc);
    vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(switchOffShare(token, "someone-else")).rejects.toThrow();
    expect(await readShare(token)).not.toBeNull();

    await switchOffShare(token, key);
    expect(await readShare(token)).toBeNull();
  });
});
