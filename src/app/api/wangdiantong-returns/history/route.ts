import { NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function GET() {
  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503 });
  const { data, error } = await db.from('wangdiantong_return_imports').select('*').order('id', { ascending: false }).limit(100);
  if (error) return NextResponse.json({ success: false, error: '获取导入记录失败' }, { status: 500 });
  return NextResponse.json({ success: true, data });
}
