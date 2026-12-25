import { describe, expect, it, vi } from "vitest";

import { enforceVoiceScript, hasDevanagari, jobTextDirection } from "@/lib/voice-script";

describe("voice script", () => {
  it("converts Hindustani to Urdu before display, preserving Latin names and exact amounts", async () => {
    const convert = vi.fn().mockResolvedValue(["کے", "لیے", "دو", "کمرے", "روپے"]);
    const text = await enforceVoiceScript("Sara / Blue Cafe के लिए दो कमरे, 1,050.00 रुपये", convert);
    expect(text).toBe("Sara / Blue Cafe کے لیے دو کمرے, 1,050.00 روپے");
    expect(convert).toHaveBeenCalledWith(["के", "लिए", "दो", "कमरे", "रुपये"]);
    expect(hasDevanagari(text)).toBe(false);
  });

  it("keeps English, Arabic and existing Urdu untouched without an extra AI call", async () => {
    const convert = vi.fn();
    for (const text of ["Paint for Sara, 500.00 AED", "طلاء غرفتين لسارة 500", "سارہ کے لیے دو کمرے 500"]) {
      expect(await enforceVoiceScript(text, convert)).toBe(text);
    }
    expect(convert).not.toHaveBeenCalled();
  });

  it("preserves numeric values when the transcription uses Devanagari digits", async () => {
    const convert = vi.fn().mockResolvedValue(["سارہ"]);
    expect(await enforceVoiceScript("सारा १,०५०.०० / 14 / ٥٠٠", convert)).toBe("سارہ 1,050.00 / 14 / ٥٠٠");
  });

  it("never displays Devanagari or changed numbers when conversion fails validation", async () => {
    for (const result of [["कमरे"], ["کمرے 500"], ["rooms"], [], ["کمرے", "مزید"]]) {
      await expect(enforceVoiceScript("कमरे 1,050.00", async () => result)).rejects.toThrow();
    }
    await expect(enforceVoiceScript("कमरे", async () => { throw new Error("Unavailable"); })).rejects.toThrow();
  });

  it("shows Urdu and Arabic right to left, including mixed text starting with an English name", () => {
    expect(jobTextDirection("Sara کے لیے 500 AED")).toBe("rtl");
    expect(jobTextDirection("Blue Cafe طلاء غرفتين 500")).toBe("rtl");
    expect(jobTextDirection("For Sara, 500 AED")).toBe("ltr");
    expect(jobTextDirection("")).toBe("ltr");
  });
});