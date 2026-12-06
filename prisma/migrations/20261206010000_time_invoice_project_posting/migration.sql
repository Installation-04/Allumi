BEGIN;
-- Trigger-only capability: classify only the original journal linked by this posting.
CREATE FUNCTION project_time_invoice_posting_assignment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE target UUID;
BEGIN
 IF TG_OP<>'UPDATE' OR TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME<>'sales_document'
 OR OLD.status<>'DRAFT' OR NEW.status<>'POSTED' OR NEW.kind<>'INVOICE' THEN
  RAISE EXCEPTION 'invalid time invoice posting transition' USING ERRCODE='AL004';
 END IF;
 SELECT project_id INTO target FROM public.project_time_invoice
 WHERE company_id=NEW.company_id AND invoice_id=NEW.id AND status='ACTIVE';
 IF NOT FOUND THEN RETURN NEW; END IF;
 IF NEW.company_id IS DISTINCT FROM public.app_tenant_id()
 OR coalesce(public.app_module_level('sales'),'none')<>'write'
 OR coalesce(public.app_module_level('accounting'),'none')<>'write' THEN
  RAISE EXCEPTION 'time invoice posting scope unavailable' USING ERRCODE='42501';
 END IF;
 PERFORM 1 FROM public.journal_entry WHERE company_id=NEW.company_id
 AND id=NEW.journal_entry_id AND source_type='SALES_DOCUMENT'
 AND source_id=NEW.id AND reverses_entry_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'time invoice journal mismatch' USING ERRCODE='AL004'; END IF;
 -- The existing assignment guard locks and requires an active project; its audit is retained.
 INSERT INTO public.project_entry_assignment(id,company_id,entry_id,project_id,revision,updated_at)
 VALUES(gen_random_uuid(),NEW.company_id,NEW.journal_entry_id,target,1,clock_timestamp());
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION project_time_invoice_posting_assignment() FROM PUBLIC;
CREATE TRIGGER project_time_invoice_posting_assignment AFTER UPDATE OF status ON sales_document
FOR EACH ROW WHEN(OLD.status='DRAFT' AND NEW.status='POSTED' AND NEW.kind='INVOICE')
EXECUTE FUNCTION project_time_invoice_posting_assignment();
COMMIT;
