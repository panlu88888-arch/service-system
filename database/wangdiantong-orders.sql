-- Run using the database owner before publishing the application.
BEGIN;
CREATE TABLE IF NOT EXISTS public.wangdiantong_orders (
  source_key text PRIMARY KEY,
  shop text NOT NULL, order_no text NOT NULL DEFAULT '', product_name text NOT NULL,
  customer_note text NOT NULL DEFAULT '', sku text NOT NULL, total_price numeric NOT NULL,
  order_type text NOT NULL DEFAULT '', quantity bigint NOT NULL, warehouse text NOT NULL DEFAULT '',
  unit_price numeric NOT NULL, region text NOT NULL DEFAULT '', tracking_no text NOT NULL DEFAULT '',
  shipped_at text NOT NULL DEFAULT '', ordered_at text NOT NULL DEFAULT '',
  search_text text GENERATED ALWAYS AS (shop || ' ' || order_no || ' ' || product_name || ' ' || sku || ' ' || tracking_no || ' ' || customer_note) STORED,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS wdt_ordered_at_idx ON public.wangdiantong_orders (ordered_at DESC, source_key);
CREATE INDEX IF NOT EXISTS wdt_shop_idx ON public.wangdiantong_orders (shop, ordered_at DESC);
CREATE INDEX IF NOT EXISTS wdt_order_type_idx ON public.wangdiantong_orders (order_type, ordered_at DESC);
CREATE TABLE IF NOT EXISTS public.wangdiantong_imports (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  filename text NOT NULL, uploaded_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  inserted integer NOT NULL, updated integer NOT NULL, unchanged integer NOT NULL,
  summary_rows integer NOT NULL, duplicate_rows integer NOT NULL
);
ALTER TABLE public.wangdiantong_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wangdiantong_imports ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.import_wangdiantong_orders(p_rows jsonb, p_filename text, p_user text, p_summary integer, p_duplicates integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE n_inserted integer; n_updated integer; n_unchanged integer;
BEGIN
  LOCK TABLE public.wangdiantong_orders IN SHARE ROW EXCLUSIVE MODE;
  WITH incoming AS (
    SELECT * FROM jsonb_to_recordset(p_rows) AS r(source_key text, shop text, order_no text, product_name text, customer_note text, sku text, total_price numeric, order_type text, quantity bigint, warehouse text, unit_price numeric, region text, tracking_no text, shipped_at text, ordered_at text)
  ), changed AS (
    INSERT INTO public.wangdiantong_orders AS target (source_key,shop,order_no,product_name,customer_note,sku,total_price,order_type,quantity,warehouse,unit_price,region,tracking_no,shipped_at,ordered_at)
    SELECT source_key,shop,order_no,product_name,customer_note,sku,total_price,order_type,quantity,warehouse,unit_price,region,tracking_no,shipped_at,ordered_at FROM incoming
    ON CONFLICT (source_key) DO UPDATE SET shop=excluded.shop, order_no=excluded.order_no, product_name=excluded.product_name, customer_note=excluded.customer_note, sku=excluded.sku, total_price=excluded.total_price, order_type=excluded.order_type, quantity=excluded.quantity, warehouse=excluded.warehouse, unit_price=excluded.unit_price, region=excluded.region, tracking_no=excluded.tracking_no, shipped_at=excluded.shipped_at, ordered_at=excluded.ordered_at, updated_at=now()
    WHERE (target.shop,target.order_no,target.product_name,target.customer_note,target.sku,target.total_price,target.order_type,target.quantity,target.warehouse,target.unit_price,target.region,target.tracking_no,target.shipped_at,target.ordered_at)
    IS DISTINCT FROM (excluded.shop,excluded.order_no,excluded.product_name,excluded.customer_note,excluded.sku,excluded.total_price,excluded.order_type,excluded.quantity,excluded.warehouse,excluded.unit_price,excluded.region,excluded.tracking_no,excluded.shipped_at,excluded.ordered_at)
    RETURNING (xmax = 0) AS inserted
  ) SELECT count(*) FILTER (WHERE inserted), count(*) FILTER (WHERE NOT inserted) INTO n_inserted,n_updated FROM changed;
  n_unchanged := jsonb_array_length(p_rows) - n_inserted - n_updated;
  INSERT INTO public.wangdiantong_imports(filename,uploaded_by,inserted,updated,unchanged,summary_rows,duplicate_rows)
  VALUES (p_filename,p_user,n_inserted,n_updated,n_unchanged,p_summary,p_duplicates);
  RETURN jsonb_build_object('inserted',n_inserted,'updated',n_updated,'unchanged',n_unchanged,'summaryRows',p_summary,'duplicateRows',p_duplicates);
END;
$$;
REVOKE ALL ON FUNCTION public.import_wangdiantong_orders(jsonb,text,text,integer,integer) FROM PUBLIC;
REVOKE ALL ON public.wangdiantong_orders, public.wangdiantong_imports FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT, UPDATE ON public.wangdiantong_orders, public.wangdiantong_imports TO service_role;
    GRANT USAGE, SELECT ON SEQUENCE public.wangdiantong_imports_id_seq TO service_role;
    GRANT EXECUTE ON FUNCTION public.import_wangdiantong_orders(jsonb,text,text,integer,integer) TO service_role;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
