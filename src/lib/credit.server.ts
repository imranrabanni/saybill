// The only writer of credit notes: accounts can read theirs but not insert, so the figures are
// always worked out here from the saved invoice.
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";

import { buildCreditNote } from "./credit";
import { formatAmount } from "./money";
import type { StoredCreditNote, StoredDoc } from "./storage";

export interface CreditRequest {
  id: string;
  invoiceId: string;
  reason: string;
  issueDate: string;
  /** What to take off each line: a quantity, or else an amount before VAT in fils. */
  lines: { itemId: string; quantity: string; net: number }[];
}

/** `supabase` reads as the signed-in owner, so only their own invoice can be credited. */
export async function insertCreditNote(
  supabase: SupabaseClient<Database>,
  userId: string,
  request: CreditRequest,
) {
  const [invoice, notes] = await Promise.all([
    supabase.from("documents").select("content").eq("id", request.invoiceId).maybeSingle(),
    supabase
      .from("credit_notes")
      .select("content")
      .eq("invoice_id", request.invoiceId)
      .order("position"),
  ]);
  if (invoice.error || notes.error || !invoice.data) throw new Error("Couldn't read the invoice");
  const content = invoice.data.content as unknown as StoredDoc;
  if (content.status !== "issued") throw new Error("Credit notes need an issued invoice");

  const note = buildCreditNote(
    { ...content, id: request.invoiceId },
    notes.data.map((row) => row.content as unknown as StoredCreditNote),
    {
      reason: request.reason,
      today: request.issueDate,
      choices: request.lines.map(({ itemId, quantity, net }) => ({
        itemId,
        by: quantity ? ("quantity" as const) : ("amount" as const),
        value: quantity || formatAmount(net),
      })),
    },
  );
  // Someone else's screen may have added one since the owner's was loaded.
  if (note.id !== request.id) throw new Error("That credit note is out of date");
  const { error } = await supabaseAdmin
    .from("credit_notes")
    .insert({ user_id: userId, id: note.id, content: note as unknown as NonNullable<Json> });
  if (error) throw new Error("Couldn't save the credit note");
}
