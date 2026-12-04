import { NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503, headers });
  const { data, error } = await db.rpc('wdt_return_overview');
  if (error) {
    return NextResponse.json({ success: false, error: '查询退换数据概览失败' }, { status: 503, headers });
  }
  return NextResponse.json({ success: true, data }, { headers });
}
