BEGIN;
CREATE TABLE project_budget (
 id UUID PRIMARY KEY, company_id UUID NOT NULL REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 project_id UUID NOT NULL, name TEXT NOT NULL, start_date DATE NOT NULL, end_date DATE NOT NULL,
 revenue_target_cents BIGINT, expense_target_cents BIGINT, revision INTEGER NOT NULL DEFAULT 1,
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ(6) NOT NULL,
 CONSTRAINT project_budget_company_id_id_key UNIQUE(company_id,id),
 CONSTRAINT project_budget_project_fkey FOREIGN KEY(company_id,project_id) REFERENCES project(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT project_budget_scenario_key UNIQUE(company_id,project_id,start_date,end_date,name),
 CONSTRAINT project_budget_name CHECK(char_length(name) BETWEEN 1 AND 120 AND name=btrim(name) AND name !~ U&'[\0001-\001F\007F-\009F\2028\2029]'),
 CONSTRAINT project_budget_period CHECK(start_date>=DATE '1900-01-01' AND end_date<=DATE '2999-12-31' AND end_date-start_date BETWEEN 0 AND 365),
 CONSTRAINT project_budget_targets CHECK((revenue_target_cents IS NULL OR revenue_target_cents BETWEEN 0 AND 100000000000000) AND (expense_target_cents IS NULL OR expense_target_cents BETWEEN 0 AND 100000000000000)),
 CONSTRAINT project_budget_revision CHECK(revision>0)
);
CREATE INDEX project_budget_company_id_project_id_start_date_id_idx ON project_budget(company_id,project_id,start_date,id);
CREATE FUNCTION project_budget_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'project budget history cannot be deleted' USING ERRCODE='AL004'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.revision<>1 THEN RAISE EXCEPTION 'budget starts at revision one' USING ERRCODE='AL004'; END IF;
 ELSE
  IF (NEW.id,NEW.company_id,NEW.project_id,NEW.start_date,NEW.end_date,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.company_id,OLD.project_id,OLD.start_date,OLD.end_date,OLD.created_at) OR NEW.revision<>OLD.revision+1 OR (NEW.name,NEW.revenue_target_cents,NEW.expense_target_cents) IS NOT DISTINCT FROM (OLD.name,OLD.revenue_target_cents,OLD.expense_target_cents) THEN
   RAISE EXCEPTION 'immutable budget scope/period, stale revision or no change' USING ERRCODE='AL004';
  END IF;
 END IF;
 PERFORM 1 FROM project WHERE company_id=NEW.company_id AND id=NEW.project_id AND status='ACTIVE' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'an active project is required' USING ERRCODE='AL004'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER project_budget_guard BEFORE INSERT OR UPDATE OR DELETE ON project_budget FOR EACH ROW EXECUTE FUNCTION project_budget_guard();
ALTER TABLE project_budget ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_budget FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON project_budget FOR SELECT USING(company_id=(SELECT app_tenant_id()));
CREATE POLICY tenant_insert ON project_budget FOR INSERT WITH CHECK(company_id=(SELECT app_tenant_id()) AND (SELECT app_can_write()));
CREATE POLICY tenant_update ON project_budget FOR UPDATE USING(company_id=(SELECT app_tenant_id()) AND (SELECT app_can_write())) WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_read ON project_budget AS RESTRICTIVE FOR SELECT USING((SELECT app_module_level('accounting'))<>'none');
CREATE POLICY module_insert ON project_budget AS RESTRICTIVE FOR INSERT WITH CHECK((SELECT app_module_level('accounting'))='write');
CREATE POLICY module_update ON project_budget AS RESTRICTIVE FOR UPDATE USING((SELECT app_module_level('accounting'))='write') WITH CHECK((SELECT app_module_level('accounting'))='write');
CREATE TRIGGER project_budget_audit AFTER INSERT OR UPDATE OR DELETE ON project_budget FOR EACH ROW EXECUTE FUNCTION audit_row_change();
GRANT SELECT,INSERT,UPDATE ON project_budget TO allumi_app;
REVOKE ALL ON FUNCTION project_budget_guard() FROM PUBLIC;
COMMIT;
