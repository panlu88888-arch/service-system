BEGIN;
SET LOCAL ROLE vision_support_stage_api;
DO $$
DECLARE
  code text;
  warehouse_a jsonb;
  warehouse_b jsonb;
  report jsonb;
BEGIN
  SELECT erp_code INTO STRICT code FROM public.erp_codes WHERE btrim(short_name) <> '' AND btrim(short_name) <> erp_code LIMIT 1;
  INSERT INTO public.wangdiantong_orders (source_key, shop, order_no, product_name, sku, total_price, order_type, quantity, unit_price, shipped_at, warehouse)
  VALUES ('shipping-report-manual-qa', '发货报表验收店铺', 'qa', '原始商品名', code, 39.98, '网店销售', 2, 19.99, '2026-12-01 09:30:00', '仓库甲');
  INSERT INTO public.shipping_report_entries (batch_id, line_no, shipped_on, shop, sku, warehouse, quantity, unit_price, created_by)
  VALUES ('60fc29b8-8578-4e3b-aae6-1024a80f5de1', 1, '2026-12-01', '发货报表验收店铺', code, '仓库甲 ', 3, 10.01, 'qa'),
         ('60fc29b8-8578-4e3b-aae6-1024a80f5de1', 2, '2026-12-01', '发货报表验收店铺', code, '仓库乙', 1, 10, 'qa'),
         ('60fc29b8-8578-4e3b-aae6-1024a80f5de1', 3, '2026-12-02', '发货报表验收店铺', code, '仓库乙', 1, 1, 'qa');
  BEGIN
    INSERT INTO public.shipping_report_entries (batch_id, line_no, shipped_on, shop, sku, warehouse, quantity, unit_price, created_by)
    SELECT batch_id, line_no, shipped_on, shop, sku, warehouse, quantity, unit_price, created_by
    FROM public.shipping_report_entries WHERE batch_id = '60fc29b8-8578-4e3b-aae6-1024a80f5de1';
    RAISE EXCEPTION 'Repeated entries should have failed';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  SELECT jsonb_agg(item) INTO report
  FROM jsonb_array_elements(public.summarize_wangdiantong_shipping('2026-12-01','2026-12-02')) AS item
  WHERE item->>'shop' = '发货报表验收店铺';
  IF jsonb_array_length(report) IS DISTINCT FROM 2 THEN
    RAISE EXCEPTION 'Expected one line per warehouse';
  END IF;
  SELECT item INTO STRICT warehouse_a FROM jsonb_array_elements(report) AS item WHERE item->>'warehouse' = '仓库甲';
  SELECT item INTO STRICT warehouse_b FROM jsonb_array_elements(report) AS item WHERE item->>'warehouse' = '仓库乙';
  IF (warehouse_a->>'quantity')::numeric IS DISTINCT FROM 5 OR (warehouse_a->>'amount')::numeric IS DISTINCT FROM 70.01
    OR (warehouse_a->>'unit_price')::numeric IS DISTINCT FROM 14.002
    OR (warehouse_b->>'quantity')::numeric IS DISTINCT FROM 1 OR (warehouse_b->>'amount')::numeric IS DISTINCT FROM 10
    OR (warehouse_b->>'unit_price')::numeric IS DISTINCT FROM 10
    OR (warehouse_a->>'missing_short_name')::boolean IS DISTINCT FROM false
    OR (warehouse_b->>'missing_short_name')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Incorrect warehouse quantities, amounts, prices, or product names';
  END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(public.summarize_wangdiantong_shipping('','2027-01-01')) AS item WHERE item->>'shop' = '发货报表验收店铺') <> 3 THEN
    RAISE EXCEPTION 'Incorrect monthly or unbounded report';
  END IF;
  IF EXISTS(SELECT 1 FROM public.wangdiantong_orders WHERE shop = '发货报表验收店铺' AND source_key <> 'shipping-report-manual-qa') THEN
    RAISE EXCEPTION 'Manual entries leaked into imported orders';
  END IF;
END $$;
ROLLBACK;
