// Sharing one saved document by link: what gets stored online, and the email that carries it.
import { z } from "zod";

import { documentTitle, type SavedDoc } from "./document";

const text = z.string().max(5000);

/** The read-only copy. Anything not listed here (such as the link to a quote) is left out. */
export const sharedDocumentSchema = z.object({
  id: text,
  kind: z.enum(["quote", "invoice"]),
  number: text,
  clientName: text,
  clientAddress: text,
  clientContact: text,
  clientEmail: text,
  reference: text,
  scope: text,
  issueDate: text,
  dueDate: text,
  items: z
    .array(
      z.object({
        id: text,
        code: text,
        description: text,
        quantity: text,
        unitPrice: text,
        vatInclusive: z.boolean().optional(),
      }),
    )
    .max(200),
  vatEnabled: z.boolean(),
  advance: text,
  clientTrn: text.optional(),
  clientTin: text.optional(),
  supplyDate: text.optional(),
  business: z.object({
    name: text,
    address: text,
    phone: text,
    email: text,
    trn: text,
    tin: text.optional(),
    logo: z
      .string()
      .max(2_000_000)
      .regex(/^(data:image\/png;base64,[A-Za-z0-9+/=]+)?$/),
    bankName: text,
    accountTitle: text,
    accountNumber: text,
    iban: text,
    swift: text,
  }),
});

export type SharedDocument = z.infer<typeof sharedDocumentSchema>;

const NAMES = { QUOTE: "Quote", INVOICE: "Invoice", "TAX INVOICE": "Tax Invoice" } as const;

type Named = Pick<SavedDoc, "kind" | "number"> & { business: { name: string; trn: string } };

export const documentName = (doc: Pick<Named, "kind" | "business">) =>
  NAMES[documentTitle(doc.kind, doc.business)];

export const shareUrl = (origin: string, token: string) => `${origin}/share/${token}`;

export const emailSubject = (doc: Named) =>
  `${documentName(doc)} ${doc.number} from ${doc.business.name}`;

export function mailtoUrl(email: string, doc: Named, link: string): string {
  const body = [
    "Hello,",
    "",
    `Please find your ${documentName(doc).toLowerCase()} ${doc.number} here:`,
    link,
    "",
    "Thank you,",
    doc.business.name,
  ].join("\r\n");
  return mailto(email, emailSubject(doc), body);
}

export function mailto(email: string, subject: string, body: string): string {
  const to = encodeURIComponent(email.trim()).replace(/%40/g, "@");
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
