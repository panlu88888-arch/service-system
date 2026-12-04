BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET ROLE vision_support_stage_api;
DO $$
DECLARE result jsonb; source jsonb; payload jsonb; test_no text:='codex-test-'||gen_random_uuid()::text; types text[]:=ARRAY['退货','换货','维修','退款','退款不退货']; i int; k text; track text; n int;
BEGIN
 FOR i IN 1..5 LOOP
   k:=encode(sha256(convert_to(test_no||i::text,'UTF8')),'hex');
   source:=jsonb_build_array(jsonb_build_object('source_key',k,'created_time','2026-12-04 11:00:00','return_no',test_no||i,'shop','测试店','return_type',types[i],'process_status','待审核','platform_status','等待退货','order_no',test_no||i,'refund_amount','99.90','refund_stage','售后','refund_reason','测试','warehouse','','carrier','','tracking_no',CASE WHEN i=1 THEN 'TEST-RETURN-TRACK' ELSE '' END,'system_order_no','','note',''));
   result:=public.import_wangdiantong_returns(source,'synthetic-test.csv','synthetic-test',0,0);
   IF (result->>'inserted')::int<>1 THEN RAISE EXCEPTION 'Expected new row'; END IF;
   result:=public.import_wangdiantong_returns(source,'synthetic-test.csv','synthetic-test',0,0);
   IF (result->>'unchanged')::int<>1 THEN RAISE EXCEPTION 'Expected deduplication'; END IF;
 END LOOP;
 SELECT count(*) INTO n FROM public.wangdiantong_returns WHERE return_no LIKE test_no||'%' AND notice_pending AND sync_status='pending';
 IF n<>3 THEN RAISE EXCEPTION 'Expected exactly 3 eligible notices, got %',n; END IF;
 SELECT jsonb_agg(jsonb_build_object('source_key',source_key,'shop',shop,'order_no',order_no,'new_id',gen_random_uuid()::text,'platform','天猫','model','测试型号','defective','无','price','99.90','address','','customer_service_note','','shipping_items','[]'::jsonb)) INTO payload FROM public.wangdiantong_returns WHERE return_no LIKE test_no||'%';
 result:=public.sync_wdt_returns(payload);
 IF (result->>'created')::int<>3 THEN RAISE EXCEPTION 'Expected 3 created, got %',result; END IF;
 result:=public.sync_wdt_returns(payload);
 IF (result->>'created')::int<>0 THEN RAISE EXCEPTION 'Duplicated after-sales'; END IF;
 SELECT return_logistics_no INTO track FROM public.after_sales_orders WHERE order_no=test_no||'1';
 IF track IS DISTINCT FROM 'TEST-RETURN-TRACK' THEN RAISE EXCEPTION 'Return tracking missing'; END IF;
 UPDATE public.wangdiantong_returns SET tracking_no='TEST-RETURN-UPDATED' WHERE return_no=test_no||'1';
 result:=public.sync_wdt_returns(payload);
 SELECT return_logistics_no INTO track FROM public.after_sales_orders WHERE order_no=test_no||'1';
 IF track IS DISTINCT FROM 'TEST-RETURN-UPDATED' THEN RAISE EXCEPTION 'Return tracking did not update'; END IF;
 SELECT count(*) INTO n FROM public.after_sales_orders WHERE order_no LIKE test_no||'%';
 IF n<>3 THEN RAISE EXCEPTION 'Expected 3 after-sales rows'; END IF;
 RAISE NOTICE 'PASS: deduplication, eligible types, notifications, after-sales creation and tracking update';
END $$;
RESET ROLE;
ROLLBACK;
