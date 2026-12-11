BEGIN;

-- A write fence gives concurrent confirmations a common write, even at REPEATABLE READ.
CREATE TABLE order_bill_fence (
 company_id UUID NOT NULL,
 order_id UUID NOT NULL,
 revision INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(company_id,order_id),
 CONSTRAINT order_bill_fence_order_fkey FOREIGN KEY(company_id,order_id)
   REFERENCES purchase_order(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE order_bill_draft (
 id UUID PRIMARY KEY,
 company_id UUID NOT NULL,
 order_id UUID NOT NULL,
 document_id UUID,
 original_document_id UUID NOT NULL,
 order_revision INTEGER NOT NULL,
 sources JSONB NOT NULL,
 created_by_id UUID NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 released_at TIMESTAMPTZ(6),
 UNIQUE(company_id,document_id),
 UNIQUE(company_id,original_document_id),
 CONSTRAINT order_bill_draft_order_fkey FOREIGN KEY(company_id,order_id)
   REFERENCES purchase_order(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT order_bill_draft_document_fkey FOREIGN KEY(company_id,document_id)
   REFERENCES purchase_document(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT order_bill_draft_release_check CHECK (
   (released_at IS NULL AND document_id IS NOT NULL AND document_id=original_document_id)
   OR (released_at IS NOT NULL AND document_id IS NULL)
 )
);
CREATE INDEX order_bill_draft_order_idx ON order_bill_draft(company_id,order_id);

CREATE FUNCTION order_bill_fence_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF pg_trigger_depth()<>2 OR TG_OP='DELETE' THEN
  RAISE EXCEPTION 'the order bill fence is internal' USING ERRCODE='AL004';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER order_bill_fence_guard BEFORE INSERT OR UPDATE OR DELETE ON order_bill_fence
 FOR EACH ROW EXECUTE FUNCTION order_bill_fence_guard();

CREATE FUNCTION order_bill_draft_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE o purchase_order%ROWTYPE; d purchase_document%ROWTYPE; source JSONB; line JSONB; l purchase_document_line%ROWTYPE;
DECLARE idx INT; pos INT:=0; used NUMERIC; seen INT[]:=ARRAY[]::INT[];
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'bill origin is retained' USING ERRCODE='AL004'; END IF;
 IF TG_OP='UPDATE' THEN
  IF pg_trigger_depth()<>2 OR OLD.released_at IS NOT NULL OR NEW.released_at IS NULL OR NEW.document_id IS NOT NULL
     OR (to_jsonb(OLD)-'document_id'-'released_at') IS DISTINCT FROM (to_jsonb(NEW)-'document_id'-'released_at') THEN
   RAISE EXCEPTION 'only draft deletion releases the reservation' USING ERRCODE='AL004';
  END IF;
  RETURN NEW;
 END IF;

 IF NEW.company_id IS DISTINCT FROM app_tenant_id() OR NEW.created_by_id IS DISTINCT FROM app_current_user_id() THEN
  RAISE EXCEPTION 'bill reservation actor scope' USING ERRCODE='42501';
 END IF;
 SELECT * INTO o FROM purchase_order WHERE company_id=NEW.company_id AND id=NEW.order_id FOR UPDATE;
 IF o.id IS NULL OR o.status<>'CONFIRMED' OR o.revision<>NEW.order_revision THEN
  RAISE EXCEPTION 'confirmed order revision required' USING ERRCODE='AL004';
 END IF;
 INSERT INTO order_bill_fence(company_id, order_id) VALUES(NEW.company_id, NEW.order_id)
 ON CONFLICT(company_id,order_id) DO UPDATE SET revision=order_bill_fence.revision+1;
 SELECT * INTO d FROM purchase_document WHERE company_id=NEW.company_id AND id=NEW.document_id FOR UPDATE;
 IF d.id IS NULL OR NOT EXISTS(
     SELECT 1 FROM purchase_document WHERE company_id=d.company_id AND id=d.id AND xmin=pg_current_xact_id()::xid
    ) OR d.kind<>'BILL' OR d.status<>'DRAFT' OR d.contact_id IS DISTINCT FROM o.contact_id
    OR d.created_by_id IS DISTINCT FROM NEW.created_by_id OR NEW.released_at IS NOT NULL THEN
  RAISE EXCEPTION 'matching supplier bill draft required' USING ERRCODE='AL004';
 END IF;
 IF jsonb_typeof(NEW.sources) IS DISTINCT FROM 'array' THEN
  RAISE EXCEPTION 'a list of bill sources is required' USING ERRCODE='AL004';
 END IF;
 IF jsonb_array_length(NEW.sources) NOT BETWEEN 1 AND 50 OR jsonb_array_length(NEW.sources) <>
    (SELECT count(*) FROM purchase_document_line WHERE company_id=d.company_id AND document_id=d.id) THEN
  RAISE EXCEPTION 'each bill line must match a source' USING ERRCODE='AL004';
 END IF;

 FOR source IN SELECT value FROM jsonb_array_elements(NEW.sources) LOOP
  pos:=pos+1;
  IF jsonb_typeof(source) IS DISTINCT FROM 'object' OR coalesce(source->>'index','') !~ '^[0-9]{1,2}$' THEN
   RAISE EXCEPTION 'invalid bill source index' USING ERRCODE='AL004';
  END IF;
  idx:=(source->>'index')::INT;
  line:=o.payload->'lines'->idx;
  IF line IS NULL OR idx=ANY(seen) THEN RAISE EXCEPTION 'duplicate or missing order line' USING ERRCODE='AL004'; END IF;
  seen:=array_append(seen,idx);
  SELECT * INTO l FROM purchase_document_line WHERE company_id=d.company_id AND document_id=d.id AND position=pos;
  IF l.id IS NULL OR l.item_id IS DISTINCT FROM NULLIF(line->>'itemId','')::UUID
     OR l.tax_code_id IS DISTINCT FROM (line->>'taxCodeId')::UUID OR l.description IS DISTINCT FROM line->>'description'
     OR l.unit_price IS DISTINCT FROM (line->>'unitPrice')::NUMERIC
     OR l.quantity<=0 OR l.quantity*1000<>trunc(l.quantity*1000)
     OR (line->>'unit'='UNIT' AND l.quantity<>trunc(l.quantity))
     OR source IS DISTINCT FROM jsonb_build_object('index',idx,'unit',line->>'unit','milli',(l.quantity*1000)::BIGINT::TEXT) THEN
   RAISE EXCEPTION 'bill line differs from order source' USING ERRCODE='AL004';
  END IF;
  SELECT coalesce(sum((entry->>'milli')::NUMERIC),0) INTO used
   FROM order_bill_draft b CROSS JOIN LATERAL jsonb_array_elements(b.sources) entry
   WHERE b.company_id=NEW.company_id AND b.order_id=NEW.order_id AND b.released_at IS NULL AND (entry->>'index')::INT=idx;
  IF used+l.quantity*1000>(line->>'quantity')::NUMERIC*1000 THEN
   RAISE EXCEPTION 'bill quantity exceeds order balance' USING ERRCODE='AL004';
  END IF;
 END LOOP;
 NEW.created_at:=clock_timestamp();
 RETURN NEW;
END $$;
CREATE TRIGGER order_bill_draft_guard BEFORE INSERT OR UPDATE OR DELETE ON order_bill_draft
 FOR EACH ROW EXECUTE FUNCTION order_bill_draft_guard();
CREATE TRIGGER order_bill_draft_audit AFTER INSERT OR UPDATE ON order_bill_draft
 FOR EACH ROW EXECUTE FUNCTION audit_row_change();

CREATE FUNCTION order_bill_document_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE doc UUID; tenant UUID;
BEGIN
 IF TG_TABLE_NAME='purchase_document' THEN doc:=OLD.id; tenant:=OLD.company_id;
 ELSIF TG_OP='INSERT' THEN doc:=NEW.document_id; tenant:=NEW.company_id;
 ELSE doc:=OLD.document_id; tenant:=OLD.company_id;
 END IF;
 IF EXISTS(SELECT 1 FROM order_bill_draft WHERE company_id=tenant AND document_id=doc) THEN
  IF TG_TABLE_NAME='purchase_document' AND TG_OP='DELETE' THEN
   IF OLD.status<>'DRAFT' THEN RAISE EXCEPTION 'only draft deletion releases the reservation' USING ERRCODE='AL004'; END IF;
   UPDATE order_bill_draft SET document_id=NULL,released_at=clock_timestamp() WHERE company_id=tenant AND document_id=doc;
  ELSIF TG_TABLE_NAME<>'purchase_document' THEN
   RAISE EXCEPTION 'linked bill lines and taxes are frozen' USING ERRCODE='AL004';
  ELSIF OLD.status='DRAFT' AND (NEW.status<>'POSTED' OR
      (NEW.contact_id,NEW.document_date,NEW.due_date,NEW.supplier_reference,NEW.memo,NEW.tax_rounding,NEW.currency,
       NEW.subtotal_cents,NEW.tax_total_cents,NEW.total_cents)
      IS DISTINCT FROM
      (OLD.contact_id,OLD.document_date,OLD.due_date,OLD.supplier_reference,OLD.memo,OLD.tax_rounding,OLD.currency,
       OLD.subtotal_cents,OLD.tax_total_cents,OLD.total_cents)) THEN
   RAISE EXCEPTION 'linked bill draft is frozen' USING ERRCODE='AL004';
  END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER order_bill_document_guard BEFORE UPDATE OR DELETE ON purchase_document
 FOR EACH ROW EXECUTE FUNCTION order_bill_document_guard();
CREATE TRIGGER zz_order_bill_line_guard BEFORE INSERT OR UPDATE OR DELETE ON purchase_document_line
 FOR EACH ROW EXECUTE FUNCTION order_bill_document_guard();
CREATE TRIGGER zz_order_bill_tax_guard BEFORE INSERT OR UPDATE OR DELETE ON purchase_document_tax
 FOR EACH ROW EXECUTE FUNCTION order_bill_document_guard();

ALTER TABLE order_bill_draft ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_bill_draft FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON order_bill_draft FOR SELECT USING(company_id=(SELECT app_tenant_id()) AND (SELECT app_module_level('accounting'))<>'none');
CREATE POLICY tenant_insert ON order_bill_draft FOR INSERT WITH CHECK(
 company_id=(SELECT app_tenant_id()) AND (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT') AND (SELECT app_module_level('accounting'))='write'
 AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('contacts'))<>'none'
 AND (SELECT app_module_level('catalog'))<>'none' AND (SELECT app_module_level('taxes'))<>'none');
CREATE POLICY tenant_update ON order_bill_draft FOR UPDATE USING(
 company_id=(SELECT app_tenant_id()) AND (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT') AND (SELECT app_module_level('accounting'))='write')
 WITH CHECK(company_id=(SELECT app_tenant_id()) AND (SELECT app_module_level('accounting'))='write');
CREATE POLICY order_bill_audit_scope ON audit_log AS RESTRICTIVE FOR SELECT
 USING(entity_type<>'order_bill_draft' OR (SELECT app_module_level('accounting'))<>'none');

ALTER TABLE order_bill_fence ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_bill_fence FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON order_bill_fence FOR SELECT USING(company_id=(SELECT app_tenant_id()) AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write');
CREATE POLICY tenant_insert ON order_bill_fence FOR INSERT WITH CHECK(company_id=(SELECT app_tenant_id()) AND (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT') AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write');
CREATE POLICY tenant_update ON order_bill_fence FOR UPDATE USING(company_id=(SELECT app_tenant_id()) AND (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT') AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write')
 WITH CHECK(company_id=(SELECT app_tenant_id()) AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write');

GRANT SELECT,INSERT,UPDATE ON order_bill_draft,order_bill_fence TO allumi_app;
REVOKE ALL ON FUNCTION order_bill_draft_guard(),order_bill_document_guard(),order_bill_fence_guard() FROM PUBLIC;

COMMIT;
