import { getSupabaseClient } from '@/storage/database/supabase-client';
import { columns } from '@/lib/wangdiantong-import';

export function orderQuery(params: URLSearchParams) {
  const db = getSupabaseClient();
  if (!db) throw new Error('数据库未配置');
  let query = db.from('wangdiantong_orders').select(['source_key', 'sales_source', ...columns.map(([,key]) => key)].join(','), { count: 'exact' });
  const search = params.get('search')?.trim().slice(0, 200);
  const shop = params.get('shop')?.trim().slice(0, 200);
  const type = params.get('type')?.trim().slice(0, 200);
  const dateField = params.get('dateField') === 'shipped_at' ? 'shipped_at' : 'ordered_at';
  const start = params.get('start');
  const end = params.get('end');
  const pattern = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;
  if (search) query = query.ilike('search_text', pattern(search));
  if (shop) query = query.ilike('shop', pattern(shop));
  if (type) query = query.eq('order_type', type);
  if (start && /^\d{4}-\d{2}-\d{2}$/.test(start)) query = query.gte(dateField, start);
  if (end && /^\d{4}-\d{2}-\d{2}$/.test(end)) query = query.neq(dateField, '').lte(dateField, `${end} 23:59:59`);
  return query.order(dateField, { ascending: false }).order('source_key', { ascending: true });
}
