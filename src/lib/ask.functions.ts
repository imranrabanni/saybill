import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { LIMIT_REACHED, allowAiRequest } from "./ai-limit.server";
import { MAX_CLIENT_NAMES, MAX_QUESTION_LENGTH } from "./ask";
import { understandQuestion } from "./ask.server";

export const readQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
        today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        clients: z.array(z.string().max(200)).max(MAX_CLIENT_NAMES),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    try {
      if (!(await allowAiRequest(context.supabase))) return LIMIT_REACHED;
      const query = await understandQuestion(data.question, data.today, data.clients);
      return { ok: true as const, query };
    } catch (error) {
      console.error("Question reading failed", error);
      return { ok: false as const };
    }
  });
