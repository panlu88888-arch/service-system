BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
SET ROLE vision_support_stage_api;
DO $$
DECLARE result jsonb; source jsonb; payload jsonb; late_tracking_payload jsonb; test_no text:='codex-test-'||gen_random_uuid()::text; types text[]:=ARRAY['退货','换货','维修','退款','退款不退货']; i int; k text; track text; n int; linked_id text;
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
 -- Reimport the same exchange after tracking appears. The warehouse's outbound
 -- tracking is deliberately different and must never become return logistics.
 k:=encode(sha256(convert_to(test_no||'2','UTF8')),'hex');
 SELECT after_sales_id INTO STRICT linked_id FROM public.wangdiantong_returns WHERE source_key=k;
 IF NOT EXISTS(SELECT 1 FROM public.after_sales_orders WHERE id=linked_id AND coalesce(return_logistics_no,'')='') THEN
   RAISE EXCEPTION 'Expected an already linked exchange without return tracking';
 END IF;
 SELECT jsonb_build_array(to_jsonb(r)) INTO source FROM public.wangdiantong_returns r WHERE source_key=k;
 late_tracking_payload:=jsonb_build_array(jsonb_build_object('source_key',k,'shop','测试店','order_no',test_no||'2','platform','天猫','new_id',gen_random_uuid()::text,
   'shipping_items',jsonb_build_array(jsonb_build_object('tracking_no','TEST-OUTBOUND-TRACK'))));
 result:=public.import_wangdiantong_returns(
   jsonb_set(jsonb_set(source,'{0,tracking_no}','"TEST-LATE-RETURN-TRACK"'),'{0,process_status}','"已完成"'),
   'day-three.csv','synthetic-test',0,0);
 IF (result->>'inserted')::int<>0 OR (result->>'updated')::int<>1 THEN RAISE EXCEPTION 'Later export must update the original return: %',result; END IF;
 result:=public.sync_wdt_returns(late_tracking_payload);
 IF (result->>'created')::int<>0 OR (result->>'linked')::int<>1 OR NOT EXISTS(
   SELECT 1 FROM public.wangdiantong_returns r JOIN public.after_sales_orders a ON a.id=r.after_sales_id
   WHERE r.source_key=k AND a.id=linked_id AND r.tracking_no='TEST-LATE-RETURN-TRACK' AND a.return_logistics_no=r.tracking_no
 ) THEN RAISE EXCEPTION 'Logistics must be filled on the original linked case: %',result; END IF;
 SELECT jsonb_build_array(to_jsonb(r)) INTO source FROM public.wangdiantong_returns r WHERE source_key=k;
 result:=public.import_wangdiantong_returns(source,'day-three-repeat.csv','synthetic-test',0,0);
 IF (result->>'unchanged')::int<>1 THEN RAISE EXCEPTION 'Repeated export must be ignored: %',result; END IF;
 result:=public.import_wangdiantong_returns(jsonb_set(source,'{0,tracking_no}','""'),'blank-tracking.csv','synthetic-test',0,0);
 IF (result->>'unchanged')::int<>1 THEN RAISE EXCEPTION 'An empty export must preserve existing return tracking: %',result; END IF;
 result:=public.sync_wdt_returns(late_tracking_payload);
 IF (result->>'created')::int<>0 OR (result->>'linked')::int<>0 THEN RAISE EXCEPTION 'Unchanged exports must not resync the case: %',result; END IF;
 UPDATE public.wangdiantong_returns SET manual_sync=true, sync_status='pending' WHERE return_no=test_no||'4';
 result:=public.sync_wdt_returns(payload);
 IF (result->>'created')::int<>1 THEN RAISE EXCEPTION 'Manual refund sync failed: %',result; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.after_sales_orders WHERE order_no=test_no||'4' AND after_sales_type='退货' AND recorder='旺店通手动同步') THEN RAISE EXCEPTION 'Manual refund origin/type wrong'; END IF;
 UPDATE public.wangdiantong_returns SET tracking_no='TEST-MANUAL-TRACK' WHERE return_no=test_no||'4';
 result:=public.sync_wdt_returns(payload);
 IF NOT EXISTS(SELECT 1 FROM public.after_sales_orders WHERE order_no=test_no||'4' AND return_logistics_no='TEST-MANUAL-TRACK') THEN RAISE EXCEPTION 'Manual tracking update failed'; END IF;
 -- Seed actual shipments for the three recall cases (each matching shop and order).
 INSERT INTO public.wangdiantong_orders(source_key,shop,order_no,product_name,sku,total_price,quantity,unit_price,shipped_at)
 SELECT encode(sha256(convert_to(test_no||'ship-'||suffix,'UTF8')),'hex'),'测试店',test_no||suffix,'测试商品','TEST-SKU',99,1,99,'2026-12-04 10:00:00'
 FROM unnest(ARRAY['1','recall','new-recall']) AS suffix;
 -- A remark added to a previously synced order should change its auto-created type.
 UPDATE public.wangdiantong_returns SET note='【在途退】' WHERE return_no=test_no||'1';
 IF NOT EXISTS(SELECT 1 FROM public.wangdiantong_returns WHERE return_no=test_no||'1' AND sync_status='pending') THEN RAISE EXCEPTION 'Recall remark did not requeue'; END IF;
 result:=public.sync_wdt_returns(payload);
 IF NOT EXISTS(SELECT 1 FROM public.after_sales_orders WHERE order_no=test_no||'1' AND after_sales_type='召回' AND return_logistics_no='TEST-RETURN-UPDATED') THEN RAISE EXCEPTION 'Recall correction failed: %',result; END IF;
 -- A uniquely matching manual recall should be linked, never duplicated.
 k:=encode(sha256(convert_to(test_no||'recall','UTF8')),'hex');
 INSERT INTO public.after_sales_orders(id,date,platform,order_no,after_sales_type,recorder,return_logistics_no) VALUES(gen_random_uuid()::text,'2026-12-04','天猫',test_no||'recall','召回','测试客服','TEST-RECALL-TRACK');
 INSERT INTO public.wangdiantong_returns(source_key,return_no,shop,return_type,process_status,platform_status,order_no,refund_amount,tracking_no,note) VALUES(k,test_no||'recall','测试店','退货','待收货','退款成功',test_no||'recall',99,'TEST-RECALL-TRACK','【在途退】');
 result:=public.sync_wdt_returns(jsonb_build_array(jsonb_build_object('source_key',k,'shop','测试店','order_no',test_no||'recall','platform','天猫','new_id',gen_random_uuid()::text)));
 IF (result->>'linked')::int<>1 OR (result->>'created')::int<>0 THEN RAISE EXCEPTION 'Existing manual recall link failed: %',result; END IF;
 -- A new in-transit return must create a recall.
 k:=encode(sha256(convert_to(test_no||'new-recall','UTF8')),'hex');
 INSERT INTO public.wangdiantong_returns(source_key,return_no,shop,return_type,process_status,platform_status,order_no,refund_amount,note) VALUES(k,test_no||'new-recall','测试店','退货','待收货','退款成功',test_no||'new-recall',99,'【在途退】');
 result:=public.sync_wdt_returns(jsonb_build_array(jsonb_build_object('source_key',k,'shop','测试店','order_no',test_no||'new-recall','platform','天猫','model','测试型号','defective','无','new_id',gen_random_uuid()::text)));
 IF (result->>'created')::int<>1 OR NOT EXISTS(SELECT 1 FROM public.after_sales_orders WHERE order_no=test_no||'new-recall' AND after_sales_type='召回') THEN RAISE EXCEPTION 'New recall creation failed: %',result; END IF;
 -- An in-transit refund without a shipment requires explicit human confirmation.
 k:=encode(sha256(convert_to(test_no||'unshipped','UTF8')),'hex');
 INSERT INTO public.wangdiantong_returns(source_key,return_no,shop,return_type,process_status,platform_status,order_no,refund_amount,note) VALUES(k,test_no||'unshipped','测试店','退货','待收货','退款成功',test_no||'unshipped',99,'【在途退】');
 -- A row from a different shop or a row without a shipped time is not a shipment.
 INSERT INTO public.wangdiantong_orders(source_key,shop,order_no,product_name,sku,total_price,quantity,unit_price,shipped_at) VALUES
 (encode(sha256(convert_to(test_no||'other-shop','UTF8')),'hex'),'其他店',test_no||'unshipped','测试商品','TEST-SKU',99,1,99,'2026-12-04 10:00:00'),
 (encode(sha256(convert_to(test_no||'no-time','UTF8')),'hex'),'测试店',test_no||'unshipped','测试商品','TEST-SKU',99,1,99,'');
 payload:=jsonb_build_array(jsonb_build_object('source_key',k,'shop','测试店','order_no',test_no||'unshipped','platform','天猫','model','测试型号','defective','无','new_id',gen_random_uuid()::text));
 result:=public.sync_wdt_returns(payload);
 IF (result->>'created')::int<>0 OR (result->>'review')::int<>1 OR NOT EXISTS(SELECT 1 FROM public.wangdiantong_returns WHERE source_key=k AND sync_status='review' AND sync_message='疑似未发出仅退款，需要手动确认') THEN RAISE EXCEPTION 'Unshipped review failed: %',result; END IF;
 result:=public.sync_wdt_returns(payload);
 IF (result->>'created')::int<>0 THEN RAISE EXCEPTION 'Retry bypassed manual review'; END IF;
 UPDATE public.wangdiantong_returns SET manual_sync=true,sync_status='pending' WHERE source_key=k;
 result:=public.sync_wdt_returns(payload);
 IF (result->>'created')::int<>1 OR NOT EXISTS(SELECT 1 FROM public.after_sales_orders WHERE order_no=test_no||'unshipped' AND after_sales_type='召回' AND recorder='旺店通手动同步') THEN RAISE EXCEPTION 'Explicit manual recall failed: %',result; END IF;
 -- A declined decision survives a reimport and a later retry.
 k:=encode(sha256(convert_to(test_no||'declined','UTF8')),'hex');
 INSERT INTO public.wangdiantong_returns(source_key,return_no,shop,return_type,process_status,platform_status,order_no,refund_amount,note,sync_status)
 VALUES(k,test_no||'declined','测试店','退货','待收货','退款成功',test_no||'declined',99,'【在途退】','review');
 UPDATE public.wangdiantong_returns SET sync_status='declined',sync_message='',notice_pending=false WHERE source_key=k;
 UPDATE public.wangdiantong_returns SET tracking_no='TEST-DECLINED-TRACK',note='【在途退】已更新' WHERE source_key=k;
 IF NOT EXISTS(SELECT 1 FROM public.wangdiantong_returns WHERE source_key=k AND sync_status='declined' AND NOT notice_pending) THEN RAISE EXCEPTION 'Reimport reopened a declined decision'; END IF;
 result:=public.sync_wdt_returns(jsonb_build_array(jsonb_build_object('source_key',k,'shop','测试店','order_no',test_no||'declined','platform','天猫','new_id',gen_random_uuid()::text)));
 IF (result->>'created')::int<>0 OR (result->>'linked')::int<>0 THEN RAISE EXCEPTION 'Retry synced a declined decision'; END IF;
 RAISE NOTICE 'PASS: automatic eligible types, manual refund recovery, recall classification, unshipped review, deduplication and tracking';
END $$;
RESET ROLE;
ROLLBACK;
