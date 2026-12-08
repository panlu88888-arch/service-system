import type { SupabaseClient } from '@supabase/supabase-js';
import type { ShippingLine } from './wangdiantong-shipping';

export async function readShippingReport(db: SupabaseClient, range: { start: string; end: string }): Promise<ShippingLine[]> {
  const { data, error } = await db.rpc('summarize_wangdiantong_shipping', {
    p_start: range.start,
    p_end: range.end,
  });
  if (error) throw error;
  return (data ?? []) as ShippingLine[];
}
