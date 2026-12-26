// A signed-in person's records in the database. Row level security limits every query to the
// signed-in account; writes also name the owner, so another session can't receive them.
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import { saveCreditNote } from "./credit.functions";
import type { Business, Payment, PaymentMethod } from "./document";
import { savePayment } from "./payment.functions";
import type {
  Account,
  AccountRecords,
  ShareLink,
  StoredCreditNote,
  StoredDoc,
} from "./storage";

const PAGE = 1000;

/** Every row, however many requests the database's page limit makes that. */
async function all<T>(
  page: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    count: number | null;
    error: unknown;
  }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, count, error } = await page(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data?.length || rows.length >= (count ?? 0)) return rows;
  }
}

async function loadRecords(userId: string): Promise<AccountRecords> {
  const exact = { count: "exact" } as const;
  const [
    settings,
    documentRows,
    logoRows,
    linkRows,
    noteRows,
    paymentRows,
    counterRows,
  ] = await Promise.all([
    supabase.from("business_settings").select("details").eq("user_id", userId).maybeSingle(),
    all((from, to) =>
      supabase
        .from("documents")
        .select("content", exact)
        .eq("user_id", userId)
        .order("position")
        .range(from, to),
    ),
    all((from, to) =>
      supabase
        .from("logos")
        .select("id, image", exact)
        .eq("user_id", userId)
        .order("id")
        .range(from, to),
    ),
    all((from, to) =>
      supabase
        .from("share_links")
        .select("document_id, token, switch_off_key", exact)
        .eq("user_id", userId)
        .order("document_id")
        .range(from, to),
    ),
    all((from, to) =>
      supabase
        .from("credit_notes")
        .select("content", exact)
        .eq("user_id", userId)
        .order("position")
        .range(from, to),
    ),
    all((from, to) =>
      supabase
        .from("payments")
        .select("id, invoice_id, paid_on, amount, method, note, marked", exact)
        .eq("user_id", userId)
        .order("created_at")
        .order("id")
        .range(from, to),
    ),
    supabase.from("document_counters").select("kind, last").eq("user_id", userId),
  ]);
  // Another tab may have signed in as someone else while this was loading.
  const { data: session } = await supabase.auth.getSession();
  if (session.session?.user.id !== userId) throw new Error("The sign-in changed");
  if (settings.error) throw settings.error;
  if (counterRows.error) throw counterRows.error;

  const documents = documentRows.map((row) => row.content as unknown as StoredDoc);
  // Kept by the database, so deleting a quote never frees its number.
  const counters = { quote: 0, invoice: 0 };
  for (const row of counterRows.data) counters[row.kind as keyof typeof counters] = row.last;
  return {
    business: (settings.data?.details ?? {}) as Partial<Business>,
    data: {
      counters,
      documents,
      creditNotes: noteRows.map((row) => row.content as unknown as StoredCreditNote),
      payments: paymentRows.map(
        (row): Payment => ({
          id: row.id,
          invoiceId: row.invoice_id,
          date: row.paid_on,
          amount: row.amount,
          method: row.method as PaymentMethod,
          note: row.note,
          marked: row.marked,
        }),
      ),
      logos: Object.fromEntries(logoRows.map((row) => [row.id, row.image])),
    },
    links: Object.fromEntries(
      linkRows.map((row): [string, ShareLink] => [
        row.document_id,
        { token: row.token, key: row.switch_off_key },
      ]),
    ),
  };
}

async function persist(userId: string, next: AccountRecords, previous: AccountRecords) {
  const check = ({ error }: { error: unknown }) => {
    if (error) throw error;
  };

  if (next.business !== previous.business) {
    check(
      await supabase.from("business_settings").upsert({
        user_id: userId,
        details: next.business as unknown as NonNullable<Json>,
        updated_at: new Date().toISOString(),
      }),
    );
  }

  if (next.data !== previous.data) {
    const logos = Object.entries(next.data.logos)
      .filter(([id]) => !previous.data.logos[id])
      .map(([id, image]) => ({ user_id: userId, id, image }));
    if (logos.length) {
      check(
        await supabase
          .from("logos")
          .upsert(logos, { onConflict: "user_id,id", ignoreDuplicates: true }),
      );
    }
    const before = new Map(previous.data.documents.map((doc) => [doc.id, doc]));
    for (const doc of next.data.documents) {
      const old = before.get(doc.id);
      if (old === doc) continue;
      const content = doc as unknown as NonNullable<Json>;
      if (!old) {
        // A plain insert: a number already used elsewhere is refused, never overwritten.
        check(await supabase.from("documents").insert({ user_id: userId, id: doc.id, content }));
      } else {
        const { data, error } = await supabase
          .from("documents")
          .update({ content })
          .eq("user_id", userId)
          .eq("id", doc.id)
          .select("id");
        if (error || !data.length) throw error ?? new Error("Document not updated");
      }
    }
    const kept = new Set(next.data.documents.map((doc) => doc.id));
    for (const doc of previous.data.documents) {
      if (kept.has(doc.id)) continue;
      const { data, error } = await supabase
        .from("documents")
        .delete()
        .eq("user_id", userId)
        .eq("id", doc.id)
        .select("id");
      if (error || !data.length) throw error ?? new Error("Document not deleted");
    }
    const earlier = new Set(previous.data.creditNotes.map((note) => note.id));
    for (const note of next.data.creditNotes) {
      if (earlier.has(note.id)) continue;
      await saveCreditNote({
        data: {
          ownerId: userId,
          id: note.id,
          invoiceId: note.invoiceId,
          reason: note.reason,
          issueDate: note.issueDate,
          lines: note.lines.map(({ itemId, quantity, net }) => ({ itemId, quantity, net })),
        },
      });
    }
    const paid = new Map(previous.data.payments.map((payment) => [payment.id, payment]));
    for (const payment of next.data.payments) {
      if (paid.get(payment.id) === payment) continue;
      await savePayment({ data: { ownerId: userId, ...payment } });
    }
    const left = new Set(next.data.payments.map((payment) => payment.id));
    for (const payment of previous.data.payments) {
      if (left.has(payment.id)) continue;
      const { data, error } = await supabase
        .from("payments")
        .delete()
        .eq("user_id", userId)
        .eq("id", payment.id)
        .select("id");
      if (error || !data.length) throw error ?? new Error("Payment not deleted");
    }
  }

  if (next.links !== previous.links) {
    for (const [documentId, link] of Object.entries(next.links)) {
      if (previous.links[documentId] === link) continue;
      // A plain insert: a link made on another screen is never replaced and left online.
      check(
        await supabase.from("share_links").insert({
          user_id: userId,
          document_id: documentId,
          token: link.token,
          switch_off_key: link.key,
        }),
      );
    }
    for (const documentId of Object.keys(previous.links)) {
      if (next.links[documentId]) continue;
      check(
        await supabase
          .from("share_links")
          .delete()
          .eq("user_id", userId)
          .eq("document_id", documentId),
      );
    }
  }
}

export async function openAccount(userId: string): Promise<Account> {
  return {
    userId,
    records: await loadRecords(userId),
    reload: () => loadRecords(userId),
    persist: (next, previous) => persist(userId, next, previous),
  };
}
