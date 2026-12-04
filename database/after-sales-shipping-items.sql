BEGIN;
ALTER TABLE public.after_sales_orders ADD COLUMN IF NOT EXISTS shipping_source_shop text;
ALTER TABLE public.after_sales_orders ADD COLUMN IF NOT EXISTS shipping_source_order_no text;
ALTER TABLE public.after_sales_orders ADD COLUMN IF NOT EXISTS shipping_items jsonb NOT NULL DEFAULT '[]'::jsonb;
CREATE UNIQUE INDEX IF NOT EXISTS after_sales_shipping_source_idx ON public.after_sales_orders (shipping_source_shop, shipping_source_order_no) WHERE shipping_source_order_no IS NOT NULL;
CREATE INDEX IF NOT EXISTS wdt_order_no_lookup_idx ON public.wangdiantong_orders (order_no, shop);
CREATE INDEX IF NOT EXISTS wdt_tracking_no_lookup_idx ON public.wangdiantong_orders (tracking_no) WHERE tracking_no <> '';
NOTIFY pgrst, 'reload schema';
COMMIT;


