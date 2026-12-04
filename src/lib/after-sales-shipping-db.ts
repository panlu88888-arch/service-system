import { getSupabaseClient } from '@/storage/database/supabase-client';
import { groupShippingOrders, type ShippingOrderLine } from './after-sales-shipping';

const fields = 'source_key,order_no,shop,sku,product_name,quantity,total_price,unit_price,region,tracking_no,customer_note,ordered_at,shipped_at,order_type';
export const maxShippingItems = 500;

export async function findShippingOrderGroups(orderNo: string, shop?: string) {
  const db = getSupabaseClient();
  if (!db) throw new Error('数据库未配置');
  let query = db.from('wangdiantong_orders').select(fields).eq('order_no', orderNo);
  if (shop) query = query.eq('shop', shop);
  const { data, error } = await query.order('source_key').limit(maxShippingItems + 1);
  if (error) throw new Error('查询旺店通订单失败，请稍后重试');
  if ((data?.length || 0) > maxShippingItems) throw new Error('该单号商品明细过多，请核对订单');
  return groupShippingOrders((data || []) as unknown as ShippingOrderLine[]);
}
