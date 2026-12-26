// Sharing one saved document by link: what gets stored online, and the email that carries it.
import { z } from "zod";

import { creditNoteName } from "./credit";
import { documentTitle, type Titled } from "./document";
import { VAT_CHOICES } from "./money";

const text = z.string().max(5000);
const fils = z.number().int();

const businessSchema = z.object({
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
});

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
        vat: z.enum(VAT_CHOICES).optional(),
      }),
    )
    .max(200),
  vatEnabled: z.boolean().optional(),
  advance: text,
  clientTrn: text.optional(),
  clientTin: text.optional(),
  supplyDate: text.optional(),
  originalNumber: text.optional(),
  business: businessSchema,
});

export const sharedCreditNoteSchema = z.object({
  id: text,
  kind: z.literal("creditNote"),
  number: text,
  invoiceId: text,
  invoiceNumber: text,
  invoiceDate: text,
  issueDate: text,
  reason: text,
  lines: z
    .array(
      z.object({ itemId: text, description: text, quantity: text, net: fils, vat: fils }),
    )
    .max(200),
  originalValue: fils,
  difference: fils,
  correctedValue: fils,
  vat: fils,
  clientName: text,
  clientAddress: text,
  clientContact: text,
  clientEmail: text,
  clientTrn: text.optional(),
  taxInvoice: z.boolean().optional(),
  business: businessSchema,
});

/** A quote or invoice, or a credit note. */
export const sharedSchema = z.union([sharedDocumentSchema, sharedCreditNoteSchema]);

export type SharedDocument = z.infer<typeof sharedSchema>;

/** A link's document, with what has been paid and credited on an invoice as of now. */
export type SharedView = SharedDocument & {
  paid?: boolean;
  received?: number;
  credited?: number;
  creditedAfterPaid?: number;
};

/** Quotes never show bank details, so a shared quote doesn't carry them either. */
export function withoutQuoteBankDetails(document: SharedDocument): SharedDocument {
  if (document.kind !== "quote") return document;
  return {
    ...document,
    business: {
      ...document.business,
      bankName: "",
      accountTitle: "",
      accountNumber: "",
      iban: "",
      swift: "",
    },
  };
}

const NAMES = { QUOTE: "Quote", INVOICE: "Invoice", "TAX INVOICE": "Tax Invoice" } as const;

type Named = { number: string; business: { name: string; trn: string } } & (
  | Pick<Titled, "kind" | "items">
  | { kind: "creditNote"; taxInvoice?: boolean | undefined }
);

export const documentName = (doc: Named) =>
  doc.kind === "creditNote" ? creditNoteName(doc) : NAMES[documentTitle(doc)];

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
