BEGIN;
-- A credit receives an independent snapshot of its time invoice's current classification.
CREATE FUNCTION project_time_credit_posting_assignment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE target UUID;
BEGIN
 IF TG_OP<>'UPDATE' OR TG_TABLE_SCHEMA<>'public' OR TG_TABLE_NAME<>'sales_document'
 OR OLD.status<>'DRAFT' OR NEW.status<>'POSTED' OR NEW.kind<>'CREDIT_NOTE' THEN
  RAISE EXCEPTION 'invalid time credit posting transition' USING ERRCODE='AL004';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.project_time_invoice
 WHERE company_id=NEW.company_id AND invoice_id=NEW.credited_document_id AND status='ACTIVE') THEN RETURN NEW; END IF;
 IF NEW.company_id IS DISTINCT FROM public.app_tenant_id()
 OR coalesce(public.app_module_level('sales'),'none')<>'write'
 OR coalesce(public.app_module_level('accounting'),'none')<>'write' THEN
  RAISE EXCEPTION 'time credit posting scope unavailable' USING ERRCODE='42501';
 END IF;
 PERFORM 1 FROM public.journal_entry WHERE company_id=NEW.company_id
 AND id=NEW.journal_entry_id AND source_type='SALES_DOCUMENT'
 AND source_id=NEW.id AND reverses_entry_id IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'time credit journal mismatch' USING ERRCODE='AL004'; END IF;
 SELECT x.project_id INTO target FROM public.sales_document d
 JOIN public.project_entry_assignment x ON x.company_id=d.company_id AND x.entry_id=d.journal_entry_id
 WHERE d.company_id=NEW.company_id AND d.id=NEW.credited_document_id
 AND d.kind='INVOICE' AND d.status='POSTED' FOR SHARE OF x;
 IF target IS NULL THEN RETURN NEW; END IF;
 -- Existing guards require an active project and audit the independent revision-one assignment.
 INSERT INTO public.project_entry_assignment(id,company_id,entry_id,project_id,revision,updated_at)
 VALUES(gen_random_uuid(),NEW.company_id,NEW.journal_entry_id,target,1,clock_timestamp());
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION project_time_credit_posting_assignment() FROM PUBLIC;
CREATE TRIGGER project_time_credit_posting_assignment AFTER UPDATE OF status ON sales_document
FOR EACH ROW WHEN(OLD.status='DRAFT' AND NEW.status='POSTED' AND NEW.kind='CREDIT_NOTE')
EXECUTE FUNCTION project_time_credit_posting_assignment();
COMMIT;
