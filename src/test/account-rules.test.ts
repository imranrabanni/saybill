import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { emptyDraft } from "@/lib/document";
import {
  committed,
  listDocuments,
  loadBusiness,
  SAMPLE_BUSINESS,
  saveDocument,
  setAccount,
  type Account,
  type AccountRecords,
} from "@/lib/storage";

const blank = (): AccountRecords => ({
  business: {},
  data: { counters: { quote: 0, invoice: 0 }, documents: [], logos: {} },
  links: {},
});

const account = (persist: Account["persist"]): Account => ({
  userId: "user-a",
  records: blank(),
  persist,
  reload: async () => blank(),
});

describe("signed in and guest records stay apart", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => setAccount(null));

  it("gives an account no samples, and keeps its documents out of the browser", async () => {
    setAccount(account(async () => {}));
    expect(listDocuments()).toEqual([]);
    expect(loadBusiness().name).toBe("");

    saveDocument("quote", emptyDraft("2026-12-25"), SAMPLE_BUSINESS);
    await committed();
    expect(listDocuments().map((doc) => doc.number)).toEqual(["Q-001"]);
    expect(localStorage.length).toBe(0);

    setAccount(null);
    expect(listDocuments().map((doc) => doc.number)).toEqual(["SAMPLE-Q", "SAMPLE-INV"]);
  });

  it("does not report a document as saved when the database refuses it", async () => {
    setAccount(
      account(async () => {
        throw new Error("refused");
      }),
    );
    saveDocument("invoice", emptyDraft("2026-12-25"), SAMPLE_BUSINESS);
    await expect(committed()).rejects.toThrow("refused");
    expect(listDocuments()).toEqual([]);
  });
});
