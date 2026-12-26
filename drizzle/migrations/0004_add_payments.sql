CREATE TABLE public.payments (
  user_id uuid NOT NULL,
  id uuid NOT NULL,
  invoice_id text NOT NULL,
  paid_on date NOT NULL,
  amount bigint NOT NULL CHECK (amount > 0),
  method text NOT NULL CHECK (method IN ('bank_transfer', 'cash', 'cheque', 'card', 'other')),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  marked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, invoice_id) REFERENCES public.documents (user_id, id)
);
CREATE INDEX payments_invoice_idx ON public.payments (user_id, invoice_id);
REVOKE ALL ON public.payments FROM anon, authenticated;
GRANT SELECT, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads" ON public.payments FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Owner deletes" ON public.payments FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Adds or corrects one payment. The invoice is held meanwhile, so two screens can't both pay the
-- same balance. p_total is the invoice's total in fils, worked out by the server from the invoice.
CREATE FUNCTION public.save_payment(
  p_user uuid, p_id uuid, p_invoice text, p_total bigint, p_date date,
  p_amount bigint, p_method text, p_note text, p_marked boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  credited bigint;
  others bigint;
  earlier bigint;
BEGIN
  PERFORM 1 FROM documents d WHERE d.user_id = p_user AND d.id = p_invoice
    AND d.id LIKE 'invoice-%' AND d.content ->> 'status' = 'issued'
    AND d.content ->> 'paid' IS DISTINCT FROM 'true'
    FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payments need an issued invoice that is not already paid'; END IF;
  SELECT coalesce(sum((c.content ->> 'difference')::bigint + (c.content ->> 'vat')::bigint), 0)
    INTO credited FROM credit_notes c WHERE c.user_id = p_user AND c.invoice_id = p_invoice;
  SELECT coalesce(sum(p.amount), 0) INTO others FROM payments p
    WHERE p.user_id = p_user AND p.invoice_id = p_invoice AND p.id <> p_id;
  SELECT p.amount INTO earlier FROM payments p WHERE p.user_id = p_user AND p.id = p_id;
  -- A correction may lower an amount even after a credit note has shrunk the balance.
  IF p_amount > greatest(p_total - credited - others, coalesce(earlier, 0)) THEN
    RAISE EXCEPTION 'A payment cannot be more than the balance due';
  END IF;
  INSERT INTO payments AS p (user_id, id, invoice_id, paid_on, amount, method, note, marked)
  VALUES (p_user, p_id, p_invoice, p_date, p_amount, p_method, p_note, p_marked)
  ON CONFLICT (user_id, id) DO UPDATE
    SET paid_on = excluded.paid_on, amount = excluded.amount,
        method = excluded.method, note = excluded.note
    WHERE p.invoice_id = excluded.invoice_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'That payment belongs to another invoice'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_payment(uuid, uuid, text, bigint, date, bigint, text, text, boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_payment(uuid, uuid, text, bigint, date, bigint, text, text, boolean)
  TO service_role;