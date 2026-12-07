BEGIN;
CREATE TABLE stock_item (
 id UUID PRIMARY KEY,company_id UUID NOT NULL REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 item_id UUID NOT NULL,unit TEXT NOT NULL,created_by_id UUID NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 CONSTRAINT stock_item_company_id_id_key UNIQUE(company_id,id),
 CONSTRAINT stock_item_company_id_item_id_key UNIQUE(company_id,item_id),
 CONSTRAINT stock_item_item_fkey FOREIGN KEY(company_id,item_id) REFERENCES item(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT stock_item_unit CHECK(unit IN ('UNIT','KG','L','M'))
);
CREATE TABLE stock_movement (
 id UUID PRIMARY KEY,company_id UUID NOT NULL REFERENCES company(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 stock_id UUID NOT NULL,request_key UUID NOT NULL,kind TEXT NOT NULL,work_date DATE NOT NULL,
 delta BIGINT NOT NULL,balance_before BIGINT NOT NULL,reason TEXT NOT NULL,reverses_id UUID,
 created_by_id UUID NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE CASCADE,created_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
 CONSTRAINT stock_movement_company_id_id_key UNIQUE(company_id,id),
 CONSTRAINT stock_movement_company_id_request_key_key UNIQUE(company_id,request_key),
 CONSTRAINT stock_movement_company_id_reverses_id_key UNIQUE(company_id,reverses_id),
 CONSTRAINT stock_movement_stock_fkey FOREIGN KEY(company_id,stock_id) REFERENCES stock_item(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT stock_movement_reverses_fkey FOREIGN KEY(company_id,reverses_id) REFERENCES stock_movement(company_id,id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT stock_movement_values CHECK(delta<>0 AND abs(delta)<=1000000000000000 AND balance_before BETWEEN 0 AND 1000000000000000 AND length(btrim(reason)) BETWEEN 1 AND 500 AND reason !~ '[[:cntrl:]]'),
 CONSTRAINT stock_movement_kind CHECK((kind='RECEIPT' AND delta>0 AND reverses_id IS NULL) OR(kind='ISSUE' AND delta<0 AND reverses_id IS NULL) OR(kind='REVERSAL' AND reverses_id IS NOT NULL))
);
CREATE INDEX stock_movement_company_stock_date_idx ON stock_movement(company_id,stock_id,work_date DESC,created_at DESC,id DESC);
CREATE FUNCTION stock_item_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'stock tracking scope and unit are immutable' USING ERRCODE='AL004'; END IF;
 IF NEW.company_id IS DISTINCT FROM app_tenant_id() OR NEW.created_by_id IS DISTINCT FROM app_current_user_id() THEN RAISE EXCEPTION 'stock actor scope mismatch' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM item WHERE company_id=NEW.company_id AND id=NEW.item_id AND is_active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'an active catalogue item is required' USING ERRCODE='AL004'; END IF;
 NEW.created_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE FUNCTION stock_movement_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
DECLARE s stock_item%ROWTYPE;original stock_movement%ROWTYPE;balance NUMERIC;latest DATE;
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'reverse stock movements instead of changing history' USING ERRCODE='AL004'; END IF;
 IF NEW.company_id IS DISTINCT FROM app_tenant_id() OR NEW.created_by_id IS DISTINCT FROM app_current_user_id() THEN RAISE EXCEPTION 'stock actor scope mismatch' USING ERRCODE='42501'; END IF;
 SELECT * INTO s FROM stock_item WHERE company_id=NEW.company_id AND id=NEW.stock_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'stock tracking unavailable' USING ERRCODE='AL004'; END IF;
 PERFORM 1 FROM item WHERE company_id=s.company_id AND id=s.item_id AND is_active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'reactivate the item before moving stock' USING ERRCODE='AL004'; END IF;
 SELECT coalesce(sum(delta),0),max(work_date) INTO balance,latest FROM stock_movement WHERE company_id=s.company_id AND stock_id=s.id;
 IF balance<>NEW.balance_before OR balance+NEW.delta NOT BETWEEN 0 AND 1000000000000000 OR(s.unit='UNIT' AND NEW.delta%1000<>0) OR NEW.work_date>(clock_timestamp() AT TIME ZONE 'America/Toronto')::date OR NEW.work_date<latest THEN RAISE EXCEPTION 'invalid stock balance, precision or date' USING ERRCODE='AL004'; END IF;
 IF NEW.reverses_id IS NOT NULL THEN
  SELECT * INTO original FROM stock_movement WHERE company_id=s.company_id AND stock_id=s.id AND id=NEW.reverses_id;
  IF original.id IS NULL OR original.kind='REVERSAL' OR original.delta<>-NEW.delta OR NEW.work_date<original.work_date THEN RAISE EXCEPTION 'invalid stock reversal' USING ERRCODE='AL004'; END IF;
 END IF;
 NEW.created_at:=clock_timestamp();RETURN NEW;
END $$;
CREATE TRIGGER stock_item_guard BEFORE INSERT OR UPDATE OR DELETE ON stock_item FOR EACH ROW EXECUTE FUNCTION stock_item_guard();
CREATE TRIGGER stock_movement_guard BEFORE INSERT OR UPDATE OR DELETE ON stock_movement FOR EACH ROW EXECUTE FUNCTION stock_movement_guard();
CREATE TRIGGER stock_item_audit AFTER INSERT OR UPDATE OR DELETE ON stock_item FOR EACH ROW EXECUTE FUNCTION audit_row_change();
CREATE TRIGGER stock_movement_audit AFTER INSERT OR UPDATE OR DELETE ON stock_movement FOR EACH ROW EXECUTE FUNCTION audit_row_change();
ALTER TABLE stock_item ENABLE ROW LEVEL SECURITY;ALTER TABLE stock_item FORCE ROW LEVEL SECURITY;
ALTER TABLE stock_movement ENABLE ROW LEVEL SECURITY;ALTER TABLE stock_movement FORCE ROW LEVEL SECURITY;
DO $$ DECLARE t TEXT;BEGIN FOREACH t IN ARRAY ARRAY['stock_item','stock_movement'] LOOP
 EXECUTE format('CREATE POLICY tenant_read ON %I FOR SELECT USING(company_id=(SELECT app_tenant_id()))',t);
 EXECUTE format('CREATE POLICY tenant_insert ON %I FOR INSERT WITH CHECK(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write()))',t);
 EXECUTE format('CREATE POLICY module_read ON %I AS RESTRICTIVE FOR SELECT USING((SELECT app_module_level(''catalog''))<>''none'')',t);
 EXECUTE format('CREATE POLICY module_insert ON %I AS RESTRICTIVE FOR INSERT WITH CHECK((SELECT app_module_level(''catalog''))=''write'')',t);
END LOOP;END $$;
-- Row locks need UPDATE privilege; the guard rejects every actual update, including id=id.
CREATE POLICY tenant_lock ON stock_item FOR UPDATE USING(company_id=(SELECT app_tenant_id()) AND(SELECT app_can_write())) WITH CHECK(company_id=(SELECT app_tenant_id()));
CREATE POLICY module_lock ON stock_item AS RESTRICTIVE FOR UPDATE USING((SELECT app_module_level('catalog'))='write') WITH CHECK((SELECT app_module_level('catalog'))='write');
GRANT SELECT,INSERT ON stock_item,stock_movement TO allumi_app;
GRANT UPDATE(id) ON stock_item TO allumi_app;
REVOKE ALL ON FUNCTION stock_item_guard(),stock_movement_guard() FROM PUBLIC;
COMMIT;
