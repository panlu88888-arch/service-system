import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { readAppSession, sessionCookie } from '@/lib/app-session';

export async function POST(request: NextRequest) {
  const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
  if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });
  const body = await request.json().catch(() => null);
  const keys = body?.keys;
  if (!Array.isArray(keys) || keys.length < 1 || keys.length > 500 || keys.some(key => typeof key !== 'string' || !/^[a-f0-9]{64}$/.test(key))) {
    return NextResponse.json({ success: false, error: '请选择有效的订单明细，每次最多删除 500 条' }, { status: 400 });
  }
  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503 });
  const uniqueKeys = [...new Set(keys)];
  const { data, error } = await db.rpc('delete_wangdiantong_orders', { p_keys: uniqueKeys });
  if (error) {
    console.error('旺店通批量删除失败', error.code);
    return NextResponse.json({ success: false, error: '批量删除失败，请重试' }, { status: 500 });
  }
  if (typeof data !== 'number' || !Number.isInteger(data) || data < 0 || data > uniqueKeys.length) {
    console.error('旺店通批量删除返回了无效的数量');
    return NextResponse.json({ success: false, error: '无法确认删除结果，请刷新列表核对' }, { status: 500 });
  }
  if (data === 0) {
    return NextResponse.json({ success: false, error: '本次没有删除任何明细，请刷新列表后重新勾选' }, { status: 409 });
  }
  return NextResponse.json({ success: true, deleted: data });
}
