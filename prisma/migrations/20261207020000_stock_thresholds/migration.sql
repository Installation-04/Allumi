BEGIN;
CREATE TABLE stock_policy (
 id UUID PRIMARY KEY,company_id UUID NOT NULL REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 stock_id UUID NOT NULL,threshold BIGINT,revision INTEGER NOT NULL DEFAULT 1,
 created_by_id UUID NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ(6) NOT NULL,
 CONSTRAINT stock_policy_company_id_stock_id_key UNIQUE(company_id,stock_id),
 CONSTRAINT stock_policy_stock_fkey FOREIGN KEY(company_id,stock_id) REFERENCES stock_item(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT stock_policy_values CHECK(revision>0 AND(threshold IS NULL OR threshold BETWEEN 0 AND 1000000000000000))
);
CREATE FUNCTION stock_policy_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE u TEXT;active BOOLEAN;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'clear a stock threshold without deleting its history' USING ERRCODE='AL004'; END IF;
 IF NEW.company_id IS DISTINCT FROM app_tenant_id() THEN RAISE EXCEPTION 'stock policy scope mismatch' USING ERRCODE='42501'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.revision<>1 OR NEW.threshold IS NULL OR NEW.created_by_id IS DISTINCT FROM app_current_user_id() THEN RAISE EXCEPTION 'invalid initial stock policy' USING ERRCODE='AL004'; END IF;
  NEW.created_at:=clock_timestamp();
 ELSE
  IF (NEW.id,NEW.company_id,NEW.stock_id,NEW.created_by_id,NEW.created_at) IS DISTINCT FROM(OLD.id,OLD.company_id,OLD.stock_id,OLD.created_by_id,OLD.created_at) OR NEW.revision<>OLD.revision+1 OR NEW.threshold IS NOT DISTINCT FROM OLD.threshold THEN RAISE EXCEPTION 'immutable stock policy scope, stale revision or no change' USING ERRCODE='AL004'; END IF;
 END IF;
 -- Unit and profile are immutable. A policy does not lock or reserve physical stock.
 SELECT s.unit,i.is_active INTO u,active FROM stock_item s JOIN item i ON i.company_id=s.company_id AND i.id=s.item_id WHERE s.company_id=NEW.company_id AND s.id=NEW.stock_id;
 IF u IS NULL OR NOT active OR(u='UNIT' AND NEW.threshold%1000<>0) THEN RAISE EXCEPTION 'active tracked item and exact unit required' USING ERRCODE='AL004'; END IF;
 NEW.updated_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER stock_policy_guard BEFORE INSERT OR UPDATE OR DELETE ON stock_policy FOR EACH ROW EXECUTE FUNCTION stock_policy_guard();
CREATE TRIGGER stock_policy_audit AFTER INSERT OR UPDATE OR DELETE ON stock_policy FOR EACH ROW EXECUTE FUNCTION audit_row_change();
ALTER TABLE stock_policy ENABLE ROW LEVEL SECURITY;ALTER TABLE stock_policy FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON stock_policy FOR SELECT USING(company_id=(SELECT app_tenant_id()));
CREATE POLICY tenant_insert ON stock_policy FOR INSERT WITH CHECK(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write()));
CREATE POLICY tenant_update ON stock_policy FOR UPDATE USING(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write())) WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_read ON stock_policy AS RESTRICTIVE FOR SELECT USING((SELECT app_module_level('catalog'))<>'none');
CREATE POLICY module_insert ON stock_policy AS RESTRICTIVE FOR INSERT WITH CHECK((SELECT app_module_level('catalog'))='write');
CREATE POLICY module_update ON stock_policy AS RESTRICTIVE FOR UPDATE USING((SELECT app_module_level('catalog'))='write') WITH CHECK((SELECT app_module_level('catalog'))='write');
GRANT SELECT,INSERT,UPDATE ON stock_policy TO allumi_app;
REVOKE ALL ON FUNCTION stock_policy_guard() FROM PUBLIC;
COMMIT;
