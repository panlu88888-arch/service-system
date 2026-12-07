import { getSupabaseClient } from '@/storage/database/supabase-client';
import { columns } from '@/lib/wangdiantong-returns-import';
import { manualReviewFilter, manualReviewStatuses } from '@/lib/wangdiantong-return-review';

export function orderQuery(params: URLSearchParams) {
  const db = getSupabaseClient();
  if (!db) throw new Error('数据库未配置');
  let query = db.from('wangdiantong_returns').select(['source_key', 'notice_pending', 'sync_status', 'sync_message', 'after_sales_id', 'manual_sync', 'updated_at', ...columns.map(([,key]) => key)].join(','), { count: 'exact' });
  const search = params.get('search')?.trim().slice(0, 200);
  const shop = params.get('shop')?.trim().slice(0, 200);
  const type = params.get('type')?.trim().slice(0, 200);
  const dateField = 'created_time';
  const status = params.get('status')?.trim().slice(0, 200);
  const platformStatus = params.get('platformStatus')?.trim().slice(0, 200);
  const stage = params.get('stage')?.trim().slice(0, 200);
  const start = params.get('start');
  const end = params.get('end');
  const pattern = (value: string) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;
  if (params.get('notice') === '1') query = query.eq('notice_pending', true);
  const syncFilter = params.get('syncFilter');
  if (syncFilter === manualReviewFilter) query = query.in('sync_status', manualReviewStatuses);
  else if (syncFilter === 'review') query = query.in('sync_status', [...manualReviewStatuses, 'pending']);
  if (search) query = query.ilike('search_text', pattern(search));
  if (shop) query = query.ilike('shop', pattern(shop));
  if (type) query = query.eq('return_type', type);
  if (status) query = query.eq('process_status', status);
  if (platformStatus) query = query.eq('platform_status', platformStatus);
  if (stage) query = query.eq('refund_stage', stage);
  if (start && /^\d{4}-\d{2}-\d{2}$/.test(start)) query = query.gte(dateField, start);
  if (end && /^\d{4}-\d{2}-\d{2}$/.test(end)) query = query.neq(dateField, '').lte(dateField, `${end} 23:59:59`);
  return query.order(dateField, { ascending: false }).order('source_key', { ascending: true });
}
