BEGIN;

CREATE OR REPLACE FUNCTION public.live_performance_platform(label text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE SET search_path = pg_catalog AS $$
  SELECT CASE
    WHEN label LIKE '%抖音%' THEN '抖音'
    WHEN label LIKE '%视频号%' OR label LIKE '%微信小店%' THEN '视频号'
    WHEN label LIKE '%小红书%' THEN '小红书'
  END;
$$;

CREATE OR REPLACE VIEW public.live_performance_shop_mappings AS
SELECT lower(btrim(mapping->>'shopName')) AS shop, lower(btrim(mapping->>'shortName')) AS alias
FROM public.system_config AS config
CROSS JOIN LATERAL jsonb_array_elements(
  CASE WHEN jsonb_typeof(config.config_value) = 'array' THEN config.config_value ELSE '[]'::jsonb END
) AS mapping
WHERE config.config_key = 'platformMappings'
  AND btrim(mapping->>'shopName') <> '' AND btrim(mapping->>'shortName') <> '';

CREATE OR REPLACE VIEW public.live_performance_sales AS
SELECT platform.platform_group, sale.*
FROM public.wangdiantong_orders AS sale
CROSS JOIN LATERAL (
  SELECT COALESCE(
    (SELECT min(public.live_performance_platform(mapping.alias))
     FROM public.live_performance_shop_mappings AS mapping
     WHERE mapping.shop = lower(btrim(sale.shop))),
    public.live_performance_platform(sale.shop)
  ) AS platform_group
) AS platform
WHERE sale.order_type = '网店销售' AND platform.platform_group IS NOT NULL;

CREATE OR REPLACE VIEW public.live_performance_orders AS
SELECT * FROM public.live_performance_sales WHERE ordered_at >= '2026-12-01 00:00:00';

CREATE OR REPLACE VIEW public.live_performance_returns AS
SELECT refund.*, original.shop AS original_shop, original.ordered_at AS original_ordered_at, original.platform_group
FROM public.return_orders AS refund
CROSS JOIN LATERAL (SELECT lower(btrim(refund.platform)) AS alias) AS refund_platform
CROSS JOIN LATERAL (
  SELECT min(sale.shop) AS shop, min(sale.ordered_at) AS ordered_at, min(sale.platform_group) AS platform_group
  FROM public.live_performance_sales AS sale
  WHERE sale.order_no = btrim(refund.order_no) AND sale.order_no <> ''
    AND (
      (refund_platform.alias IN ('抖音', '视频号', '小红书', '微信视频号', '微信小店')
       AND sale.platform_group = public.live_performance_platform(refund_platform.alias))
      OR EXISTS (
        SELECT 1 FROM public.live_performance_shop_mappings AS mapping
        WHERE mapping.alias = refund_platform.alias AND mapping.shop = lower(btrim(sale.shop))
      )
      OR refund_platform.alias = lower(btrim(sale.shop))
    )
  HAVING count(DISTINCT (sale.shop, sale.ordered_at)) = 1
) AS original
WHERE original.ordered_at >= '2026-12-01 00:00:00';

REVOKE ALL ON FUNCTION public.live_performance_platform(text) FROM PUBLIC;
REVOKE ALL ON public.live_performance_shop_mappings, public.live_performance_sales,
  public.live_performance_orders, public.live_performance_returns FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.live_performance_platform(text) TO service_role;
    GRANT SELECT ON public.live_performance_orders, public.live_performance_returns TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vision_support_stage_api') THEN
    GRANT EXECUTE ON FUNCTION public.live_performance_platform(text) TO vision_support_stage_api;
    GRANT SELECT ON public.live_performance_orders, public.live_performance_returns TO vision_support_stage_api;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
