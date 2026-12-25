CREATE TABLE public.business_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  details jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.documents (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL CHECK (id ~ '^(quote|invoice)-[0-9]+$'),
  content jsonb NOT NULL,
  quote_id text GENERATED ALWAYS AS (content ->> 'quoteId') STORED,
  position bigint GENERATED ALWAYS AS IDENTITY,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);
CREATE UNIQUE INDEX documents_one_invoice_per_quote ON public.documents (user_id, quote_id) WHERE quote_id IS NOT NULL;
CREATE INDEX documents_owner_position_idx ON public.documents (user_id, position);

CREATE TABLE public.logos (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL,
  image text NOT NULL,
  PRIMARY KEY (user_id, id)
);

CREATE TABLE public.share_links (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  document_id text NOT NULL,
  token text NOT NULL,
  switch_off_key text NOT NULL,
  PRIMARY KEY (user_id, document_id)
);

REVOKE ALL ON public.business_settings, public.documents, public.logos, public.share_links FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.business_settings, public.documents TO authenticated;
GRANT SELECT, INSERT ON public.logos TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.share_links TO authenticated;
GRANT ALL ON public.business_settings, public.documents, public.logos, public.share_links TO service_role;

ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner only" ON public.business_settings FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Owner only" ON public.documents FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Owner only" ON public.logos FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Owner only" ON public.share_links FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));