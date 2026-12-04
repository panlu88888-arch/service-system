BEGIN ISOLATION LEVEL REPEATABLE READ;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SET LOCAL ROLE vision_support_stage_api;

DO $$
DECLARE
  sample text := 'overview-test-' || gen_random_uuid()::text || '-';
  before_counts jsonb := public.wdt_return_overview();
  after_counts jsonb;
  flagged text[];
BEGIN
  INSERT INTO public.wangdiantong_returns
    (source_key, return_no, shop, order_no, tracking_no, created_time, return_type, refund_amount, process_status, sync_status)
  SELECT sample || suffix, sample || suffix, shop,
    CASE WHEN order_id = '' THEN '' ELSE sample || order_id END,
    CASE WHEN tracking_id = '' THEN '' ELSE tracking_space || sample || tracking_id || tracking_space END,
    '2026-' || created_on, '退款', 0, process_status, sync_status
  FROM (VALUES
    ('a','店铺一','1','ab',' ','11-30 10:00:00','待收货','review'),
    ('b','店铺一','1','ab','','12-01 10:00:00','已完成','needs_details'),
    ('c','店铺一','2','AB','','12-03 10:00:00','待收货','declined'),
    ('d','店铺一','3','de','','12-03 10:00:00','已完成','not_applicable'),
    ('e','店铺一','3','de','','12-03 10:00:00','已完成','not_applicable'),
    ('f','店铺一','4','fg','','12-03 10:00:00','已完成','not_applicable'),
    ('g','店铺二','4','fg','','12-03 10:00:00','已完成','pending'),
    ('h','店铺一','5','','','12-03 10:00:00','已完成','not_applicable'),
    ('i','店铺二','6','','','12-03 10:00:00','已完成','not_applicable'),
    ('j','店铺一','','jk','','12-03 10:00:00','已完成','not_applicable'),
    ('k','店铺一','7','jk','','12-03 10:00:00','已完成','not_applicable')
  ) AS fixture(suffix, shop, order_id, tracking_id, tracking_space, created_on, process_status, sync_status);

  SELECT array_agg(source_key ORDER BY source_key) INTO flagged
  FROM public.wdt_return_tracking_anomalies(NULL) WHERE source_key LIKE sample || '%';
  IF flagged IS DISTINCT FROM ARRAY[sample || 'a', sample || 'b', sample || 'c', sample || 'f', sample || 'g'] THEN
    RAISE EXCEPTION 'Unexpected tracking anomaly membership: %', flagged;
  END IF;

  -- A listing showing only record a must still see its conflict with record c.
  SELECT array_agg(source_key) INTO flagged
  FROM public.wdt_return_tracking_anomalies(ARRAY[sample || 'a']);
  IF flagged IS DISTINCT FROM ARRAY[sample || 'a'] THEN
    RAISE EXCEPTION 'Page-scoped anomaly check missed a matching record outside the page';
  END IF;

  after_counts := public.wdt_return_overview();
  IF (after_counts->>'awaitingReceipt')::bigint - (before_counts->>'awaitingReceipt')::bigint <> 2
    OR (after_counts->>'anomalies')::bigint - (before_counts->>'anomalies')::bigint <> 5
    OR (after_counts->>'manualReview')::bigint - (before_counts->>'manualReview')::bigint <> 2 THEN
    RAISE EXCEPTION 'Overview counts do not match the inserted test cases';
  END IF;
  RAISE NOTICE 'PASS: return dashboard counts and cross-shop, cross-order and cross-page tracking anomalies';
END $$;
ROLLBACK;
