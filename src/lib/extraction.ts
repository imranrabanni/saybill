import { z } from "zod";

// What the AI is allowed to return: facts found in the text, or null. No totals.
export const extractionSchema = z.object({
  client_name: z.string().nullable(),
  client_contact: z.string().nullable(),
  client_address: z.string().nullable(),
  client_email: z.string().nullable(),
  reference: z.string().nullable(),
  scope: z.string().nullable(),
  items: z.array(
    z.object({
      code: z.string().nullable(),
      description: z.string(),
      quantity: z.string().nullable(),
      unit_price: z.string().nullable(),
      price_includes_vat: z.boolean(),
      vat_treatment: z.enum(["standard", "zero", "exempt", "outOfScope"]).nullable(),
    }),
  ),
  due_in_days: z.number().int().nullable(),
  due_date: z.string().nullable(),
  advance: z.string().nullable(),
  foreign_currency: z.string().nullable(),
});

export type Extraction = z.infer<typeof extractionSchema>;
