BEGIN;

ALTER POLICY tenant_read ON order_bill_draft USING(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_read ON order_bill_draft AS RESTRICTIVE FOR SELECT
 USING((SELECT app_module_level('accounting'))<>'none');
ALTER POLICY tenant_insert ON order_bill_draft WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_insert ON order_bill_draft AS RESTRICTIVE FOR INSERT WITH CHECK(
 (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT') AND (SELECT app_module_level('accounting'))='write'
 AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('contacts'))<>'none'
 AND (SELECT app_module_level('catalog'))<>'none' AND (SELECT app_module_level('taxes'))<>'none');
ALTER POLICY tenant_update ON order_bill_draft USING(company_id=(SELECT app_tenant_id()))
 WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_update ON order_bill_draft AS RESTRICTIVE FOR UPDATE USING(
 (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT') AND (SELECT app_module_level('accounting'))='write')
 WITH CHECK((SELECT app_module_level('accounting'))='write');

ALTER POLICY tenant_read ON order_bill_fence USING(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_read ON order_bill_fence AS RESTRICTIVE FOR SELECT
 USING((SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write');
ALTER POLICY tenant_insert ON order_bill_fence WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_insert ON order_bill_fence AS RESTRICTIVE FOR INSERT WITH CHECK(
 (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT')
 AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write');
ALTER POLICY tenant_update ON order_bill_fence USING(company_id=(SELECT app_tenant_id()))
 WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_update ON order_bill_fence AS RESTRICTIVE FOR UPDATE USING(
 (SELECT app_tenant_role()) IN ('OWNER','ACCOUNTANT')
 AND (SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write')
 WITH CHECK((SELECT app_module_level('purchases'))='write' AND (SELECT app_module_level('accounting'))='write');

-- The generic audit trigger expects a stable id in addition to company_id.
ALTER TABLE order_bill_fence ADD COLUMN id UUID NOT NULL DEFAULT gen_random_uuid();
CREATE TRIGGER order_bill_fence_audit AFTER INSERT OR UPDATE ON order_bill_fence
 FOR EACH ROW EXECUTE FUNCTION audit_row_change();
ALTER POLICY order_bill_audit_scope ON audit_log USING(
 entity_type NOT IN ('order_bill_draft','order_bill_fence') OR (SELECT app_module_level('accounting'))<>'none');

COMMIT;
