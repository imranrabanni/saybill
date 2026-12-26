// The only code that touches the shared copies. The table has no public access rules, so a
// visitor can only get the one document whose long random link they hold.
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

import {
  sharedSchema,
  withoutQuoteBankDetails,
  type SharedDocument,
  type SharedView,
} from "./share";

/** 32 random bytes, safe to put in a web address. */
function randomSecret(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function fail(message: string, cause: unknown): never {
  console.error(message, cause);
  throw new Error(message);
}

/**
 * The signed-in owner's saved copy, read as that person, so only what the database holds is
 * shared. Drafts and cancelled quotes are refused.
 */
export async function readOwnDocument(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<SharedDocument> {
  const table = id.startsWith("credit-") ? "credit_notes" : "documents";
  const { data, error } = await supabase.from(table).select("content").eq("id", id).maybeSingle();
  if (error || !data) fail("Couldn't find that document", error);
  const content = data.content as {
    status?: string;
    cancelled?: boolean;
    business: { logoId: string };
  };
  if (id.startsWith("invoice-") && content.status !== "issued") fail("Issue the invoice first", id);
  if (content.cancelled) fail("A cancelled quote can't be shared", id);
  const { logoId, ...business } = content.business;
  let logo = "";
  if (logoId) {
    const found = await supabase.from("logos").select("image").eq("id", logoId).maybeSingle();
    if (found.error) fail("Couldn't read the logo", found.error);
    logo = found.data?.image ?? "";
  }
  return withoutQuoteBankDetails(
    sharedSchema.parse({ ...content, business: { ...business, logo } }),
  );
}

/** `key` stays in the sender's browser and is what allows switching the link off. */
export async function createShare(document: SharedDocument) {
  const token = randomSecret();
  const key = randomSecret();
  const { error } = await supabaseAdmin
    .from("shared_documents")
    .insert({ token, switch_off_hash: await sha256(key), document });
  if (error) fail("Couldn't create the link", error);
  return { token, key };
}

/** null when the link was switched off or never existed. */
export async function readShare(token: string): Promise<SharedView | null> {
  const { data, error } = await supabaseAdmin
    .from("shared_documents")
    .select("document, switch_off_hash")
    .eq("token", token)
    .maybeSingle();
  if (error) fail("Couldn't read the link", error);
  if (!data?.document) return null;
  // Also covers quote copies made while they still carried bank details.
  const document = withoutQuoteBankDetails(sharedSchema.parse(data.document));
  if (document.kind !== "invoice") return document;
  return { ...document, ...(await settled(token, data.switch_off_hash, document.id)) };
}

/**
 * What has been paid and credited on a shared invoice since its copy was made. The owner is the
 * account that holds the link's switch-off key; any other row naming the token is ignored.
 */
async function settled(token: string, hash: string, invoiceId: string) {
  const links = await supabaseAdmin
    .from("share_links")
    .select("user_id, switch_off_key")
    .eq("token", token)
    .eq("document_id", invoiceId);
  if (links.error) fail("Couldn't read the link", links.error);
  let owner = "";
  for (const link of links.data) {
    if ((await sha256(link.switch_off_key)) === hash) owner = link.user_id;
  }
  if (!owner) return {};
  const [invoice, payments, notes] = await Promise.all([
    supabaseAdmin
      .from("documents")
      .select("content")
      .eq("user_id", owner)
      .eq("id", invoiceId)
      .maybeSingle(),
    supabaseAdmin.from("payments").select("amount").eq("user_id", owner).eq("invoice_id", invoiceId),
    supabaseAdmin
      .from("credit_notes")
      .select("content")
      .eq("user_id", owner)
      .eq("invoice_id", invoiceId),
  ]);
  const failed = invoice.error ?? payments.error ?? notes.error;
  if (failed || !payments.data || !notes.data) fail("Couldn't read the link", failed);
  let credited = 0;
  let creditedAfterPaid = 0;
  for (const row of notes.data) {
    const note = row.content as { difference: number; vat: number; afterPaid?: boolean };
    credited += note.difference + note.vat;
    if (note.afterPaid) creditedAfterPaid += note.difference + note.vat;
  }
  return {
    paid: (invoice.data?.content as { paid?: boolean } | undefined)?.paid === true,
    received: payments.data.reduce((sum, payment) => sum + payment.amount, 0),
    credited,
    creditedAfterPaid,
  };
}

/** Deletes the online copy. The link then shows that it is no longer available. */
export async function switchOffShare(token: string, key: string) {
  const { data, error } = await supabaseAdmin
    .from("shared_documents")
    .update({ document: null })
    .eq("token", token)
    .eq("switch_off_hash", await sha256(key))
    .select("token");
  if (error || !data?.length) fail("Couldn't switch the link off", error);
}
