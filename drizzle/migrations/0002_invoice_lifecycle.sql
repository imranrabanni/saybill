-- Existing invoices: already shared or paid ones are Issued, the rest Draft (before the locks exist).
UPDATE public.documents d
SET content = d.content || jsonb_build_object('status',
  CASE WHEN d.content ->> 'paid' = 'true' OR EXISTS (
    SELECT 1 FROM public.share_links l WHERE l.user_id = d.user_id AND l.document_id = d.id
  ) THEN 'issued' ELSE 'draft' END)
WHERE d.id LIKE 'invoice-%';

-- Highest number ever used, so deleting a quote never frees its number.
CREATE TABLE public.document_counters (
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('quote', 'invoice')),
  last bigint NOT NULL,
  PRIMARY KEY (user_id, kind)
);
REVOKE ALL ON public.document_counters FROM anon, authenticated;
GRANT SELECT ON public.document_counters TO authenticated;
GRANT ALL ON public.document_counters TO service_role;
ALTER TABLE public.document_counters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads" ON public.document_counters FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
INSERT INTO public.document_counters (user_id, kind, last)
SELECT user_id, split_part(id, '-', 1), max(split_part(id, '-', 2)::bigint)
FROM public.documents GROUP BY 1, 2;

CREATE FUNCTION public.count_document_number() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  k text := split_part(NEW.id, '-', 1);
  n text := split_part(NEW.id, '-', 2);
BEGIN
  INSERT INTO document_counters (user_id, kind, last) VALUES (NEW.user_id, k, n::bigint)
  ON CONFLICT (user_id, kind) DO UPDATE SET last = excluded.last
    WHERE document_counters.last < excluded.last;
  IF NOT FOUND THEN RAISE EXCEPTION 'That document number has already been used'; END IF;
  IF NEW.content ->> 'number' IS DISTINCT FROM
    (CASE k WHEN 'quote' THEN 'Q-' ELSE 'INV-' END) || lpad(n, greatest(3, length(n)), '0') THEN
    RAISE EXCEPTION 'The document number does not match';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.count_document_number() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER documents_count_number BEFORE INSERT ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.count_document_number();

-- What the app may do to a document. Database maintenance roles are not restricted.
CREATE FUNCTION public.guard_document() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  kind text;
  before jsonb;
  after jsonb;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.id LIKE 'invoice-%' THEN
      IF NEW.content ->> 'status' IS DISTINCT FROM 'draft' OR NEW.content ->> 'paid' = 'true' THEN
        RAISE EXCEPTION 'A new invoice starts as a draft';
      END IF;
      IF NEW.content ->> 'quoteId' IS NOT NULL THEN
        PERFORM 1 FROM documents q WHERE q.user_id = NEW.user_id
          AND q.id = NEW.content ->> 'quoteId' AND q.id LIKE 'quote-%'
          AND q.content ->> 'cancelled' IS DISTINCT FROM 'true' FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'That quote cannot be approved'; END IF;
      END IF;
      IF NEW.content ->> 'additionalTo' IS NOT NULL THEN
        PERFORM 1 FROM documents o WHERE o.user_id = NEW.user_id
          AND o.id = NEW.content ->> 'additionalTo' AND o.id LIKE 'invoice-%'
          AND o.content ->> 'status' = 'issued';
        IF NOT FOUND THEN RAISE EXCEPTION 'Additional invoices need an issued invoice'; END IF;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  kind := split_part(OLD.id, '-', 1);

  IF TG_OP = 'DELETE' THEN
    IF kind <> 'quote' THEN RAISE EXCEPTION 'Invoices cannot be deleted'; END IF;
    IF EXISTS (SELECT 1 FROM documents i WHERE i.user_id = OLD.user_id AND i.quote_id = OLD.id) THEN
      RAISE EXCEPTION 'An approved quote cannot be deleted';
    END IF;
    RETURN OLD;
  END IF;

  IF NEW.id <> OLD.id OR NEW.user_id <> OLD.user_id THEN
    RAISE EXCEPTION 'A document cannot be moved or renumbered';
  END IF;
  IF NEW.content = OLD.content THEN RETURN NEW; END IF;

  IF kind = 'quote' THEN
    -- The only change to a quote is cancelling it.
    IF NEW.content ->> 'cancelled' IS DISTINCT FROM 'true'
      OR NEW.content - 'cancelled' <> OLD.content - 'cancelled'
      OR EXISTS (SELECT 1 FROM documents i WHERE i.user_id = OLD.user_id AND i.quote_id = OLD.id) THEN
      RAISE EXCEPTION 'This quote cannot be changed';
    END IF;
  ELSIF OLD.content ->> 'status' = 'issued' THEN
    IF NEW.content - 'paid' <> OLD.content - 'paid' THEN
      RAISE EXCEPTION 'An issued invoice cannot be changed';
    END IF;
  ELSIF NEW.content ->> 'status' = 'issued' THEN
    IF NEW.content - 'status' <> OLD.content - 'status' THEN
      RAISE EXCEPTION 'Issuing cannot change the invoice';
    END IF;
  ELSE
    before := coalesce(OLD.content -> 'amendments', '[]'::jsonb);
    after := coalesce(NEW.content -> 'amendments', '[]'::jsonb);
    IF NEW.content ->> 'status' IS DISTINCT FROM 'draft'
      OR NEW.content ->> 'paid' = 'true'
      OR jsonb_array_length(after) <> jsonb_array_length(before) + 1
      OR after - (-1) <> before
      OR coalesce(trim(after -> -1 ->> 'reason'), '') = ''
      OR (NEW.content -> 'number') IS DISTINCT FROM (OLD.content -> 'number')
      OR (NEW.content -> 'id') IS DISTINCT FROM (OLD.content -> 'id')
      OR (NEW.content -> 'kind') IS DISTINCT FROM (OLD.content -> 'kind')
      OR (NEW.content -> 'quoteId') IS DISTINCT FROM (OLD.content -> 'quoteId')
      OR (NEW.content -> 'additionalTo') IS DISTINCT FROM (OLD.content -> 'additionalTo')
      OR (NEW.content -> 'originalNumber') IS DISTINCT FROM (OLD.content -> 'originalNumber') THEN
      RAISE EXCEPTION 'A draft can only be amended with a reason';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER documents_guard BEFORE INSERT OR UPDATE OR DELETE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.guard_document();
GRANT DELETE ON public.documents TO authenticated;

CREATE TABLE public.credit_notes (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL CHECK (id ~ '^credit-[0-9]+-[0-9]+$'),
  content jsonb NOT NULL,
  invoice_id text GENERATED ALWAYS AS (content ->> 'invoiceId') STORED NOT NULL,
  position bigint GENERATED ALWAYS AS IDENTITY,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (user_id, invoice_id) REFERENCES public.documents (user_id, id)
);
CREATE INDEX credit_notes_invoice_idx ON public.credit_notes (user_id, invoice_id);
CREATE INDEX credit_notes_position_idx ON public.credit_notes (user_id, position);
REVOKE ALL ON public.credit_notes FROM anon, authenticated;
GRANT SELECT, INSERT ON public.credit_notes TO authenticated;
GRANT ALL ON public.credit_notes TO service_role;
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner only" ON public.credit_notes FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- Locked once made. The id carries the note's place in line, so two screens working from the
-- same figures cannot both credit them.
CREATE FUNCTION public.guard_credit_note() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE earlier bigint;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP <> 'INSERT' THEN RAISE EXCEPTION 'A credit note cannot be changed or deleted'; END IF;
  PERFORM 1 FROM documents d WHERE d.user_id = NEW.user_id
    AND d.id = NEW.content ->> 'invoiceId' AND d.id LIKE 'invoice-%'
    AND d.content ->> 'status' = 'issued';
  IF NOT FOUND THEN RAISE EXCEPTION 'Credit notes need an issued invoice'; END IF;
  SELECT count(*) INTO earlier FROM credit_notes c
    WHERE c.user_id = NEW.user_id AND c.invoice_id = NEW.content ->> 'invoiceId';
  IF NEW.id <> 'credit-' || split_part(NEW.content ->> 'invoiceId', '-', 2) || '-' || (earlier + 1)
    OR coalesce(trim(NEW.content ->> 'reason'), '') = '' THEN
    RAISE EXCEPTION 'That credit note is out of date or has no reason';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER credit_notes_guard BEFORE INSERT OR UPDATE OR DELETE ON public.credit_notes
  FOR EACH ROW EXECUTE FUNCTION public.guard_credit_note();

CREATE FUNCTION public.guard_share_link() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM documents d WHERE d.user_id = NEW.user_id AND d.id = NEW.document_id
       AND CASE WHEN d.id LIKE 'invoice-%' THEN d.content ->> 'status' = 'issued'
                ELSE d.content ->> 'cancelled' IS DISTINCT FROM 'true' END)
    OR EXISTS (SELECT 1 FROM credit_notes c WHERE c.user_id = NEW.user_id AND c.id = NEW.document_id)
  THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'That document cannot be shared';
END $$;
CREATE TRIGGER share_links_guard BEFORE INSERT OR UPDATE ON public.share_links
  FOR EACH ROW EXECUTE FUNCTION public.guard_share_link();

-- AI requests per account per day (UAE time). Only the function below can change the count.
CREATE TABLE public.ai_usage (
  user_id uuid NOT NULL,
  day date NOT NULL,
  requests integer NOT NULL,
  PRIMARY KEY (user_id, day)
);
REVOKE ALL ON public.ai_usage FROM anon, authenticated;
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.use_ai_request() RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  used integer;
BEGIN
  IF uid IS NULL THEN RETURN false; END IF;
  INSERT INTO ai_usage (user_id, day, requests)
  VALUES (uid, (now() AT TIME ZONE 'Asia/Dubai')::date, 1)
  ON CONFLICT (user_id, day) DO UPDATE SET requests = ai_usage.requests + 1
    WHERE ai_usage.requests < 30
  RETURNING requests INTO used;
  RETURN used IS NOT NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.use_ai_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.use_ai_request() TO authenticated;