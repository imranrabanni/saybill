import { beforeEach, describe, expect, it, vi } from "vitest";

const gateway = vi.hoisted(() => ({ transcribeAudio: vi.fn(), streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => gateway);

import { transcribeRecording } from "@/lib/media.server";

async function* conversion(words: string[]) {
  yield { type: "response.output_text.delta", delta: JSON.stringify({ words }) };
  yield { type: "response.completed" };
}

describe("recording transcription pipeline", () => {
  beforeEach(() => vi.resetAllMocks());

  it("instructs transcription to use Urdu script, then repairs Devanagari before returning text", async () => {
    gateway.transcribeAudio.mockResolvedValue({ text: "Sara के लिए 1,050.00 AED" });
    gateway.streamResponse.mockResolvedValue(conversion(["کے", "لیے"]));
    expect(await transcribeRecording(new Blob(["audio"], { type: "audio/webm" }))).toBe(
      "Sara کے لیے 1,050.00 AED",
    );
    expect(gateway.transcribeAudio.mock.calls[0]?.[0].prompt).toContain("NEVER Devanagari");
    expect(gateway.streamResponse.mock.calls[0]?.[0].input[0].content).toBe('["के","लिए"]');
  });

  it("leaves English and Arabic speech unchanged without a conversion call", async () => {
    for (const text of ["For Sara, 500 AED", "لسارة 500 درهم"]) {
      gateway.transcribeAudio.mockResolvedValue({ text });
      expect(await transcribeRecording(new Blob(["audio"]))).toBe(text);
    }
    expect(gateway.streamResponse).not.toHaveBeenCalled();
  });

  it("rejects unsafe or incomplete conversions so the existing friendly failure path is used", async () => {
    gateway.transcribeAudio.mockResolvedValue({ text: "कमरे 500" });
    gateway.streamResponse.mockResolvedValue(conversion(["کمرے 600"]));
    await expect(transcribeRecording(new Blob(["audio"]))).rejects.toThrow();
    gateway.streamResponse.mockResolvedValue((async function* () {
      yield { type: "response.output_text.delta", delta: '{"words":["کمرے"]}' };
    })());
    await expect(transcribeRecording(new Blob(["audio"]))).rejects.toThrow("did not complete");
  });
});