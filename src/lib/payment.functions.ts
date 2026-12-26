import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { PAYMENT_METHODS } from "./document";
import { writePayment } from "./payment.server";

export const savePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        ownerId: z.string().uuid(),
        id: z.string().uuid(),
        invoiceId: z.string().regex(/^invoice-\d+$/),
        date: z.string().date(),
        amount: z.number().int().positive(),
        method: z.enum(PAYMENT_METHODS),
        note: z.string().max(500),
        marked: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    // The sign-in may have changed in another tab since the form was filled in.
    const { ownerId, ...payment } = data;
    if (ownerId !== context.userId) throw new Error("The sign-in changed");
    await writePayment(context.supabase, context.userId, payment);
  });
