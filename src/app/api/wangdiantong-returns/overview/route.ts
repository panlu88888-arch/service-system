import { NextResponse } from 'next/server';
import { readTrackingGroups, trackingRows } from '@/lib/wangdiantong-tracking-review';
import { getSupabaseClient } from '@/storage/database/supabase-client';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503, headers });
  try {
    const [{ data, error }, groups] = await Promise.all([db.rpc('wdt_return_overview'), readTrackingGroups(db)]);
    if (error) throw error;
    return NextResponse.json({ success: true, data: { ...data, anomalies: trackingRows(groups).length } }, { headers });
  } catch {

    return NextResponse.json({ success: false, error: '查询退换数据概览失败' }, { status: 503, headers });
  }
}
