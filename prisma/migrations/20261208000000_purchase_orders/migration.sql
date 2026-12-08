BEGIN;
CREATE OR REPLACE FUNCTION valid_module_access(value jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT jsonb_typeof(value)='object' AND NOT EXISTS(SELECT 1 FROM jsonb_each_text(CASE WHEN jsonb_typeof(value)='object' THEN value ELSE '{}'::jsonb END) WHERE key NOT IN('contacts','catalog','sales','accounting','taxes','audit','purchases') OR value IS NULL OR value NOT IN('none','read','write'))
$$;
CREATE OR REPLACE FUNCTION app_module_level(p_module text) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE r text;permissions jsonb;access text;
BEGIN
 SELECT m.role::text,m.module_access INTO r,permissions FROM public.membership m JOIN public.app_user u ON u.id=m.user_id AND u.disabled_at IS NULL WHERE m.company_id=NULLIF(current_setting('app.company_id',true),'')::uuid AND m.user_id=app_current_user_id();
 IF r IS NULL THEN RETURN 'none';END IF;IF r='OWNER' THEN RETURN 'write';END IF;
 access:=permissions->>p_module;
 IF access IS NULL THEN access:=CASE WHEN p_module='purchases' THEN 'none' WHEN r='ACCOUNTANT' THEN 'write' WHEN p_module='audit' THEN 'none' WHEN r='USER' AND p_module IN('contacts','catalog') THEN 'write' ELSE 'read' END;END IF;
 IF r='READ_ONLY' AND access='write' THEN RETURN 'read';END IF;RETURN access;
END $$;
CREATE TABLE purchase_order_counter(company_id UUID PRIMARY KEY REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,next_value BIGINT NOT NULL CHECK(next_value BETWEEN 2 AND 1000000000000));
CREATE TABLE purchase_order(
 id UUID PRIMARY KEY,company_id UUID NOT NULL REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 contact_id UUID NOT NULL,status TEXT NOT NULL DEFAULT 'DRAFT' CHECK(status IN('DRAFT','CONFIRMED','CANCELLED','DISCARDED')),
 payload JSONB NOT NULL,snapshot JSONB,number TEXT,revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),reason TEXT,
 created_by_id UUID NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),updated_at TIMESTAMPTZ(6) NOT NULL,
 CONSTRAINT purchase_order_contact_fkey FOREIGN KEY(company_id,contact_id) REFERENCES contact(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 UNIQUE(company_id,id),UNIQUE(company_id,number)
);
CREATE INDEX purchase_order_company_updated_idx ON purchase_order(company_id,updated_at DESC,id DESC);
CREATE FUNCTION purchase_order_counter_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP='DELETE' OR pg_trigger_depth()<>2 OR NEW.company_id IS DISTINCT FROM app_tenant_id() THEN RAISE EXCEPTION 'counter is allocated only by order confirmation' USING ERRCODE='AL004';END IF;
 IF TG_OP='INSERT' THEN IF NEW.next_value<>2 THEN RAISE EXCEPTION 'initial order counter' USING ERRCODE='AL004';END IF;
 ELSE IF NEW.company_id<>OLD.company_id OR NEW.next_value<>OLD.next_value+1 THEN RAISE EXCEPTION 'order counter increments once' USING ERRCODE='AL004';END IF;END IF;RETURN NEW;
END $$;
CREATE TRIGGER purchase_order_counter_guard BEFORE INSERT OR UPDATE OR DELETE ON purchase_order_counter FOR EACH ROW EXECUTE FUNCTION purchase_order_counter_guard();
CREATE TRIGGER purchase_order_counter_audit AFTER INSERT OR UPDATE OR DELETE ON purchase_order_counter FOR EACH ROW EXECUTE FUNCTION audit_row_change();
CREATE FUNCTION purchase_order_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE d JSONB;l JSONB;lines_json JSONB:='[]';taxmap JSONB:='{}';taxrows JSONB;v JSONB;taxrow RECORD;itemrow RECORD;co RECORD;su RECORD;
 qty NUMERIC;price NUMERIC;base NUMERIC;subtotal NUMERIC:=0;taxsum NUMERIC:=0;taxamount NUMERIC;rate NUMERIC;n BIGINT;code TEXT;itemcode TEXT;fixedunit TEXT;canonicalqty TEXT;address JSONB;taxes JSONB;ratecount INTEGER;
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'orders are retained' USING ERRCODE='AL004';END IF;
 IF NEW.company_id IS DISTINCT FROM app_tenant_id() THEN RAISE EXCEPTION 'order scope' USING ERRCODE='42501';END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.status<>'DRAFT' OR NEW.revision<>1 OR NEW.number IS NOT NULL OR NEW.snapshot IS NOT NULL OR NEW.reason IS NOT NULL OR NEW.created_by_id IS DISTINCT FROM app_current_user_id() THEN RAISE EXCEPTION 'initial order must be a draft' USING ERRCODE='AL004';END IF;NEW.created_at:=clock_timestamp();
 ELSE
  IF (NEW.id,NEW.company_id,NEW.created_by_id,NEW.created_at) IS DISTINCT FROM(OLD.id,OLD.company_id,OLD.created_by_id,OLD.created_at) OR NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'order identity or revision' USING ERRCODE='AL004';END IF;
  IF OLD.status IN('CANCELLED','DISCARDED') THEN RAISE EXCEPTION 'closed order' USING ERRCODE='AL004';END IF;
  IF OLD.status='CONFIRMED' OR NEW.status='DISCARDED' THEN
   IF NOT((OLD.status='CONFIRMED' AND NEW.status='CANCELLED') OR(OLD.status='DRAFT' AND NEW.status='DISCARDED')) OR(NEW.contact_id,NEW.payload,NEW.snapshot,NEW.number) IS DISTINCT FROM(OLD.contact_id,OLD.payload,OLD.snapshot,OLD.number) OR NEW.reason IS NULL OR length(btrim(NEW.reason)) NOT BETWEEN 1 AND 500 OR NEW.reason<>btrim(NEW.reason) OR NEW.reason~'[[:cntrl:]]' THEN RAISE EXCEPTION 'confirmed content is immutable; close with a reason' USING ERRCODE='AL004';END IF;
   NEW.updated_at:=clock_timestamp();RETURN NEW;
  END IF;
  IF NEW.status NOT IN('DRAFT','CONFIRMED') OR NEW.snapshot IS NOT NULL OR NEW.number IS NOT NULL OR NEW.reason IS NOT NULL THEN RAISE EXCEPTION 'invalid draft transition' USING ERRCODE='AL004';END IF;
  IF NEW.status='CONFIRMED' AND(NEW.contact_id,NEW.payload) IS DISTINCT FROM(OLD.contact_id,OLD.payload) THEN RAISE EXCEPTION 'save before confirming' USING ERRCODE='AL004';END IF;
  IF NEW.status='DRAFT' AND NEW.payload IS NOT DISTINCT FROM OLD.payload THEN RAISE EXCEPTION 'no order change' USING ERRCODE='AL004';END IF;
 END IF;
 d:=NEW.payload;
 IF jsonb_typeof(d)<>'object' OR length(d::text)>100000 OR NOT(d?'contactId' AND d?'date' AND d?'expectedDate' AND d?'reference' AND d?'memo' AND d?'lines') OR EXISTS(SELECT 1 FROM jsonb_object_keys(d)k WHERE k NOT IN('contactId','date','expectedDate','reference','memo','lines')) THEN RAISE EXCEPTION 'order payload' USING ERRCODE='AL004';END IF;
 IF (SELECT bool_or(jsonb_typeof(d->k)<>'string') FROM unnest(ARRAY['contactId','date','expectedDate','reference','memo'])k) OR d->>'contactId'<>NEW.contact_id::text OR d->>'date'!~'^\d{4}-\d{2}-\d{2}$' OR to_char((d->>'date')::date,'YYYY-MM-DD')<>d->>'date' OR(d->>'expectedDate'<>'' AND((d->>'expectedDate')!~'^\d{4}-\d{2}-\d{2}$' OR to_char((d->>'expectedDate')::date,'YYYY-MM-DD')<>d->>'expectedDate' OR(d->>'expectedDate')::date<(d->>'date')::date)) OR length(d->>'reference')>100 OR(d->>'reference')~'[[:cntrl:]]' OR length(d->>'memo')>2000 THEN RAISE EXCEPTION 'order header' USING ERRCODE='AL004';END IF;
 SELECT name,currency,tax_rounding INTO co FROM company WHERE id=NEW.company_id;
 SELECT display_name,address_line1,address_line2,city,province,postal_code,country INTO su FROM contact WHERE company_id=NEW.company_id AND id=NEW.contact_id AND is_active AND is_supplier AND anonymized_at IS NULL;
 IF su.display_name IS NULL OR co.currency<>'CAD' OR jsonb_typeof(d->'lines')<>'array' OR jsonb_array_length(d->'lines') NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'active supplier and bounded lines required' USING ERRCODE='AL004';END IF;
 FOR l IN SELECT * FROM jsonb_array_elements(d->'lines') LOOP
  IF jsonb_typeof(l)<>'object' OR NOT(l?'itemId' AND l?'description' AND l?'unit' AND l?'quantity' AND l?'unitPrice' AND l?'taxCodeId') OR EXISTS(SELECT 1 FROM jsonb_object_keys(l)k WHERE k NOT IN('itemId','description','unit','quantity','unitPrice','taxCodeId')) OR(SELECT bool_or(jsonb_typeof(l->k)<>'string') FROM unnest(ARRAY['itemId','description','unit','quantity','unitPrice','taxCodeId'])k) THEN RAISE EXCEPTION 'order line structure' USING ERRCODE='AL004';END IF;
  IF length(btrim(l->>'description')) NOT BETWEEN 1 AND 500 OR(l->>'description')<>btrim(l->>'description') OR(l->>'description')~'[[:cntrl:]]' OR(l->>'unit') NOT IN('UNIT','KG','L','M') OR(l->>'quantity')!~'^(0|[1-9][0-9]{0,12})(\.[0-9]{1,3})?$' OR(l->>'unitPrice')!~'^(0|[1-9][0-9]{0,11})\.[0-9]{2}$' THEN RAISE EXCEPTION 'order line precision' USING ERRCODE='AL004';END IF;
  qty:=(l->>'quantity')::numeric;price:=(l->>'unitPrice')::numeric;canonicalqty:=trim(trailing '.' FROM trim(trailing '0' FROM to_char(qty,'FM9999999999990.000')));
  IF qty<=0 OR qty>1000000000000 OR canonicalqty<>l->>'quantity' OR(l->>'unit'='UNIT' AND qty<>trunc(qty)) THEN RAISE EXCEPTION 'order quantity' USING ERRCODE='AL004';END IF;
  itemcode:='';fixedunit:=NULL;
  IF l->>'itemId'<>'' THEN
   SELECT i.code,s.unit INTO itemcode,fixedunit FROM item i LEFT JOIN stock_item s ON s.company_id=i.company_id AND s.item_id=i.id WHERE i.company_id=NEW.company_id AND i.id=(l->>'itemId')::uuid AND i.is_active;
   IF NOT FOUND OR(fixedunit IS NOT NULL AND fixedunit<>l->>'unit') THEN RAISE EXCEPTION 'active item and fixed unit required' USING ERRCODE='AL004';END IF;
  END IF;
  SELECT tc.code INTO code FROM tax_code tc WHERE tc.company_id=NEW.company_id AND tc.id=(l->>'taxCodeId')::uuid AND tc.is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'active tax code required' USING ERRCODE='AL004';END IF;
  base:=round(qty*price*100);IF base>100000000000000 THEN RAISE EXCEPTION 'order line bound' USING ERRCODE='AL004';END IF;subtotal:=subtotal+base;
  FOR taxrow IN SELECT t.id,t.code,t.is_active FROM tax_code_component x JOIN tax t ON t.company_id=x.company_id AND t.id=x.tax_id WHERE x.company_id=NEW.company_id AND x.tax_code_id=(l->>'taxCodeId')::uuid LOOP
   SELECT count(*)::int,min(tr.rate) INTO ratecount,rate FROM tax_rate tr WHERE tr.company_id=NEW.company_id AND tr.tax_id=taxrow.id AND tr.effective_from<=(d->>'date')::date AND(tr.effective_to IS NULL OR tr.effective_to>=(d->>'date')::date);
   IF NOT taxrow.is_active OR ratecount<>1 OR rate<0 OR rate>=1 THEN RAISE EXCEPTION 'unique effective tax rate required' USING ERRCODE='AL004';END IF;
   v:=taxmap->taxrow.id::text;taxmap:=jsonb_set(taxmap,ARRAY[taxrow.id::text],jsonb_build_object('id',taxrow.id,'code',taxrow.code,'rate',rate::text,'base',coalesce((v->>'base')::numeric,0)+base,'amount',coalesce((v->>'amount')::numeric,0)+round(base*rate)));
  END LOOP;
  lines_json:=lines_json||jsonb_build_array(jsonb_build_object('description',l->>'description','itemCode',coalesce(itemcode,''),'unit',l->>'unit','quantity',canonicalqty,'unitPriceCents',(price*100)::bigint::text,'amountCents',base::bigint::text,'taxCode',code));
 END LOOP;
 taxes:='[]';FOR v IN SELECT value FROM jsonb_each(taxmap) ORDER BY value->>'code' COLLATE "C" LOOP
  taxamount:=CASE WHEN co.tax_rounding::text='PER_DOCUMENT' THEN round((v->>'base')::numeric*(v->>'rate')::numeric) ELSE(v->>'amount')::numeric END;taxsum:=taxsum+taxamount;taxes:=taxes||jsonb_build_array(jsonb_build_object('code',v->>'code','rate',v->>'rate','amountCents',taxamount::bigint::text));
 END LOOP;
 IF subtotal+taxsum<=0 OR subtotal+taxsum>100000000000000 THEN RAISE EXCEPTION 'positive bounded order total required' USING ERRCODE='AL004';END IF;
 IF NEW.status='CONFIRMED' THEN
  INSERT INTO purchase_order_counter(company_id,next_value) VALUES(NEW.company_id,2) ON CONFLICT(company_id) DO UPDATE SET next_value=purchase_order_counter.next_value+1 RETURNING next_value-1 INTO n;
  NEW.number:='PO-'||lpad(n::text,greatest(6,length(n::text)),'0');
  SELECT coalesce(jsonb_agg(v ORDER BY ordinal),'[]') INTO address FROM unnest(ARRAY[su.address_line1,su.address_line2,su.city,su.province::text,su.postal_code,su.country]) WITH ORDINALITY a(v,ordinal) WHERE v IS NOT NULL AND v<>'';
  NEW.snapshot:=jsonb_build_object('company',co.name,'supplier',su.display_name,'address',address,'date',d->>'date','expectedDate',d->>'expectedDate','reference',d->>'reference','memo',d->>'memo','rounding',co.tax_rounding::text,'lines',lines_json,'taxes',taxes,'subtotalCents',subtotal::bigint::text,'taxCents',taxsum::bigint::text,'totalCents',(subtotal+taxsum)::bigint::text);
 END IF;
 NEW.updated_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER purchase_order_guard BEFORE INSERT OR UPDATE OR DELETE ON purchase_order FOR EACH ROW EXECUTE FUNCTION purchase_order_guard();
CREATE TRIGGER purchase_order_audit AFTER INSERT OR UPDATE OR DELETE ON purchase_order FOR EACH ROW EXECUTE FUNCTION audit_row_change();
DO $$DECLARE t TEXT;BEGIN FOREACH t IN ARRAY ARRAY['purchase_order','purchase_order_counter'] LOOP
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant_read ON %I FOR SELECT USING(company_id=(SELECT app_tenant_id()))',t);
 EXECUTE format('CREATE POLICY tenant_insert ON %I FOR INSERT WITH CHECK(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write()))',t);
 EXECUTE format('CREATE POLICY tenant_update ON %I FOR UPDATE USING(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write())) WITH CHECK(company_id=(SELECT app_tenant_id()))',t);
 EXECUTE format('CREATE POLICY module_read ON %I AS RESTRICTIVE FOR SELECT USING((SELECT app_module_level(''purchases''))<>''none'' AND(SELECT app_module_level(''contacts''))<>''none'' AND(SELECT app_module_level(''catalog''))<>''none'' AND(SELECT app_module_level(''taxes''))<>''none'')',t);
 EXECUTE format('CREATE POLICY module_insert ON %I AS RESTRICTIVE FOR INSERT WITH CHECK((SELECT app_module_level(''purchases''))=''write'')',t);
 EXECUTE format('CREATE POLICY module_update ON %I AS RESTRICTIVE FOR UPDATE USING((SELECT app_module_level(''purchases''))=''write'') WITH CHECK((SELECT app_module_level(''purchases''))=''write'')',t);
 EXECUTE format('GRANT SELECT,INSERT,UPDATE ON %I TO allumi_app',t);
END LOOP;END $$;
CREATE POLICY purchase_order_audit_scope ON audit_log AS RESTRICTIVE FOR SELECT USING(entity_type NOT IN('purchase_order','purchase_order_counter') OR((SELECT app_module_level('purchases'))<>'none' AND(SELECT app_module_level('contacts'))<>'none' AND(SELECT app_module_level('catalog'))<>'none' AND(SELECT app_module_level('taxes'))<>'none'));
REVOKE ALL ON FUNCTION purchase_order_guard(),purchase_order_counter_guard() FROM PUBLIC;
COMMIT;
