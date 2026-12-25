// The only code that touches the shared copies. The table has no public access rules, so a
// visitor can only get the one document whose long random link they hold.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { sharedDocumentSchema, type SharedDocument } from "./share";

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
export async function readShare(token: string): Promise<SharedDocument | null> {
  const { data, error } = await supabaseAdmin
    .from("shared_documents")
    .select("document")
    .eq("token", token)
    .maybeSingle();
  if (error) fail("Couldn't read the link", error);
  return data?.document ? sharedDocumentSchema.parse(data.document) : null;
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
