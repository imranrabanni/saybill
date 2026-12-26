import { afterEach, describe, expect, it } from "vitest";

import { emptyDraft } from "@/lib/document";
import {
  committed,
  listDocuments,
  loadBusiness,
  refreshAccount,
  saveDocument,
  setAccount,
  type AccountRecords,
} from "@/lib/storage";

import { signInTestAccount, TEST_BUSINESS } from "./account";

describe("account records", () => {
  afterEach(() => setAccount(null));

  it("starts a new account empty", () => {
    signInTestAccount(undefined, {});
    expect(listDocuments()).toEqual([]);
    expect(Object.values(loadBusiness()).join("")).toBe("");
  });

  it("has nothing to read or write when signed out", () => {
    expect(() => listDocuments()).toThrow("Not signed in");
    expect(() => saveDocument("quote", emptyDraft("2026-12-25"), TEST_BUSINESS)).toThrow(
      "Not signed in",
    );
  });

  it("does not report a document as saved when the database refuses it", async () => {
    signInTestAccount(async () => {
      throw new Error("refused");
    });
    saveDocument("invoice", emptyDraft("2026-12-25"), TEST_BUSINESS);
    await expect(committed()).rejects.toThrow("refused");
    expect(listDocuments()).toEqual([]);
  });
});

const records = (name = ""): AccountRecords => ({
  business: { name },
  data: { counters: { quote: 0, invoice: 0 }, documents: [], creditNotes: [], payments: [], logos: {} },
  links: {},
});

/** An account whose next read from the database finishes only when the test says so. */
function signInSlowAccount(userId: string) {
  let finish: (next: AccountRecords) => void = () => {};
  let started: () => void = () => {};
  const reading = new Promise<void>((resolve) => (started = resolve));
  setAccount({
    userId,
    records: records(userId),
    persist: async () => {},
    reload: () => {
      started();
      return new Promise((resolve) => (finish = resolve));
    },
  });
  return { reading, finish: (next: AccountRecords) => finish(next) };
}

describe("background refresh", () => {
  afterEach(() => setAccount(null));

  it("brings in changes made elsewhere", async () => {
    const account = signInSlowAccount("a");
    const refresh = refreshAccount();
    await account.reading;
    account.finish(records("Changed on another phone"));
    await refresh;
    expect(loadBusiness().name).toBe("Changed on another phone");
  });

  it("does not overwrite a change made while it was reading", async () => {
    const account = signInSlowAccount("a");
    const refresh = refreshAccount();
    await account.reading;
    saveDocument("quote", emptyDraft("2026-12-25"), TEST_BUSINESS);
    account.finish(records("a"));
    await refresh;
    expect(listDocuments()).toHaveLength(1);
    await committed();
  });

  it("never puts one account's records into another's", async () => {
    const first = signInSlowAccount("a");
    const refresh = refreshAccount();
    await first.reading;
    setAccount(null);
    signInSlowAccount("b");
    first.finish(records("Private to a"));
    await refresh;
    expect(loadBusiness().name).toBe("b");
  });
});
