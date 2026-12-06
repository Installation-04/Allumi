BEGIN;
-- A tenant-scoped boolean only: Accounting readers must not need Sales visibility.
CREATE FUNCTION time_entry_reserved(p_company UUID,p_entry UUID) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF p_company IS NULL OR p_company IS DISTINCT FROM public.app_tenant_id()
 OR coalesce(public.app_module_level('accounting'),'none') NOT IN ('read','write') THEN
  RAISE EXCEPTION 'time reservation scope unavailable' USING ERRCODE='42501';
 END IF;
 RETURN EXISTS(SELECT 1 FROM public.project_time_invoice_source
 WHERE company_id=p_company AND time_entry_id=p_entry);
END $$;
REVOKE ALL ON FUNCTION time_entry_reserved(UUID,UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION time_entry_reserved(UUID,UUID) TO allumi_app;
COMMIT;
