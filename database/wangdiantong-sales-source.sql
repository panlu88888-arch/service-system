BEGIN;

ALTER TABLE public.wangdiantong_orders
  ADD COLUMN IF NOT EXISTS sales_source text NOT NULL DEFAULT 'self_sold'
  CHECK (sales_source IN ('self_sold', 'influencer'));

CREATE OR REPLACE FUNCTION public.set_wangdiantong_sales_source(p_source_key text, p_sales_source text)
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  updated_count integer;
BEGIN
  IF p_sales_source IS NULL OR p_sales_source NOT IN ('self_sold', 'influencer') THEN
    RAISE EXCEPTION 'Invalid sales source' USING ERRCODE = '22023';
  END IF;

  UPDATE public.wangdiantong_orders AS detail
  SET sales_source = p_sales_source, updated_at = now()
  FROM public.wangdiantong_orders AS selected
  WHERE selected.source_key = p_source_key
    AND (
      (selected.order_no = '' AND detail.source_key = selected.source_key)
      OR (selected.order_no <> '' AND detail.order_no <> '' AND detail.order_no = selected.order_no
          AND detail.shop = selected.shop AND detail.ordered_at = selected.ordered_at)
    );
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

REVOKE ALL ON FUNCTION public.set_wangdiantong_sales_source(text, text) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT EXECUTE ON FUNCTION public.set_wangdiantong_sales_source(text, text) TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vision_support_stage_api') THEN
    GRANT EXECUTE ON FUNCTION public.set_wangdiantong_sales_source(text, text) TO vision_support_stage_api;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
