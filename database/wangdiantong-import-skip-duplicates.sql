BEGIN;
CREATE OR REPLACE FUNCTION public.import_wangdiantong_orders(p_rows jsonb, p_filename text, p_user text, p_summary integer, p_duplicates integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE n_inserted integer; n_updated integer:=0; n_unchanged integer;
BEGIN
  LOCK TABLE public.wangdiantong_orders IN SHARE ROW EXCLUSIVE MODE;
  WITH incoming AS (
    SELECT * FROM jsonb_to_recordset(p_rows) AS r(source_key text, shop text, order_no text, product_name text, customer_note text, sku text, total_price numeric, order_type text, quantity bigint, warehouse text, unit_price numeric, region text, tracking_no text, shipped_at text, ordered_at text)
  ), changed AS (
    INSERT INTO public.wangdiantong_orders (source_key,shop,order_no,product_name,customer_note,sku,total_price,order_type,quantity,warehouse,unit_price,region,tracking_no,shipped_at,ordered_at)
    SELECT source_key,shop,order_no,product_name,customer_note,sku,total_price,order_type,quantity,warehouse,unit_price,region,tracking_no,shipped_at,ordered_at FROM incoming
    ON CONFLICT (source_key) DO NOTHING
    RETURNING 1
  ) SELECT count(*) INTO n_inserted FROM changed;
  n_unchanged := jsonb_array_length(p_rows) - n_inserted - n_updated;
  INSERT INTO public.wangdiantong_imports(filename,uploaded_by,inserted,updated,unchanged,summary_rows,duplicate_rows)
  VALUES (p_filename,p_user,n_inserted,n_updated,n_unchanged,p_summary,p_duplicates);
  RETURN jsonb_build_object('inserted',n_inserted,'updated',n_updated,'unchanged',n_unchanged,'summaryRows',p_summary,'duplicateRows',p_duplicates);
END;
$$;
NOTIFY pgrst,'reload schema';
COMMIT;
