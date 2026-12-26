-- Only a real "false" means the old VAT switch was off, as the app reads it: the text "false" must
-- not get a document past the check while the app still charges VAT on it.
CREATE OR REPLACE FUNCTION public.guard_document_vat() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated', 'service_role') THEN RETURN NEW; END IF;
  -- Saved documents keep their figures: only new ones, and amending or issuing a draft, are checked.
  IF TG_OP = 'UPDATE' THEN
    IF OLD.id NOT LIKE 'invoice-%' OR OLD.content ->> 'status' = 'issued'
      OR NEW.content = OLD.content THEN
      RETURN NEW;
    END IF;
  END IF;
  -- A line without its own choice takes it from the old document-wide switch.
  IF EXISTS (
      SELECT 1 FROM jsonb_array_elements(coalesce(NEW.content -> 'items', '[]'::jsonb)) AS line
      WHERE coalesce(line ->> 'vat',
        CASE WHEN NEW.content -> 'vatEnabled' = 'false'::jsonb THEN 'exempt' ELSE 'standard' END)
        IN ('standard', 'zero'))
    AND NOT (
      public.is_trn(NEW.content -> 'business' ->> 'trn')
      AND EXISTS (SELECT 1 FROM public.business_settings b
        WHERE b.user_id = NEW.user_id AND public.is_trn(b.details ->> 'trn')))
  THEN
    RAISE EXCEPTION 'VAT needs a business TRN';
  END IF;
  RETURN NEW;
END $$;