import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { LIMIT_REACHED, allowAiRequest } from "./ai-limit.server";
import { isSafeReminder, reminderFactsSchema } from "./reminder";
import { writeReminder } from "./reminder.server";

export const writeReminderText = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => reminderFactsSchema.parse(data))
  .handler(async ({ data, context }) => {
    try {
      if (!(await allowAiRequest(context.supabase))) return LIMIT_REACHED;
      const text = await writeReminder(data);
      if (isSafeReminder(text, data)) return { ok: true as const, text };
      console.error("Reminder wording rejected", text);
    } catch (error) {
      console.error("Reminder writing failed", error);
    }
    return { ok: false as const };
  });
