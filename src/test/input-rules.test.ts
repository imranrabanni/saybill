import { describe, expect, it } from "vitest";

import { draftFromExtraction, findIssues } from "@/lib/document";
import type { Extraction } from "@/lib/extraction";
import {
  addToDescription,
  isAcceptablePhoto,
  isAcceptableRecording,
  MAX_AUDIO_BYTES,
  MAX_DESCRIPTION_LENGTH,
  MAX_UPLOAD_PHOTO_BYTES,
} from "@/lib/media-input";

const file = (size: number, type: string) => new Blob([new Uint8Array(size)], { type });

describe("voice and photo input", () => {
  it("asks for a client name or price that couldn't be read, never fills it", () => {
    const found: Extraction = {
      client_name: "[?] Cafe",
      client_contact: null,
      client_address: null,
      client_email: null,
      reference: null,
      scope: null,
      items: [
        {
          code: null,
          description: "Room painting",
          quantity: "2",
          unit_price: "[?]",
          price_includes_vat: false,
          vat_treatment: null,
        },
      ],
      due_in_days: null,
      due_date: null,
      advance: null,
      foreign_currency: null,
    };
    const questions = findIssues(draftFromExtraction(found, "2026-12-25")).map((i) => i.message);
    expect(questions).toContain("What is the client's name?");
    expect(questions).toContain('What is the price for "Room painting"?');
  });

  it("adds after what was typed, and never cuts text to make it fit", () => {
    expect(addToDescription("For Sara", "two rooms, 500 each")).toBe(
      "For Sara\ntwo rooms, 500 each",
    );
    expect(addToDescription("", " 500 ")).toBe("500");
    expect(addToDescription("x".repeat(MAX_DESCRIPTION_LENGTH), "500")).toBeNull();
  });

  it("limits the size and type of recordings and photos", () => {
    expect(isAcceptableRecording(file(5000, "audio/webm"))).toBe(true);
    expect(isAcceptableRecording(file(MAX_AUDIO_BYTES + 1, "audio/webm"))).toBe(false);
    expect(isAcceptableRecording(file(5000, "text/plain"))).toBe(false);
    expect(isAcceptablePhoto(file(5000, "image/jpeg"))).toBe(true);
    expect(isAcceptablePhoto(file(MAX_UPLOAD_PHOTO_BYTES + 1, "image/jpeg"))).toBe(false);
  });
});
