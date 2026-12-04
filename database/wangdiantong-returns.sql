BEGIN;
CREATE TABLE IF NOT EXISTS public.wangdiantong_returns (
  source_key text PRIMARY KEY,
  created_time text NOT NULL DEFAULT '',
  return_no text NOT NULL DEFAULT '',
  shop text NOT NULL DEFAULT '',
  return_type text NOT NULL DEFAULT '',
  process_status text NOT NULL DEFAULT '',
  platform_status text NOT NULL DEFAULT '',
  order_no text NOT NULL DEFAULT '',
  refund_amount numeric NOT NULL,
  refund_stage text NOT NULL DEFAULT '',
  refund_reason text NOT NULL DEFAULT '',
  warehouse text NOT NULL DEFAULT '',
  carrier text NOT NULL DEFAULT '',
  tracking_no text NOT NULL DEFAULT '',
  system_order_no text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  CONSTRAINT wdt_returns_unique_no UNIQUE(return_no),
  search_text text GENERATED ALWAYS AS (return_no || ' ' || order_no || ' ' || system_order_no || ' ' || shop || ' ' || tracking_no || ' ' || refund_reason || ' ' || note) STORED,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wdt_returns_time_idx ON public.wangdiantong_returns (created_time DESC, source_key);
CREATE INDEX IF NOT EXISTS wdt_returns_order_idx ON public.wangdiantong_returns (order_no);
CREATE INDEX IF NOT EXISTS wdt_returns_shop_idx ON public.wangdiantong_returns (shop, created_time DESC);
CREATE TABLE IF NOT EXISTS public.wangdiantong_return_imports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  filename text NOT NULL, uploaded_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  inserted integer NOT NULL, updated integer NOT NULL, unchanged integer NOT NULL,
  summary_rows integer NOT NULL, duplicate_rows integer NOT NULL
);
ALTER TABLE public.wangdiantong_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wangdiantong_return_imports ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.import_wangdiantong_returns(p_rows jsonb, p_filename text, p_user text, p_summary integer, p_duplicates integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE n_inserted integer; n_updated integer; n_unchanged integer;
BEGIN
  LOCK TABLE public.wangdiantong_returns IN SHARE ROW EXCLUSIVE MODE;
  WITH incoming AS (
    SELECT * FROM jsonb_to_recordset(p_rows) AS r(source_key text, created_time text, return_no text, shop text, return_type text, process_status text, platform_status text, order_no text, refund_amount numeric, refund_stage text, refund_reason text, warehouse text, carrier text, tracking_no text, system_order_no text, note text)
  ), changed AS (
    INSERT INTO public.wangdiantong_returns AS target (source_key,created_time,return_no,shop,return_type,process_status,platform_status,order_no,refund_amount,refund_stage,refund_reason,warehouse,carrier,tracking_no,system_order_no,note)
    SELECT source_key,created_time,return_no,shop,return_type,process_status,platform_status,order_no,refund_amount,refund_stage,refund_reason,warehouse,carrier,tracking_no,system_order_no,note FROM incoming
    -- Older exports may omit tracking for a return that already has a number.
    ON CONFLICT (source_key) DO UPDATE SET created_time=excluded.created_time, return_no=excluded.return_no, shop=excluded.shop, return_type=excluded.return_type, process_status=excluded.process_status, platform_status=excluded.platform_status, order_no=excluded.order_no, refund_amount=excluded.refund_amount, refund_stage=excluded.refund_stage, refund_reason=excluded.refund_reason, warehouse=excluded.warehouse, carrier=excluded.carrier, tracking_no=coalesce(nullif(btrim(excluded.tracking_no), ''), target.tracking_no), system_order_no=excluded.system_order_no, note=excluded.note, updated_at=now()
    WHERE (target.created_time,target.return_no,target.shop,target.return_type,target.process_status,target.platform_status,target.order_no,target.refund_amount,target.refund_stage,target.refund_reason,target.warehouse,target.carrier,target.tracking_no,target.system_order_no,target.note) IS DISTINCT FROM (excluded.created_time,excluded.return_no,excluded.shop,excluded.return_type,excluded.process_status,excluded.platform_status,excluded.order_no,excluded.refund_amount,excluded.refund_stage,excluded.refund_reason,excluded.warehouse,excluded.carrier,coalesce(nullif(btrim(excluded.tracking_no), ''), target.tracking_no),excluded.system_order_no,excluded.note)
    RETURNING (xmax = 0) AS inserted
  ) SELECT count(*) FILTER (WHERE inserted), count(*) FILTER (WHERE NOT inserted) INTO n_inserted,n_updated FROM changed;
  n_unchanged := jsonb_array_length(p_rows) - n_inserted - n_updated;
  INSERT INTO public.wangdiantong_return_imports(filename,uploaded_by,inserted,updated,unchanged,summary_rows,duplicate_rows)
  VALUES (p_filename,p_user,n_inserted,n_updated,n_unchanged,p_summary,p_duplicates);
  RETURN jsonb_build_object('inserted',n_inserted,'updated',n_updated,'unchanged',n_unchanged,'summaryRows',p_summary,'duplicateRows',p_duplicates);
END;
$$;
CREATE OR REPLACE FUNCTION public.delete_wangdiantong_returns(p_keys text[])
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE deleted_count integer;
BEGIN
  IF coalesce(cardinality(p_keys), 0) NOT BETWEEN 1 AND 500 OR EXISTS (SELECT 1 FROM unnest(p_keys) AS k WHERE k IS NULL OR k !~ '^[a-f0-9]{64}$') THEN RAISE EXCEPTION 'Invalid return selection'; END IF;
  DELETE FROM public.wangdiantong_returns WHERE source_key = ANY(p_keys);
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;
REVOKE ALL ON FUNCTION public.import_wangdiantong_returns(jsonb,text,text,integer,integer), public.delete_wangdiantong_returns(text[]) FROM PUBLIC;
REVOKE ALL ON public.wangdiantong_returns, public.wangdiantong_return_imports FROM PUBLIC;
DO $$ DECLARE role_name text; BEGIN
  FOREACH role_name IN ARRAY ARRAY['service_role','vision_support_stage_api'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      -- Apply row policies only to trusted backend database roles. API sessions remain checked by the application.
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.wangdiantong_returns', 'wdt_returns_' || role_name);
      EXECUTE format('CREATE POLICY %I ON public.wangdiantong_returns FOR ALL TO %I USING (true) WITH CHECK (true)', 'wdt_returns_' || role_name, role_name);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.wangdiantong_return_imports', 'wdt_return_imports_read_' || role_name);
      EXECUTE format('CREATE POLICY %I ON public.wangdiantong_return_imports FOR SELECT TO %I USING (true)', 'wdt_return_imports_read_' || role_name, role_name);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.wangdiantong_return_imports', 'wdt_return_imports_insert_' || role_name);
      EXECUTE format('CREATE POLICY %I ON public.wangdiantong_return_imports FOR INSERT TO %I WITH CHECK (true)', 'wdt_return_imports_insert_' || role_name, role_name);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.wangdiantong_returns TO %I',role_name);
      EXECUTE format('GRANT SELECT, INSERT ON public.wangdiantong_return_imports TO %I',role_name);
      EXECUTE format('GRANT USAGE, SELECT ON SEQUENCE public.wangdiantong_return_imports_id_seq TO %I',role_name);
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.import_wangdiantong_returns(jsonb,text,text,integer,integer), public.delete_wangdiantong_returns(text[]) TO %I',role_name);
    END IF;
  END LOOP;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
