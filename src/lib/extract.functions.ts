import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { extractJob } from "./extract.server";

export const extractJobDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        text: z.string().trim().min(1).max(4000),
        today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, extraction: await extractJob(data.text, data.today) };
    } catch (error) {
      console.error("Job extraction failed", error);
      return { ok: false as const };
    }
  });
