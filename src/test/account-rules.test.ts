import { afterEach, describe, expect, it } from "vitest";

import { emptyDraft } from "@/lib/document";
import { committed, listDocuments, loadBusiness, saveDocument, setAccount } from "@/lib/storage";

import { signInTestAccount, TEST_BUSINESS } from "./account";

describe("account records", () => {
  afterEach(() => setAccount(null));

  it("starts a new account empty", () => {
    signInTestAccount();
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
