CREATE TABLE public.shared_documents (
  token text PRIMARY KEY,
  switch_off_hash text NOT NULL,
  -- Read-only copy of one quote or invoice; NULL once the link is switched off.
  document jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.shared_documents TO service_role;
ALTER TABLE public.shared_documents ENABLE ROW LEVEL SECURITY;