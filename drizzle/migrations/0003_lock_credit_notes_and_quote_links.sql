REVOKE INSERT ON public.credit_notes FROM authenticated;

-- Hold the document while a link is saved, so cancelling it waits and then sees the link.
CREATE OR REPLACE FUNCTION public.guard_share_link() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN RETURN NEW; END IF;
  PERFORM 1 FROM documents d WHERE d.user_id = NEW.user_id AND d.id = NEW.document_id
    AND CASE WHEN d.id LIKE 'invoice-%' THEN d.content ->> 'status' = 'issued'
             ELSE d.content ->> 'cancelled' IS DISTINCT FROM 'true' END
    FOR SHARE;
  IF FOUND THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM credit_notes c WHERE c.user_id = NEW.user_id AND c.id = NEW.document_id)
  THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'That document cannot be shared';
END $$;

-- The stored key must match the copy's, so a row holding someone else's link switches nothing off.
CREATE FUNCTION public.switch_off_quote_link() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE shared_documents s SET document = NULL FROM share_links l
  WHERE l.user_id = OLD.user_id AND l.document_id = OLD.id AND s.token = l.token
    AND s.switch_off_hash = encode(sha256(convert_to(l.switch_off_key, 'UTF8')), 'hex');
  DELETE FROM share_links WHERE user_id = OLD.user_id AND document_id = OLD.id;
  RETURN NULL;
END $$;
REVOKE EXECUTE ON FUNCTION public.switch_off_quote_link() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER documents_quote_deleted AFTER DELETE ON public.documents
  FOR EACH ROW WHEN (OLD.id LIKE 'quote-%') EXECUTE FUNCTION public.switch_off_quote_link();
CREATE TRIGGER documents_quote_cancelled AFTER UPDATE ON public.documents
  FOR EACH ROW WHEN (OLD.id LIKE 'quote-%' AND NEW.content ->> 'cancelled' = 'true')
  EXECUTE FUNCTION public.switch_off_quote_link();