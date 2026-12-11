BEGIN;
CREATE OR REPLACE FUNCTION public.delete_wangdiantong_orders(p_keys text[])
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE deleted_count integer;
BEGIN
  IF coalesce(cardinality(p_keys), 0) NOT BETWEEN 1 AND 500 OR EXISTS (SELECT 1 FROM unnest(p_keys) AS k WHERE k IS NULL OR k !~ '^[a-f0-9]{64}$') THEN
    RAISE EXCEPTION 'Invalid order selection';
  END IF;
  DELETE FROM public.wangdiantong_orders WHERE source_key = ANY(p_keys);
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;
REVOKE ALL ON FUNCTION public.delete_wangdiantong_orders(text[]) FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT DELETE ON public.wangdiantong_orders TO service_role;
    GRANT EXECUTE ON FUNCTION public.delete_wangdiantong_orders(text[]) TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vision_support_stage_api') THEN
    GRANT DELETE ON public.wangdiantong_orders TO vision_support_stage_api;
    DROP POLICY IF EXISTS wdt_orders_backend_delete ON public.wangdiantong_orders;
    CREATE POLICY wdt_orders_backend_delete ON public.wangdiantong_orders
      FOR DELETE TO vision_support_stage_api USING (true);
    GRANT EXECUTE ON FUNCTION public.delete_wangdiantong_orders(text[]) TO vision_support_stage_api;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
