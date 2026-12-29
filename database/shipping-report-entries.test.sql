BEGIN;
SET LOCAL ROLE vision_support_stage_api;
DO $$
DECLARE
  code text;
  combined jsonb;
BEGIN
  SELECT erp_code INTO STRICT code FROM public.erp_codes WHERE btrim(short_name) <> '' AND btrim(short_name) <> erp_code LIMIT 1;
  INSERT INTO public.wangdiantong_orders (source_key, shop, order_no, product_name, sku, total_price, order_type, quantity, unit_price, shipped_at, warehouse)
  VALUES ('shipping-report-manual-qa', '发货报表验收店铺', 'qa', '原始商品名', code, 39.98, '网店销售', 2, 19.99, '2026-12-01 09:30:00', '仓库甲');
  INSERT INTO public.shipping_report_entries (batch_id, line_no, shipped_on, shop, sku, warehouse, quantity, unit_price, created_by)
  VALUES ('60fc29b8-8578-4e3b-aae6-1024a80f5de1', 1, '2026-12-01', '发货报表验收店铺', code, '仓库乙', 3, 10.01, 'qa'),
         ('60fc29b8-8578-4e3b-aae6-1024a80f5de1', 2, '2026-12-01', '发货报表验收店铺', code, '仓库乙', 1, 0, 'qa'),
         ('60fc29b8-8578-4e3b-aae6-1024a80f5de1', 3, '2026-12-02', '发货报表验收店铺', code, '仓库乙', 1, 1, 'qa');
  BEGIN
    INSERT INTO public.shipping_report_entries (batch_id, line_no, shipped_on, shop, sku, warehouse, quantity, unit_price, created_by)
    SELECT batch_id, line_no, shipped_on, shop, sku, warehouse, quantity, unit_price, created_by
    FROM public.shipping_report_entries WHERE batch_id = '60fc29b8-8578-4e3b-aae6-1024a80f5de1';
    RAISE EXCEPTION 'Repeated entries should have failed';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  SELECT item INTO STRICT combined FROM jsonb_array_elements(public.summarize_wangdiantong_shipping('2026-12-01','2026-12-02')) AS item
  WHERE item->>'shop' = '发货报表验收店铺';
  IF (combined->>'quantity')::numeric <> 6 OR (combined->>'amount')::numeric <> 70.01
    OR abs((combined->>'unit_price')::numeric - 70.01 / 6) > 0.000001
    OR NOT (string_to_array(combined->>'warehouse', '、') @> ARRAY['仓库甲','仓库乙'])
    OR (combined->>'missing_short_name')::boolean THEN
    RAISE EXCEPTION 'Manual and imported lines did not merge as expected';
  END IF;
  IF (SELECT count(*) FROM jsonb_array_elements(public.summarize_wangdiantong_shipping('','2027-01-01')) AS item WHERE item->>'shop' = '发货报表验收店铺') <> 2 THEN
    RAISE EXCEPTION 'Incorrect monthly or unbounded report';
  END IF;
  IF EXISTS(SELECT 1 FROM public.wangdiantong_orders WHERE shop = '发货报表验收店铺' AND source_key <> 'shipping-report-manual-qa') THEN
    RAISE EXCEPTION 'Manual entries leaked into imported orders';
  END IF;
END $$;
ROLLBACK;
