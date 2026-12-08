import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { canSyncReturns } from '@/lib/wangdiantong-return-sync';
import { readTrackingGroups, saveTrackingDecision } from '@/lib/wangdiantong-tracking-review';
import { getSupabaseClient } from '@/storage/database/supabase-client';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: NextRequest) {
  try {
    const fingerprint = request.nextUrl.searchParams.get('fingerprint');
    if (!fingerprint || !/^[a-f0-9]{64}$/.test(fingerprint)) return NextResponse.json({ success: false, error: '核对请求无效' }, { status: 400, headers });
    const group = (await readTrackingGroups(getSupabaseClient())).find(item => item.fingerprint === fingerprint);
    if (!group) return NextResponse.json({ success: false, error: '关联订单已经变化，请重新查询' }, { status: 409, headers });
    return NextResponse.json({ success: true, data: { ...group, rows: group.rows.map(({ source_key, return_no, order_no, shop, return_type, tracking_no, created_time }) => ({ source_key, return_no, order_no, shop, return_type, tracking_no, created_time })) } }, { headers });
  } catch {
    return NextResponse.json({ success: false, error: '查询关联订单失败' }, { status: 503, headers });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
    if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401, headers });
    if (!canSyncReturns(user)) return NextResponse.json({ success: false, error: '当前账号没有售后处理权限' }, { status: 403, headers });
    const { fingerprint, decision } = (await request.json().catch(() => null)) ?? {};
    if (typeof fingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(fingerprint) || !['normal', 'abnormal'].includes(decision)) {
      return NextResponse.json({ success: false, error: '核对请求无效' }, { status: 400, headers });
    }
    const db = getSupabaseClient();
    const group = (await readTrackingGroups(db)).find(item => item.fingerprint === fingerprint);
    if (!group) return NextResponse.json({ success: false, error: '关联订单已经变化，请重新核对' }, { status: 409, headers });
    await saveTrackingDecision(db, group, decision, user.displayName || user.username);
    return NextResponse.json({ success: true }, { headers });
  } catch {
    return NextResponse.json({ success: false, error: '保存异常核对结果失败' }, { status: 503, headers });
  }
}
