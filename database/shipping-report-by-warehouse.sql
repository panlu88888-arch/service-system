BEGIN;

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
    SELECT date, shop, sku, coalesce(btrim(warehouse), '') AS warehouse,
      (array_agg(product_name ORDER BY source_priority, source_key))[1] AS product_name,
      sum(quantity) AS quantity, sum(total_price) AS amount
    FROM source
    GROUP BY date, shop, sku, coalesce(btrim(warehouse), '')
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

NOTIFY pgrst, 'reload schema';
COMMIT;
