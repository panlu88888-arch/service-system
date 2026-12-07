import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { canSyncReturns, syncReturnApplications } from '@/lib/wangdiantong-return-sync';
import { unshippedReviewMessage } from '@/lib/wangdiantong-return-review';
import { getSupabaseClient } from '@/storage/database/supabase-client';
export async function POST(request: NextRequest) {
  const user=await readAppSession(request.cookies.get(sessionCookie)?.value);
  if(!user) return NextResponse.json({success:false,error:'请先登录'},{status:401});
  if(!canSyncReturns(user)) return NextResponse.json({success:false,error:'当前账号没有新增售后权限，请联系管理员'},{status:403});
  try {
    const body = await request.json().catch(() => null);
    const decision = body?.decision;
    if (decision !== undefined && ((decision !== 'sync' && decision !== 'decline') || body.sourceKey === undefined)) {
      return NextResponse.json({ success: false, error: '确认操作无效' }, { status: 400 });
    }
    if (body?.sourceKey !== undefined) {
      if (typeof body.sourceKey !== 'string' || !/^[a-f0-9]{64}$/.test(body.sourceKey)) return NextResponse.json({success:false,error:'退换单无效'},{status:400});
      const db = getSupabaseClient();
      if (!db) throw new Error('数据库未配置');
      const declined = decision === 'decline';
      let update = db.from('wangdiantong_returns').update(declined
        ? { sync_status: 'declined', sync_message: '', notice_pending: false }
        : { manual_sync: true, sync_status: 'pending', sync_message: '' })
        .eq('source_key', body.sourceKey);
      update = decision === undefined
        ? update.not('sync_status', 'in', '(declined,reviewed)').neq('sync_message', unshippedReviewMessage)
        : update.eq('sync_status', 'review').eq('sync_message', unshippedReviewMessage);
      const { data, error } = await update.select('source_key');
      if (error) throw new Error('保存确认结果失败，请重试');
      if (!data?.length) return NextResponse.json({ success: false, error: '该申请的同步状态已变化，请刷新后核对' }, { status: 409 });
      if (declined) return NextResponse.json({ success: true });
      return NextResponse.json({success:true,data:await syncReturnApplications(true,body.sourceKey)});
    }
    return NextResponse.json({success:true,data:await syncReturnApplications(true)});
  }
  catch(error) { return NextResponse.json({success:false,error:error instanceof Error?error.message:'同步失败'},{status:503}); }
}
