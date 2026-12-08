import { NextRequest, NextResponse } from 'next/server';
import { orderQuery } from '@/lib/wangdiantong-returns-query';
import { annotateTrackingRows, readTrackingGroups, trackingRows } from '@/lib/wangdiantong-tracking-review';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Math.min(1000000, Math.floor(Number(params.get('page')) || 1)));
  const size = Math.max(10, Math.min(100, Math.floor(Number(params.get('size')) || 50)));
  const db = getSupabaseClient();
  try {
    if (params.get('anomaly') === '1') {
      const groups = await readTrackingGroups(db);
      const rows = trackingRows(groups);
      return NextResponse.json({ success: true, data: annotateTrackingRows(rows.slice((page - 1) * size, page * size), groups), total: rows.length });
    }
    const { data, error, count } = await orderQuery(params).range((page - 1) * size, page * size - 1);
    if (error) throw error;
    const rows = (data ?? []) as unknown as (Record<string, unknown> & { source_key: string })[];
    if (!rows.length) return NextResponse.json({ success: true, data: [], total: count ?? 0 });
    const groups = await readTrackingGroups(db);
    return NextResponse.json({ success: true, data: annotateTrackingRows(rows, groups), total: count ?? 0 });
  } catch {
    return NextResponse.json({ success: false, error: '查询退换管理失败，请稍后重试' }, { status: 500 });
  }
}
