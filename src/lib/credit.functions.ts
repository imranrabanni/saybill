import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { insertCreditNote } from "./credit.server";

export const saveCreditNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        ownerId: z.string().uuid(),
        id: z.string().regex(/^credit-\d+-\d+$/),
        invoiceId: z.string().regex(/^invoice-\d+$/),
        reason: z.string().max(5000),
        issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        lines: z
          .array(
            z.object({
              itemId: z.string().max(100),
              quantity: z.string().max(20),
              net: z.number().int().min(0),
            }),
          )
          .min(1)
          .max(200),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    // The sign-in may have changed in another tab since the form was filled in.
    if (data.ownerId !== context.userId) throw new Error("The sign-in changed");
    await insertCreditNote(context.supabase, context.userId, data);
  });
