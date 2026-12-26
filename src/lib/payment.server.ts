// The only writer of payments: accounts can read and delete theirs but not add or change one, so
// the invoice's total is always worked out here and the database refuses more than is owed.
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

import { totalsOf, type Payment } from "./document";
import type { StoredDoc } from "./storage";

/** `supabase` reads as the signed-in owner, so only their own invoice can be paid. */
export async function writePayment(
  supabase: SupabaseClient<Database>,
  userId: string,
  payment: Payment,
) {
  const invoice = await supabase
    .from("documents")
    .select("content")
    .eq("id", payment.invoiceId)
    .maybeSingle();
  if (invoice.error || !invoice.data) throw new Error("Couldn't read the invoice");
  const content = invoice.data.content as unknown as StoredDoc;
  // Checks the balance and saves in one step, holding the invoice meanwhile.
  const { error } = await supabaseAdmin.rpc("save_payment", {
    p_user: userId,
    p_id: payment.id,
    p_invoice: payment.invoiceId,
    p_total: totalsOf(content).total,
    p_date: payment.date,
    p_amount: payment.amount,
    p_method: payment.method,
    p_note: payment.note,
    p_marked: payment.marked,
  });
  if (error) throw new Error("Couldn't save the payment");
}
