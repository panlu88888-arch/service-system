BEGIN;
ALTER TABLE public.erp_codes ADD COLUMN IF NOT EXISTS product_type text NOT NULL DEFAULT '' CHECK (product_type IN ('', '主品', '副品'));
CREATE INDEX IF NOT EXISTS wdt_shipped_at_idx ON public.wangdiantong_orders (shipped_at DESC, source_key ASC);
CREATE INDEX IF NOT EXISTS wdt_online_shipped_at_idx ON public.wangdiantong_orders (shipped_at) WHERE order_type = '网店销售';
CREATE OR REPLACE FUNCTION public.summarize_wangdiantong_shipping(p_start text, p_end text)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  WITH grouped AS (
    SELECT left(shipped_at, 10) AS date, shop, sku,
      (array_agg(product_name ORDER BY source_key))[1] AS product_name,
      coalesce(string_agg(DISTINCT btrim(warehouse), '、') FILTER (WHERE btrim(warehouse) <> ''), '') AS warehouse,
      sum(quantity) AS quantity, sum(total_price) AS amount
    FROM public.wangdiantong_orders
    WHERE order_type = '网店销售' AND shipped_at >= p_start AND shipped_at < p_end
    GROUP BY left(shipped_at, 10), shop, sku
  ), named AS (
    SELECT g.date, g.shop, g.sku, g.warehouse, g.quantity, g.amount, coalesce(e.product_type, '') AS product_type,
      CASE WHEN nullif(btrim(e.short_name), '') IS NOT NULL AND btrim(e.short_name) <> g.sku THEN btrim(e.short_name) ELSE g.product_name END AS product_name,
      (nullif(btrim(e.short_name), '') IS NULL OR btrim(e.short_name) = g.sku) AS missing_short_name,
      CASE WHEN g.quantity = 0 THEN NULL ELSE g.amount / g.quantity END AS unit_price
    FROM grouped g LEFT JOIN public.erp_codes e ON e.erp_code = g.sku
  )
  SELECT coalesce(jsonb_agg(to_jsonb(named)), '[]'::jsonb) FROM named;
$$;
REVOKE ALL ON FUNCTION public.summarize_wangdiantong_shipping(text,text) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vision_support_stage_api') THEN
    GRANT EXECUTE ON FUNCTION public.summarize_wangdiantong_shipping(text,text) TO vision_support_stage_api;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.summarize_wangdiantong_shipping(text,text) TO service_role;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;