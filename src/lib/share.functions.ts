import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { createShare, readOwnDocument, readShare, switchOffShare } from "./share.server";

const secret = z.string().max(100);

export const createShareLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.string().regex(/^((quote|invoice)-\d+|credit-\d+-\d+)$/) }).parse(data),
  )
  .handler(async ({ data, context }) =>
    createShare(await readOwnDocument(context.supabase, data.id)),
  );

// POST so nothing caches the answer: switching off takes effect at once.
export const getSharedDocument = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ token: secret }).parse(data))
  .handler(async ({ data }) => ({ document: await readShare(data.token) }));

export const switchOffShareLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ token: secret, key: secret }).parse(data))
  .handler(async ({ data }) => switchOffShare(data.token, data.key));
