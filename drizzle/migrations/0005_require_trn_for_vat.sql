-- VAT (5% or zero-rated) may only be charged by a business with a TRN.
CREATE FUNCTION public.is_trn(value text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(
    regexp_replace(translate(value, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[[:space:]-]', '', 'g')
      ~ '^[0-9]{15}$',
    false)
$$;

CREATE FUNCTION public.guard_document_vat() RETURNS trigger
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
        CASE WHEN NEW.content ->> 'vatEnabled' = 'false' THEN 'exempt' ELSE 'standard' END)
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

CREATE TRIGGER documents_vat BEFORE INSERT OR UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.guard_document_vat();