BEGIN;
ALTER TABLE time_entry ADD CONSTRAINT time_entry_company_id_id_key UNIQUE(company_id,id);
CREATE TABLE project_time_invoice (
 id UUID PRIMARY KEY, company_id UUID NOT NULL REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 project_id UUID NOT NULL, invoice_id UUID, original_invoice_id UUID NOT NULL, creation_key UUID NOT NULL,
 review_hash TEXT NOT NULL, project_revision INTEGER NOT NULL, hourly_rate_cents BIGINT NOT NULL,
 minutes BIGINT NOT NULL, subtotal_cents BIGINT NOT NULL, entry_count INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'ACTIVE', created_by_id UUID NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 CONSTRAINT project_time_invoice_company_id_id_key UNIQUE(company_id,id),
 CONSTRAINT project_time_invoice_company_id_creation_key_key UNIQUE(company_id,creation_key),
 CONSTRAINT project_time_invoice_company_id_invoice_id_key UNIQUE(company_id,invoice_id),
 CONSTRAINT project_time_invoice_project_fkey FOREIGN KEY(company_id,project_id) REFERENCES project(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT project_time_invoice_invoice_fkey FOREIGN KEY(company_id,invoice_id) REFERENCES sales_document(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT project_time_invoice_values CHECK(project_revision>0 AND hourly_rate_cents BETWEEN 1 AND 100000000000000 AND minutes>0 AND subtotal_cents BETWEEN 1 AND 100000000000000 AND entry_count BETWEEN 1 AND 100 AND review_hash ~ '^[0-9a-f]{64}$'),
 CONSTRAINT project_time_invoice_status CHECK((status='ACTIVE' AND invoice_id IS NOT NULL AND invoice_id=original_invoice_id) OR(status='DRAFT_DELETED' AND invoice_id IS NULL))
);
CREATE TABLE project_time_invoice_source (
 id UUID PRIMARY KEY,company_id UUID NOT NULL REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 batch_id UUID NOT NULL, time_entry_id UUID, source_entry_id UUID NOT NULL,
 revision INTEGER NOT NULL, minutes INTEGER NOT NULL,work_date DATE NOT NULL,
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 CONSTRAINT project_time_invoice_source_company_id_time_entry_id_key UNIQUE(company_id,time_entry_id),
 CONSTRAINT project_time_invoice_source_company_id_batch_id_source_entry_id_key UNIQUE(company_id,batch_id,source_entry_id),
 CONSTRAINT project_time_invoice_source_batch_fkey FOREIGN KEY(company_id,batch_id) REFERENCES project_time_invoice(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT project_time_invoice_source_time_fkey FOREIGN KEY(company_id,time_entry_id) REFERENCES time_entry(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT project_time_invoice_source_values CHECK(revision>0 AND minutes>0 AND(time_entry_id IS NULL OR time_entry_id=source_entry_id))
);
CREATE FUNCTION project_time_invoice_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE p project%ROWTYPE; d sales_document%ROWTYPE;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'time invoice history is immutable' USING ERRCODE='AL004'; END IF;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-'invoice_id'-'status') IS DISTINCT FROM(to_jsonb(OLD)-'invoice_id'-'status') OR OLD.status<>'ACTIVE' OR NEW.status<>'DRAFT_DELETED' OR NEW.invoice_id IS NOT NULL THEN RAISE EXCEPTION 'invalid time invoice transition' USING ERRCODE='AL004'; END IF;
  PERFORM 1 FROM sales_document WHERE company_id=OLD.company_id AND id=OLD.invoice_id AND status='DRAFT' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'only deleted drafts release time' USING ERRCODE='AL004'; END IF;
  RETURN NEW;
 END IF;
 IF NEW.status<>'ACTIVE' OR NEW.invoice_id IS NULL OR NEW.created_by_id IS DISTINCT FROM app_current_user_id() THEN RAISE EXCEPTION 'invalid time invoice origin' USING ERRCODE='AL004'; END IF;
 SELECT * INTO p FROM project WHERE company_id=NEW.company_id AND id=NEW.project_id FOR SHARE;
 SELECT * INTO d FROM sales_document WHERE company_id=NEW.company_id AND id=NEW.invoice_id FOR UPDATE;
 IF p.id IS NULL OR p.status<>'ACTIVE' OR p.revision<>NEW.project_revision OR d.id IS NULL OR d.kind<>'INVOICE' OR d.status<>'DRAFT' OR p.customer_id IS DISTINCT FROM d.contact_id OR d.subtotal_cents<>NEW.subtotal_cents OR NOT project_lock_customer(NEW.company_id,d.contact_id) THEN RAISE EXCEPTION 'invalid time invoice references' USING ERRCODE='AL004'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION project_time_invoice_source_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE b project_time_invoice%ROWTYPE;t time_entry%ROWTYPE;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'time source history is immutable' USING ERRCODE='AL004'; END IF;
 SELECT * INTO b FROM project_time_invoice WHERE company_id=NEW.company_id AND id=NEW.batch_id;
 IF TG_OP='UPDATE' THEN
  IF (to_jsonb(NEW)-'time_entry_id') IS DISTINCT FROM(to_jsonb(OLD)-'time_entry_id') OR OLD.time_entry_id IS NULL OR NEW.time_entry_id IS NOT NULL OR b.status<>'DRAFT_DELETED' THEN RAISE EXCEPTION 'invalid time source release' USING ERRCODE='AL004'; END IF;
  RETURN NEW;
 END IF;
 SELECT * INTO t FROM time_entry WHERE company_id=NEW.company_id AND id=NEW.time_entry_id FOR UPDATE;
 IF b.id IS NULL OR b.status<>'ACTIVE' OR t.id IS NULL OR t.project_id IS DISTINCT FROM b.project_id OR t.usage<>'BILLABLE' OR t.revision<>NEW.revision OR t.minutes<>NEW.minutes OR t.work_date<>NEW.work_date THEN RAISE EXCEPTION 'stale time invoice source' USING ERRCODE='AL004'; END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION project_time_invoice_complete() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE b project_time_invoice%ROWTYPE;n BIGINT;m BIGINT;reserved BIGINT;
BEGIN
 IF TG_TABLE_NAME='project_time_invoice' THEN SELECT * INTO b FROM project_time_invoice WHERE company_id=NEW.company_id AND id=NEW.id;
 ELSE SELECT * INTO b FROM project_time_invoice WHERE company_id=NEW.company_id AND id=NEW.batch_id; END IF;
 IF b.id IS NULL THEN RAISE EXCEPTION 'time invoice unavailable' USING ERRCODE='AL004'; END IF;
 SELECT count(*),coalesce(sum(minutes),0),count(time_entry_id) INTO n,m,reserved FROM project_time_invoice_source WHERE company_id=b.company_id AND batch_id=b.id;
 IF n<>b.entry_count OR m<>b.minutes OR round(m::numeric*b.hourly_rate_cents/60)<>b.subtotal_cents OR (b.status='ACTIVE' AND reserved<>n) OR(b.status='DRAFT_DELETED' AND reserved<>0) THEN RAISE EXCEPTION 'incomplete time invoice sources' USING ERRCODE='AL004'; END IF;
 IF b.status='DRAFT_DELETED' THEN
  IF EXISTS(SELECT 1 FROM sales_document WHERE company_id=b.company_id AND id=b.original_invoice_id) THEN RAISE EXCEPTION 'released invoice must be deleted' USING ERRCODE='AL004'; END IF;
 ELSIF (SELECT count(*) FROM sales_document_line WHERE company_id=b.company_id AND document_id=b.invoice_id AND quantity=1 AND amount_cents=b.subtotal_cents AND round(unit_price*100)=b.subtotal_cents)<>1 OR(SELECT count(*) FROM sales_document_line WHERE company_id=b.company_id AND document_id=b.invoice_id)<>1 THEN RAISE EXCEPTION 'time invoice line differs from sources' USING ERRCODE='AL004'; END IF;
 RETURN NULL;
END $$;
-- Trigger-only capability: protect time even when Sales RLS hides its reservation.
CREATE FUNCTION project_time_invoice_time_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.project_time_invoice_source WHERE company_id=OLD.company_id AND time_entry_id=OLD.id) THEN RAISE EXCEPTION 'reserved time is immutable' USING ERRCODE='AL004'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE FUNCTION project_time_invoice_linked(p_company UUID,p_invoice UUID) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_company IS DISTINCT FROM public.app_tenant_id() OR coalesce(public.app_module_level('sales'),'none')='none' THEN RAISE EXCEPTION 'invoice scope unavailable' USING ERRCODE='42501'; END IF;
 RETURN EXISTS(SELECT 1 FROM public.project_time_invoice WHERE company_id=p_company AND invoice_id=p_invoice AND status='ACTIVE');
END $$;
CREATE FUNCTION project_time_invoice_document_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE cid UUID;did UUID;
BEGIN
 IF TG_TABLE_NAME='sales_document' THEN cid:=OLD.company_id;did:=OLD.id; ELSE cid:=coalesce(NEW.company_id,OLD.company_id);did:=coalesce(NEW.document_id,OLD.document_id); END IF;
 IF EXISTS(SELECT 1 FROM public.project_time_invoice WHERE company_id=cid AND invoice_id=did AND status='ACTIVE') THEN
  IF TG_TABLE_NAME<>'sales_document' THEN RAISE EXCEPTION 'time invoice lines are frozen' USING ERRCODE='AL004'; END IF;
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'release time before deleting draft' USING ERRCODE='AL004'; END IF;
  IF NEW.status='DRAFT' THEN RAISE EXCEPTION 'time invoice draft is frozen' USING ERRCODE='AL004'; END IF;
  IF OLD.status='DRAFT' AND (NEW.contact_id,NEW.issue_date,NEW.due_date,NEW.reference,NEW.memo,NEW.terms,NEW.subtotal_cents,NEW.tax_total_cents,NEW.total_cents,NEW.tax_rounding,NEW.locale,NEW.currency) IS DISTINCT FROM(OLD.contact_id,OLD.issue_date,OLD.due_date,OLD.reference,OLD.memo,OLD.terms,OLD.subtotal_cents,OLD.tax_total_cents,OLD.total_cents,OLD.tax_rounding,OLD.locale,OLD.currency) THEN RAISE EXCEPTION 'time invoice snapshot is immutable' USING ERRCODE='AL004'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER project_time_invoice_guard BEFORE INSERT OR UPDATE OR DELETE ON project_time_invoice FOR EACH ROW EXECUTE FUNCTION project_time_invoice_guard();
CREATE TRIGGER project_time_invoice_source_guard BEFORE INSERT OR UPDATE OR DELETE ON project_time_invoice_source FOR EACH ROW EXECUTE FUNCTION project_time_invoice_source_guard();
CREATE CONSTRAINT TRIGGER project_time_invoice_complete AFTER INSERT OR UPDATE ON project_time_invoice DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION project_time_invoice_complete();
CREATE CONSTRAINT TRIGGER project_time_invoice_source_complete AFTER INSERT OR UPDATE ON project_time_invoice_source DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION project_time_invoice_complete();
CREATE TRIGGER project_time_invoice_time_guard BEFORE UPDATE OR DELETE ON time_entry FOR EACH ROW EXECUTE FUNCTION project_time_invoice_time_guard();
CREATE TRIGGER project_time_invoice_document_guard BEFORE UPDATE OR DELETE ON sales_document FOR EACH ROW EXECUTE FUNCTION project_time_invoice_document_guard();
CREATE TRIGGER project_time_invoice_line_guard BEFORE INSERT OR UPDATE OR DELETE ON sales_document_line FOR EACH ROW EXECUTE FUNCTION project_time_invoice_document_guard();
CREATE TRIGGER project_time_invoice_tax_guard BEFORE INSERT OR UPDATE OR DELETE ON sales_document_tax FOR EACH ROW EXECUTE FUNCTION project_time_invoice_document_guard();
ALTER TABLE project_time_invoice ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_time_invoice FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON project_time_invoice FOR SELECT USING(company_id=(SELECT app_tenant_id()));
CREATE POLICY tenant_insert ON project_time_invoice FOR INSERT WITH CHECK(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write()));
CREATE POLICY tenant_update ON project_time_invoice FOR UPDATE USING(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write())) WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_read ON project_time_invoice AS RESTRICTIVE FOR SELECT USING((SELECT app_module_level('sales'))<>'none' AND(SELECT app_module_level('accounting'))<>'none');
CREATE POLICY module_insert ON project_time_invoice AS RESTRICTIVE FOR INSERT WITH CHECK((SELECT app_module_level('sales'))='write' AND(SELECT app_module_level('accounting'))='write');
CREATE POLICY module_update ON project_time_invoice AS RESTRICTIVE FOR UPDATE USING((SELECT app_module_level('sales'))='write' AND(SELECT app_module_level('accounting'))='write') WITH CHECK((SELECT app_module_level('sales'))='write' AND(SELECT app_module_level('accounting'))='write');
CREATE TRIGGER project_time_invoice_audit AFTER INSERT OR UPDATE OR DELETE ON project_time_invoice FOR EACH ROW EXECUTE FUNCTION audit_row_change();
GRANT SELECT,INSERT,UPDATE ON project_time_invoice TO allumi_app;
ALTER TABLE project_time_invoice_source ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_time_invoice_source FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON project_time_invoice_source FOR SELECT USING(company_id=(SELECT app_tenant_id()));
CREATE POLICY tenant_insert ON project_time_invoice_source FOR INSERT WITH CHECK(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write()));
CREATE POLICY tenant_update ON project_time_invoice_source FOR UPDATE USING(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write())) WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_read ON project_time_invoice_source AS RESTRICTIVE FOR SELECT USING((SELECT app_module_level('sales'))<>'none' AND(SELECT app_module_level('accounting'))<>'none');
CREATE POLICY module_insert ON project_time_invoice_source AS RESTRICTIVE FOR INSERT WITH CHECK((SELECT app_module_level('sales'))='write' AND(SELECT app_module_level('accounting'))='write');
CREATE POLICY module_update ON project_time_invoice_source AS RESTRICTIVE FOR UPDATE USING((SELECT app_module_level('sales'))='write' AND(SELECT app_module_level('accounting'))='write') WITH CHECK((SELECT app_module_level('sales'))='write' AND(SELECT app_module_level('accounting'))='write');
CREATE TRIGGER project_time_invoice_source_audit AFTER INSERT OR UPDATE OR DELETE ON project_time_invoice_source FOR EACH ROW EXECUTE FUNCTION audit_row_change();
GRANT SELECT,INSERT,UPDATE ON project_time_invoice_source TO allumi_app;
REVOKE ALL ON FUNCTION project_time_invoice_guard(),project_time_invoice_source_guard(),project_time_invoice_complete(),project_time_invoice_time_guard(),project_time_invoice_document_guard(),project_time_invoice_linked(UUID,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION project_time_invoice_linked(UUID,UUID) TO allumi_app;
COMMIT;
