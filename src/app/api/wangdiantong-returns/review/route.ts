import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { manualReviewStatuses, unshippedReviewMessage } from '@/lib/wangdiantong-return-review';
import { canSyncReturns } from '@/lib/wangdiantong-return-sync';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function POST(request: NextRequest) {
  try {
    const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
    if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });
    if (!canSyncReturns(user)) return NextResponse.json({ success: false, error: '当前账号没有售后处理权限' }, { status: 403 });

    const { sourceKey, status, message, updatedAt } = (await request.json().catch(() => null)) ?? {};
    if (typeof sourceKey !== 'string' || !/^[a-f0-9]{64}$/.test(sourceKey) ||
        !manualReviewStatuses.some(value => value === status) || typeof message !== 'string' || message.length > 1000 ||
        typeof updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(updatedAt) || !Number.isFinite(Date.parse(updatedAt))) {
      return NextResponse.json({ success: false, error: '核对请求无效' }, { status: 400 });
    }
    if (status === 'review' && message === unshippedReviewMessage) {
      return NextResponse.json({ success: false, error: '请先选择是否同步售后单' }, { status: 400 });
    }

    const db = getSupabaseClient();
    if (!db) throw new Error('database unavailable');
    // Compare the observed state so an intervening import or other review is not overwritten.
    const { data, error } = await db.from('wangdiantong_returns')
      .update({ sync_status: 'reviewed' })
      .eq('source_key', sourceKey)
      .eq('sync_status', status)
      .eq('sync_message', message)
      .eq('updated_at', updatedAt)
      .select('source_key');
    if (error) throw error;
    if (!data?.length) {
      return NextResponse.json({ success: false, error: '该订单的核对状态已变化，请重新核对' }, { status: 409 });
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, error: '保存核对结果失败，请稍后重试' }, { status: 503 });
  }
}
