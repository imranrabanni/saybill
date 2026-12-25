import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { MAX_CLIENT_NAMES, MAX_QUESTION_LENGTH } from "./ask";
import { understandQuestion } from "./ask.server";

export const readQuestion = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
        today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        clients: z.array(z.string().max(200)).max(MAX_CLIENT_NAMES),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    try {
      const query = await understandQuestion(data.question, data.today, data.clients);
      return { ok: true as const, query };
    } catch (error) {
      console.error("Question reading failed", error);
      return { ok: false as const };
    }
  });
