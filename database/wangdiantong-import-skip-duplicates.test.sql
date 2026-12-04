BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SET ROLE vision_support_stage_api;
DO $$
DECLARE
  order_no text := 'codex-dedupe-' || gen_random_uuid()::text;
  first_item jsonb;
  second_item jsonb;
  third_item jsonb;
  different_time jsonb;
  result jsonb;
  stored_quantity bigint;
  stored_price numeric;
BEGIN
  first_item := jsonb_build_object('source_key', encode(sha256(convert_to(order_no || '-1','UTF8')),'hex'), 'shop','测试店','order_no',order_no,'product_name','测试主品','customer_note','','sku','test-main','total_price','100','order_type','网店销售','quantity','1','warehouse','测试仓','unit_price','100','region','','tracking_no','','shipped_at','2026-12-04 10:00:00','ordered_at','2026-12-04 09:00:00');
  second_item := first_item || jsonb_build_object('source_key',encode(sha256(convert_to(order_no || '-2','UTF8')),'hex'),'sku','test-accessory','product_name','测试副品','total_price','0','unit_price','0');
  third_item := second_item || jsonb_build_object('source_key',encode(sha256(convert_to(order_no || '-3','UTF8')),'hex'),'sku','test-extra');
  different_time := first_item || jsonb_build_object('source_key',encode(sha256(convert_to(order_no || '-4','UTF8')),'hex'),'ordered_at','2026-12-04 09:30:00');
  result := public.import_wangdiantong_orders(jsonb_build_array(first_item,second_item),'synthetic-first.csv','synthetic-test',0,0);
  IF (result->>'inserted')::int <> 2 THEN RAISE EXCEPTION 'Initial import failed: %',result; END IF;
  result := public.import_wangdiantong_orders(jsonb_build_array(first_item || jsonb_build_object('quantity','9','total_price','999'),third_item,different_time),'synthetic-overlap.csv','synthetic-test',0,1);
  IF (result->>'inserted')::int <> 1 OR (result->>'unchanged')::int <> 2 OR (result->>'skippedOrders')::int <> 1 OR (result->>'updated')::int <> 0 OR (result->>'duplicateRows')::int <> 1 THEN RAISE EXCEPTION 'Overlap counts incorrect: %',result; END IF;
  SELECT quantity,total_price INTO stored_quantity,stored_price FROM public.wangdiantong_orders WHERE source_key=first_item->>'source_key';
  IF stored_quantity IS DISTINCT FROM 1 OR stored_price IS DISTINCT FROM 100 THEN RAISE EXCEPTION 'Existing order was overwritten'; END IF;
  IF EXISTS (SELECT 1 FROM public.wangdiantong_orders WHERE source_key=third_item->>'source_key') THEN RAISE EXCEPTION 'Existing order was partially duplicated'; END IF;
  result := public.import_wangdiantong_orders(jsonb_build_array(first_item,second_item,different_time),'synthetic-repeat.csv','synthetic-test',0,0);
  IF (result->>'inserted')::int <> 0 OR (result->>'unchanged')::int <> 3 OR (result->>'skippedOrders')::int <> 2 THEN RAISE EXCEPTION 'Repeated import incorrect: %',result; END IF;
  RAISE NOTICE 'PASS: whole-order deduplication, multiple initial SKU rows, unique new order time, unchanged stored data';
END $$;
RESET ROLE;
ROLLBACK;
