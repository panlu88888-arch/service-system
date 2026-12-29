BEGIN;

CREATE TABLE IF NOT EXISTS public.shipping_report_entries (
  batch_id uuid NOT NULL,
  line_no integer NOT NULL CHECK (line_no > 0),
  shipped_on date NOT NULL,
  shop text NOT NULL CHECK (btrim(shop) <> ''),
  sku text NOT NULL CHECK (btrim(sku) <> ''),
  warehouse text NOT NULL CHECK (btrim(warehouse) <> ''),
  quantity bigint NOT NULL CHECK (quantity > 0),
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (batch_id, line_no)
);
CREATE INDEX IF NOT EXISTS shipping_report_entries_date_idx ON public.shipping_report_entries (shipped_on);
ALTER TABLE public.shipping_report_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shipping_report_entries FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.summarize_wangdiantong_shipping(p_start text, p_end text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  WITH source AS (
    SELECT left(shipped_at, 10) AS date, shop, sku, product_name, warehouse, quantity, total_price, source_key,
           0 AS source_priority
    FROM public.wangdiantong_orders
    WHERE order_type = '网店销售' AND shipped_at >= p_start AND shipped_at < p_end
    UNION ALL
    SELECT to_char(shipped_on, 'YYYY-MM-DD'), shop, sku, NULL::text, warehouse, quantity, quantity * unit_price,
           batch_id::text, 1
    FROM public.shipping_report_entries
    WHERE shipped_on >= coalesce(nullif(p_start, '')::date, '-infinity'::date)
      AND shipped_on < p_end::date
  ), grouped AS (
    SELECT date, shop, sku,
      (array_agg(product_name ORDER BY source_priority, source_key))[1] AS product_name,
      coalesce(string_agg(DISTINCT btrim(warehouse), '、') FILTER (WHERE btrim(warehouse) <> ''), '') AS warehouse,
      sum(quantity) AS quantity, sum(total_price) AS amount
    FROM source
    GROUP BY date, shop, sku
  ), named AS (
    SELECT g.date, g.shop, g.sku, g.warehouse, g.quantity, g.amount, coalesce(e.product_type, '') AS product_type,
      CASE WHEN nullif(btrim(e.short_name), '') IS NOT NULL AND btrim(e.short_name) <> g.sku THEN btrim(e.short_name)
           ELSE coalesce(g.product_name, nullif(btrim(e.name), ''), g.sku) END AS product_name,
      (nullif(btrim(e.short_name), '') IS NULL OR btrim(e.short_name) = g.sku) AS missing_short_name,
      CASE WHEN g.quantity = 0 THEN NULL ELSE g.amount / g.quantity END AS unit_price
    FROM grouped g LEFT JOIN public.erp_codes e ON e.erp_code = g.sku
  )
  SELECT coalesce(jsonb_agg(to_jsonb(named)), '[]'::jsonb) FROM named;
$$;
REVOKE ALL ON FUNCTION public.summarize_wangdiantong_shipping(text,text) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vision_support_stage_api') THEN
    GRANT SELECT, INSERT ON public.shipping_report_entries TO vision_support_stage_api;
    DROP POLICY IF EXISTS shipping_report_entries_backend ON public.shipping_report_entries;
    CREATE POLICY shipping_report_entries_backend ON public.shipping_report_entries
      TO vision_support_stage_api USING (true) WITH CHECK (true);
    GRANT EXECUTE ON FUNCTION public.summarize_wangdiantong_shipping(text,text) TO vision_support_stage_api;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT, INSERT ON public.shipping_report_entries TO service_role;
    GRANT EXECUTE ON FUNCTION public.summarize_wangdiantong_shipping(text,text) TO service_role;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
