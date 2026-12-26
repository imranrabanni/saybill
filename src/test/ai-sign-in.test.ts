import { describe, expect, it, vi } from "vitest";

import { readQuestion } from "@/lib/ask.functions";
import { saveCreditNote } from "@/lib/credit.functions";
import { extractJobDetails } from "@/lib/extract.functions";
import { savePayment } from "@/lib/payment.functions";
import { readJobPhoto, transcribeJob } from "@/lib/media.functions";
import { writeReminderText } from "@/lib/reminder.functions";

vi.mock("@/integrations/supabase/auth-middleware", () => ({
  requireSupabaseAuth: "sign-in required",
}));

// Each server function becomes the list of checks that run before it.
vi.mock("@tanstack/react-start", async (original) => ({
  ...(await original<object>()),
  createServerFn: () => {
    const checks: unknown[] = [];
    const builder = {
      middleware: (list: unknown[]) => (checks.push(...list), builder),
      inputValidator: () => builder,
      handler: () => checks,
    };
    return builder;
  },
}));

describe("AI features", () => {
  it("require a signed-in account on the server", () => {
    for (const fn of [
      extractJobDetails,
      transcribeJob,
      readJobPhoto,
      readQuestion,
      writeReminderText,
      saveCreditNote,
      savePayment,
    ]) {
      expect(fn).toEqual(["sign-in required"]);
    }
  });
});
