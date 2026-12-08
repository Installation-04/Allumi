-- Match the application's control/line-separator validation on raw SQL writes as well.
DO $patch$
DECLARE definition TEXT;
BEGIN
 SELECT pg_get_functiondef('purchase_order_guard()'::regprocedure) INTO definition;
 IF position($old$~'[[:cntrl:]]'$old$ IN definition)=0 OR position($old$OR length(d->>'memo')>2000 THEN$old$ IN definition)=0 THEN RAISE EXCEPTION 'unexpected purchase order text guard';END IF;
 definition:=replace(definition,$old$~'[[:cntrl:]]'$old$,$new$~ U&'[\0001-\001f\007f-\009f\2028\2029]'$new$);
 definition:=replace(definition,$old$OR length(d->>'memo')>2000 THEN$old$,$new$OR length(d->>'memo')>2000 OR(d->>'memo')~'[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]' THEN$new$);
 EXECUTE definition;
END $patch$;
