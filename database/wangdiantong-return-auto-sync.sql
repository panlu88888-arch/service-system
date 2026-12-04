BEGIN;
ALTER TABLE public.wangdiantong_returns ADD COLUMN IF NOT EXISTS notice_pending boolean NOT NULL DEFAULT false;
ALTER TABLE public.wangdiantong_returns ADD COLUMN IF NOT EXISTS sync_status text NOT NULL DEFAULT 'not_applicable';
ALTER TABLE public.wangdiantong_returns ADD COLUMN IF NOT EXISTS sync_message text NOT NULL DEFAULT '';
ALTER TABLE public.wangdiantong_returns ADD COLUMN IF NOT EXISTS after_sales_id text;
ALTER TABLE public.wangdiantong_returns ADD COLUMN IF NOT EXISTS synced_tracking_no text NOT NULL DEFAULT '';
ALTER TABLE public.wangdiantong_returns ADD COLUMN IF NOT EXISTS manual_sync boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS wdt_returns_notice_idx ON public.wangdiantong_returns(source_key) WHERE notice_pending;
CREATE INDEX IF NOT EXISTS wdt_returns_sync_idx ON public.wangdiantong_returns(sync_status,created_time,source_key) WHERE sync_status IN ('pending','review','needs_details');
CREATE INDEX IF NOT EXISTS wdt_after_sales_order_lookup_idx ON public.after_sales_orders(order_no);

CREATE OR REPLACE FUNCTION public.wdt_return_active(p_type text,p_status text,p_platform text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$
 SELECT p_type IN ('退货','换货','维修') AND p_status NOT IN ('已完成','已取消') AND p_platform NOT IN ('退款关闭','退货关闭','换货关闭','维修关闭','已取消');
$$;
CREATE OR REPLACE FUNCTION public.flag_wdt_return_sync() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN
 IF TG_OP='INSERT' THEN
   IF public.wdt_return_active(NEW.return_type,NEW.process_status,NEW.platform_status) THEN
     NEW.notice_pending:=true; NEW.sync_status:='pending';
   END IF;
 ELSE
   IF OLD.sync_status='declined' THEN
     NEW.sync_status:='declined'; NEW.sync_message:=''; NEW.notice_pending:=false;
   ELSIF NEW.manual_sync THEN
     IF NOT OLD.manual_sync OR (NEW.tracking_no,NEW.shop,NEW.order_no,NEW.return_type,NEW.process_status,NEW.platform_status,NEW.refund_reason,NEW.note) IS DISTINCT FROM (OLD.tracking_no,OLD.shop,OLD.order_no,OLD.return_type,OLD.process_status,OLD.platform_status,OLD.refund_reason,OLD.note) THEN
       NEW.sync_status:='pending'; NEW.sync_message:='';
     END IF;
   ELSIF public.wdt_return_active(NEW.return_type,NEW.process_status,NEW.platform_status) AND OLD.sync_status='not_applicable' THEN
     NEW.notice_pending:=true; NEW.sync_status:='pending'; NEW.sync_message:='';
   ELSIF NEW.return_type IN ('退货','换货','维修') AND NEW.process_status<>'已取消' AND NEW.platform_status NOT IN ('退款关闭','退货关闭','换货关闭','维修关闭','已取消') AND OLD.sync_status<>'not_applicable' AND
     (NEW.tracking_no,NEW.shop,NEW.order_no,NEW.return_type,NEW.process_status,NEW.platform_status,NEW.refund_reason,NEW.note) IS DISTINCT FROM (OLD.tracking_no,OLD.shop,OLD.order_no,OLD.return_type,OLD.process_status,OLD.platform_status,OLD.refund_reason,OLD.note) THEN
     NEW.sync_status:='pending'; NEW.sync_message:='';
   ELSIF NEW.return_type NOT IN ('退货','换货','维修') OR NEW.process_status='已取消' OR NEW.platform_status IN ('退款关闭','退货关闭','换货关闭','维修关闭','已取消') THEN
     NEW.notice_pending:=false; NEW.sync_status:='not_applicable'; NEW.sync_message:='已取消或不属于自动同步类型，原售后记录保留';
   END IF;
 END IF;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS wdt_returns_sync_trigger ON public.wangdiantong_returns;
CREATE TRIGGER wdt_returns_sync_trigger BEFORE INSERT OR UPDATE OF return_type,process_status,platform_status,tracking_no,shop,order_no,refund_reason,note,manual_sync ON public.wangdiantong_returns FOR EACH ROW EXECUTE FUNCTION public.flag_wdt_return_sync();

-- Reconcile one import batch atomically. Never overwrite manually entered conflicting data.
CREATE OR REPLACE FUNCTION public.sync_wdt_returns(p_rows jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE entry jsonb; r public.wangdiantong_returns%ROWTYPE; a public.after_sales_orders%ROWTYPE; target_id text; matches integer; created_n integer:=0; linked_n integer:=0; review_n integer:=0; details_n integer:=0; problem text; p text; items jsonb; tracking text; was_created boolean; effective_type text;
BEGIN
 IF jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows)>100 THEN RAISE EXCEPTION 'Invalid sync batch'; END IF;
 LOCK TABLE public.wangdiantong_returns IN SHARE ROW EXCLUSIVE MODE;
 LOCK TABLE public.after_sales_orders IN SHARE ROW EXCLUSIVE MODE;
 FOR entry IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
   SELECT * INTO r FROM public.wangdiantong_returns WHERE source_key=entry->>'source_key' FOR UPDATE;
   IF NOT FOUND OR r.sync_status NOT IN ('pending','review','needs_details') OR (NOT r.manual_sync AND (r.return_type NOT IN ('退货','换货','维修') OR r.process_status='已取消' OR r.platform_status IN ('退款关闭','退货关闭','换货关闭','维修关闭','已取消'))) THEN CONTINUE; END IF;
   effective_type:=CASE
     WHEN r.return_type='退货' AND strpos(r.note,'在途退')>0 THEN '召回'
     WHEN r.return_type IN ('退货','换货','维修') THEN r.return_type
     ELSE '退货'
   END;
   IF r.shop<>entry->>'shop' OR r.order_no<>entry->>'order_no' THEN CONTINUE; END IF;
   IF effective_type='召回' AND NOT r.manual_sync AND NOT EXISTS (
     SELECT 1 FROM public.wangdiantong_orders o
     WHERE o.shop=r.shop AND o.order_no=r.order_no AND btrim(o.shipped_at)<>''
   ) THEN
     UPDATE public.wangdiantong_returns SET sync_status='review',
       sync_message='疑似未发出仅退款，需要手动确认' WHERE source_key=r.source_key;
     review_n:=review_n+1;
     CONTINUE;
   END IF;
   target_id:=NULL; problem:=''; was_created:=false; p:=coalesce(entry->>'platform',''); items:=coalesce(entry->'shipping_items','[]'::jsonb); tracking:=left(r.tracking_no,100);
   IF r.order_no='' OR length(r.order_no)>100 OR length(r.tracking_no)>100 THEN problem:='原始订单号或退回物流单号缺失/过长，请核对';
   ELSIF r.after_sales_id IS NOT NULL THEN
     SELECT * INTO a FROM public.after_sales_orders WHERE id=r.after_sales_id;
     IF NOT FOUND THEN problem:='已关联的售后单不存在，请人工核对';
     ELSIF a.order_no IS DISTINCT FROM r.order_no OR (a.shipping_source_shop IS NOT NULL AND a.shipping_source_shop<>r.shop) THEN problem:='关联售后单的来源不一致，请人工核对';
     ELSIF a.after_sales_type IS DISTINCT FROM effective_type THEN
       -- A later in-transit remark can correct a previously auto-created return.
       IF effective_type='召回' AND a.after_sales_type='退货' AND a.recorder IN ('旺店通自动导入','旺店通手动同步') AND a.shipping_source_shop=r.shop AND a.shipping_source_order_no=r.order_no THEN
         target_id:=a.id;
       ELSE problem:='关联售后单的类型不一致，请人工核对'; END IF;
     ELSE target_id:=a.id; END IF;
   ELSE
     SELECT * INTO a FROM public.after_sales_orders WHERE shipping_source_shop=r.shop AND shipping_source_order_no=r.order_no;
     IF FOUND THEN
       IF a.after_sales_type IS DISTINCT FROM effective_type THEN problem:='原订单已有不同类型售后单，请人工核对'; ELSE target_id:=a.id; END IF;
     ELSE
       SELECT count(*) INTO matches FROM public.after_sales_orders WHERE order_no=r.order_no;
       IF matches>0 THEN
         IF p<>'' THEN
           SELECT count(*) INTO matches FROM public.after_sales_orders WHERE order_no=r.order_no AND platform=p AND after_sales_type=effective_type AND shipping_source_shop IS NULL;
           IF matches=1 THEN SELECT * INTO a FROM public.after_sales_orders WHERE order_no=r.order_no AND platform=p AND after_sales_type=effective_type AND shipping_source_shop IS NULL; target_id:=a.id;
           ELSE problem:='存在同号售后单，无法安全判定关联关系，请人工核对'; END IF;
         ELSE problem:='存在同号售后单，但购买平台未匹配，请人工核对'; END IF;
       END IF;
     END IF;
   END IF;
   IF problem<>'' THEN
     UPDATE public.wangdiantong_returns SET sync_status='review',sync_message=problem WHERE source_key=r.source_key; review_n:=review_n+1; CONTINUE;
   END IF;
   IF target_id IS NULL THEN
     INSERT INTO public.after_sales_orders(id,date,platform,order_no,address,price,after_sales_type,after_sales_reason,return_logistics_no,special_note,model,defective,customer_service_note,recorder,shipping_source_shop,shipping_source_order_no,shipping_items,created_at,updated_at)
     VALUES (entry->>'new_id',left(r.created_time,10),nullif(left(p,50),''),r.order_no,nullif(left(entry->>'address',255),''),nullif(left(entry->>'price',50),''),effective_type,nullif(left(r.refund_reason,500),''),nullif(tracking,''),left(r.note,500),nullif(left(entry->>'model',100),''),nullif(entry->>'defective',''),nullif(left(entry->>'customer_service_note',1000),''),CASE WHEN r.manual_sync THEN '旺店通手动同步' ELSE '旺店通自动导入' END,r.shop,r.order_no,items,now(),now()) RETURNING id INTO target_id;
     created_n:=created_n+1; was_created:=true;
   ELSE
     IF tracking<>'' AND coalesce(a.return_logistics_no,'')<>'' AND a.return_logistics_no<>tracking AND (r.synced_tracking_no='' OR a.return_logistics_no<>r.synced_tracking_no) THEN
       UPDATE public.wangdiantong_returns SET after_sales_id=target_id,sync_status='review',sync_message='售后单已有不同退回物流单号，请人工确认' WHERE source_key=r.source_key; review_n:=review_n+1; CONTINUE;
     END IF;
     UPDATE public.after_sales_orders SET after_sales_type=CASE WHEN effective_type='召回' AND after_sales_type='退货' AND recorder IN ('旺店通自动导入','旺店通手动同步') AND shipping_source_shop=r.shop AND shipping_source_order_no=r.order_no THEN effective_type ELSE after_sales_type END,
       return_logistics_no=CASE WHEN tracking<>'' THEN tracking ELSE return_logistics_no END,
       shipping_items=CASE WHEN recorder IN ('旺店通自动导入','旺店通手动同步') AND jsonb_array_length(shipping_items)=0 THEN items ELSE shipping_items END,
       platform=CASE WHEN recorder IN ('旺店通自动导入','旺店通手动同步') AND coalesce(platform,'')='' THEN nullif(left(p,50),'') ELSE platform END,
       address=CASE WHEN recorder IN ('旺店通自动导入','旺店通手动同步') AND coalesce(address,'')='' THEN nullif(left(entry->>'address',255),'') ELSE address END,
       price=CASE WHEN recorder IN ('旺店通自动导入','旺店通手动同步') AND coalesce(price,'')='' THEN nullif(left(entry->>'price',50),'') ELSE price END,
       model=CASE WHEN recorder IN ('旺店通自动导入','旺店通手动同步') AND coalesce(model,'')='' THEN nullif(left(entry->>'model',100),'') ELSE model END,
       defective=CASE WHEN recorder IN ('旺店通自动导入','旺店通手动同步') AND coalesce(defective,'')='' THEN nullif(entry->>'defective','') ELSE defective END,
       after_sales_reason=CASE WHEN recorder IN ('旺店通自动导入','旺店通手动同步') AND coalesce(after_sales_reason,'')='' THEN nullif(left(r.refund_reason,500),'') ELSE after_sales_reason END,
       updated_at=now() WHERE id=target_id;
     linked_n:=linked_n+1;
   END IF;
   IF was_created OR a.recorder IN ('旺店通自动导入','旺店通手动同步') THEN
     SELECT * INTO a FROM public.after_sales_orders WHERE id=target_id;
     problem:=CASE WHEN coalesce(a.model,'')='' THEN '型号待确认（请核对发货订单及 ERP 绑定）' WHEN coalesce(a.platform,'')='' THEN '购买平台待确认' WHEN coalesce(a.defective,'')='' OR coalesce((entry->>'missing_accessories')::boolean,false) THEN '副品待确认' ELSE '' END;
   END IF;
   UPDATE public.wangdiantong_returns SET after_sales_id=target_id,synced_tracking_no=CASE WHEN tracking<>'' THEN tracking ELSE synced_tracking_no END,
      sync_status=CASE WHEN problem='' THEN 'linked' ELSE 'needs_details' END,sync_message=problem WHERE source_key=r.source_key;
   IF problem<>'' THEN details_n:=details_n+1; END IF;
 END LOOP;
 RETURN jsonb_build_object('created',created_n,'linked',linked_n,'review',review_n,'details',details_n);
END;
$$;
REVOKE ALL ON FUNCTION public.sync_wdt_returns(jsonb) FROM PUBLIC;
DO $$ DECLARE role_name text; BEGIN
 FOREACH role_name IN ARRAY ARRAY['service_role','vision_support_stage_api'] LOOP
   IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
     EXECUTE format('GRANT EXECUTE ON FUNCTION public.sync_wdt_returns(jsonb) TO %I',role_name);
   END IF;
 END LOOP;
END $$;
-- Flag previously imported in-transit returns without an actual shipment record.
UPDATE public.wangdiantong_returns r
SET sync_status='review', sync_message='疑似未发出仅退款，需要手动确认'
WHERE r.return_type='退货' AND strpos(r.note,'在途退')>0 AND NOT r.manual_sync
  AND r.sync_status IN ('pending','linked','review','needs_details')
  AND r.process_status<>'已取消' AND r.platform_status NOT IN ('退款关闭','退货关闭','换货关闭','维修关闭','已取消')
  AND NOT EXISTS (SELECT 1 FROM public.wangdiantong_orders o WHERE o.shop=r.shop AND o.order_no=r.order_no AND btrim(o.shipped_at)<>'');

-- Correct the type of previously generated, unambiguously linked shipped recalls.
UPDATE public.after_sales_orders a SET after_sales_type='召回',updated_at=now()
FROM public.wangdiantong_returns r
WHERE a.id=r.after_sales_id AND a.after_sales_type='退货'
  AND a.recorder IN ('旺店通自动导入','旺店通手动同步')
  AND a.shipping_source_shop=r.shop AND a.shipping_source_order_no=r.order_no
  AND r.return_type='退货' AND strpos(r.note,'在途退')>0
  AND r.sync_status IN ('linked','needs_details')
  AND (r.manual_sync OR EXISTS (SELECT 1 FROM public.wangdiantong_orders o WHERE o.shop=r.shop AND o.order_no=r.order_no AND btrim(o.shipped_at)<>''))
  AND NOT EXISTS (SELECT 1 FROM public.wangdiantong_returns other WHERE other.after_sales_id=a.id AND other.source_key<>r.source_key AND (other.return_type<>'退货' OR strpos(other.note,'在途退')=0));

-- Requeue existing shipped in-transit returns whose type still needs reconciliation.
UPDATE public.wangdiantong_returns r
SET sync_status='pending', sync_message=''
WHERE r.return_type='退货' AND strpos(r.note,'在途退')>0
  AND r.sync_status IN ('linked','review','needs_details')
  AND r.process_status<>'已取消' AND r.platform_status NOT IN ('退款关闭','退货关闭','换货关闭','维修关闭','已取消')
  AND (r.manual_sync OR EXISTS (SELECT 1 FROM public.wangdiantong_orders o WHERE o.shop=r.shop AND o.order_no=r.order_no AND btrim(o.shipped_at)<>''))
  AND NOT EXISTS (SELECT 1 FROM public.after_sales_orders a WHERE a.id=r.after_sales_id AND a.after_sales_type='召回');
NOTIFY pgrst,'reload schema';
COMMIT;
