-- Qualify address aggregation columns against the PL/pgSQL tax-loop variable.
DO $patch$
DECLARE definition TEXT;
BEGIN
 SELECT pg_get_functiondef('purchase_order_guard()'::regprocedure) INTO definition;
 IF position('jsonb_agg(v ORDER BY ordinal)' IN definition)=0 OR position('WHERE v IS NOT NULL AND v<>'''';' IN definition)=0 THEN RAISE EXCEPTION 'unexpected purchase_order_guard definition';END IF;
 definition:=replace(definition,'jsonb_agg(v ORDER BY ordinal)','jsonb_agg(a.v ORDER BY a.ordinal)');
 definition:=replace(definition,'WHERE v IS NOT NULL AND v<>'''';','WHERE a.v IS NOT NULL AND a.v<>'''';');
 EXECUTE definition;
END $patch$;
