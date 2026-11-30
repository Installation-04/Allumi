BEGIN;
ALTER TABLE project_budget
 ADD COLUMN billable_target_minutes BIGINT,
 ADD COLUMN non_billable_target_minutes BIGINT,
 ADD CONSTRAINT project_budget_time_targets CHECK(
  (billable_target_minutes IS NULL OR billable_target_minutes BETWEEN 0 AND 60000000)
  AND (non_billable_target_minutes IS NULL OR non_billable_target_minutes BETWEEN 0 AND 60000000)
 );
CREATE OR REPLACE FUNCTION project_budget_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'project budget history cannot be deleted' USING ERRCODE='AL004'; END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.revision<>1 THEN RAISE EXCEPTION 'budget starts at revision one' USING ERRCODE='AL004'; END IF;
 ELSE
  IF (NEW.id,NEW.company_id,NEW.project_id,NEW.start_date,NEW.end_date,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.company_id,OLD.project_id,OLD.start_date,OLD.end_date,OLD.created_at) OR NEW.revision<>OLD.revision+1 OR (NEW.name,NEW.revenue_target_cents,NEW.expense_target_cents,NEW.billable_target_minutes,NEW.non_billable_target_minutes) IS NOT DISTINCT FROM (OLD.name,OLD.revenue_target_cents,OLD.expense_target_cents,OLD.billable_target_minutes,OLD.non_billable_target_minutes) THEN
   RAISE EXCEPTION 'immutable budget scope/period, stale revision or no change' USING ERRCODE='AL004';
  END IF;
 END IF;
 PERFORM 1 FROM project WHERE company_id=NEW.company_id AND id=NEW.project_id AND status='ACTIVE' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'an active project is required' USING ERRCODE='AL004'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION project_budget_guard() FROM PUBLIC;
COMMIT;
