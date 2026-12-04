BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE INDEX IF NOT EXISTS wdt_returns_tracking_lookup_idx
  ON public.wangdiantong_returns (upper(btrim(tracking_no)))
  WHERE upper(btrim(tracking_no)) <> '';

CREATE OR REPLACE FUNCTION public.wdt_return_tracking_anomalies(p_source_keys text[])
RETURNS TABLE(source_key text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT r.source_key
  FROM public.wangdiantong_returns r
  WHERE (p_source_keys IS NULL OR r.source_key = ANY(p_source_keys))
    AND upper(btrim(r.tracking_no)) <> ''
    AND EXISTS (
      SELECT 1
      FROM public.wangdiantong_returns other
      WHERE upper(btrim(other.tracking_no)) <> ''
        AND upper(btrim(other.tracking_no)) = upper(btrim(r.tracking_no))
        AND (
          btrim(other.shop) <> btrim(r.shop)
          OR nullif(btrim(other.order_no), '') <> nullif(btrim(r.order_no), '')
        )
    );
$$;

CREATE OR REPLACE FUNCTION public.wdt_return_overview()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public, pg_temp AS $$
  SELECT jsonb_build_object(
    'awaitingReceipt', count(*) FILTER (WHERE process_status = '待收货'),
    'anomalies', (SELECT count(*) FROM public.wdt_return_tracking_anomalies(NULL)),
    'manualReview', count(*) FILTER (WHERE sync_status IN ('review', 'needs_details'))
  )
  FROM public.wangdiantong_returns;
$$;

REVOKE ALL ON FUNCTION public.wdt_return_tracking_anomalies(text[]), public.wdt_return_overview() FROM PUBLIC;
DO $$ DECLARE role_name text; BEGIN
  FOREACH role_name IN ARRAY ARRAY['service_role', 'vision_support_stage_api'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION public.wdt_return_tracking_anomalies(text[]), public.wdt_return_overview() TO %I', role_name);
    END IF;
  END LOOP;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
