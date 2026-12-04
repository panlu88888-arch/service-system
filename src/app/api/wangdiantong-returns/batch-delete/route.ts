import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { readAppSession, sessionCookie } from '@/lib/app-session';

export async function POST(request: NextRequest) {
  const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
  if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });
  const body = await request.json().catch(() => null);
  const keys = body?.keys;
  if (!Array.isArray(keys) || keys.length < 1 || keys.length > 500 || keys.some(key => typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key))) {
    return NextResponse.json({ success: false, error: '请选择有效的退换记录，每次最多删除 500 条' }, { status: 400 });
  }
  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503 });
  const { data, error } = await db.rpc('delete_wangdiantong_returns', { p_keys: [...new Set(keys)] });
  if (error) {
    console.error('退换管理批量删除失败', error.code);
    return NextResponse.json({ success: false, error: '批量删除失败，请重试' }, { status: 500 });
  }
  return NextResponse.json({ success: true, deleted: Number(data) });
}
