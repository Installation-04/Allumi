BEGIN;
ALTER INDEX project_time_invoice_source_company_id_batch_id_source_entry_id RENAME TO project_time_invoice_source_company_id_batch_id_source_entr_key;
CREATE OR REPLACE FUNCTION project_time_invoice_document_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE cid UUID;did UUID;
BEGIN
 IF TG_TABLE_NAME='sales_document' THEN cid:=OLD.company_id;did:=OLD.id; ELSE cid:=coalesce(NEW.company_id,OLD.company_id);did:=coalesce(NEW.document_id,OLD.document_id); END IF;
 IF TG_TABLE_NAME<>'sales_document' AND TG_OP='UPDATE' THEN
  IF EXISTS(SELECT 1 FROM public.project_time_invoice WHERE company_id=OLD.company_id AND invoice_id=OLD.document_id AND status='ACTIVE') THEN RAISE EXCEPTION 'time invoice line identity is immutable' USING ERRCODE='AL004'; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.project_time_invoice WHERE company_id=cid AND invoice_id=did AND status='ACTIVE') THEN
  IF TG_TABLE_NAME<>'sales_document' THEN RAISE EXCEPTION 'time invoice lines are frozen' USING ERRCODE='AL004'; END IF;
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'release time before deleting draft' USING ERRCODE='AL004'; END IF;
  IF NEW.status='DRAFT' THEN RAISE EXCEPTION 'time invoice draft is frozen' USING ERRCODE='AL004'; END IF;
  IF OLD.status='DRAFT' AND (NEW.contact_id,NEW.issue_date,NEW.due_date,NEW.reference,NEW.memo,NEW.terms,NEW.subtotal_cents,NEW.tax_total_cents,NEW.total_cents,NEW.tax_rounding,NEW.locale,NEW.currency) IS DISTINCT FROM(OLD.contact_id,OLD.issue_date,OLD.due_date,OLD.reference,OLD.memo,OLD.terms,OLD.subtotal_cents,OLD.tax_total_cents,OLD.total_cents,OLD.tax_rounding,OLD.locale,OLD.currency) THEN RAISE EXCEPTION 'time invoice snapshot is immutable' USING ERRCODE='AL004'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION project_time_invoice_document_guard() FROM PUBLIC;
COMMIT;
