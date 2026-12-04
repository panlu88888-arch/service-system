import { NextRequest, NextResponse } from 'next/server';
import { orderQuery } from '@/lib/wangdiantong-returns-query';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Math.min(1000000, Math.floor(Number(params.get('page')) || 1)));
  const size = Math.max(10, Math.min(100, Math.floor(Number(params.get('size')) || 50)));
  try {
    const { data, error, count } = await orderQuery(params).range((page - 1) * size, page * size - 1);
    if (error) throw error;
    const rows = (data || []) as unknown as (Record<string, unknown> & { source_key: string })[];
    if (!rows.length) return NextResponse.json({ success: true, data: [], total: count || 0 });

    const db = getSupabaseClient();
    const { data: conflicts, error: conflictError } = await db.rpc('wdt_return_tracking_anomalies', {
      p_source_keys: rows.map(row => row.source_key),
    });
    if (conflictError) throw conflictError;
    const flagged = new Set((conflicts as { source_key: string }[] | null)?.map(row => row.source_key));
    return NextResponse.json({ success: true, data: rows.map(row => ({ ...row, tracking_anomaly: flagged.has(row.source_key) })), total: count || 0 });
  } catch {
    return NextResponse.json({ success: false, error: '查询退换管理失败，请稍后重试' }, { status: 500 });
  }
}
