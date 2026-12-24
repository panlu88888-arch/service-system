import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { isSalesSource } from '@/lib/wangdiantong-sales-source';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function PATCH(request: NextRequest) {
  const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
  if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const sourceKey = body?.sourceKey;
  const salesSource = body?.salesSource;
  if (typeof sourceKey !== 'string' || !/^[a-f0-9]{64}$/.test(sourceKey) || !isSalesSource(salesSource)) {
    return NextResponse.json({ success: false, error: '请选择有效的订单和订单来源' }, { status: 400 });
  }

  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503 });
  const { error, data } = await db.rpc('set_wangdiantong_sales_source', {
    p_source_key: sourceKey,
    p_sales_source: salesSource,
  });
  if (error) {
    console.error('旺店通订单来源保存失败', error.code);
    return NextResponse.json({ success: false, error: '保存订单来源失败，请重试' }, { status: 500 });
  }
  if (data === 0) {
    return NextResponse.json({ success: false, error: '订单已不存在，请刷新列表' }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
