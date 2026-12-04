import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { canSyncReturns, syncReturnApplications } from '@/lib/wangdiantong-return-sync';
import { getSupabaseClient } from '@/storage/database/supabase-client';
export async function POST(request: NextRequest) {
  const user=await readAppSession(request.cookies.get(sessionCookie)?.value);
  if(!user) return NextResponse.json({success:false,error:'请先登录'},{status:401});
  if(!canSyncReturns(user)) return NextResponse.json({success:false,error:'当前账号没有新增售后权限，请联系管理员'},{status:403});
  try {
    const body = await request.json().catch(() => null);
    if (body?.sourceKey !== undefined) {
      if (typeof body.sourceKey !== 'string' || !/^[a-f0-9]{64}$/.test(body.sourceKey)) return NextResponse.json({success:false,error:'退换单无效'},{status:400});
      const db = getSupabaseClient();
      if (!db) throw new Error('数据库未配置');
      const {data,error}=await db.from('wangdiantong_returns').update({manual_sync:true,sync_status:'pending',sync_message:''}).eq('source_key',body.sourceKey).select('source_key');
      if (error || !data?.length) throw new Error('未找到该退换申请或无法同步');
      return NextResponse.json({success:true,data:await syncReturnApplications(true,body.sourceKey)});
    }
    return NextResponse.json({success:true,data:await syncReturnApplications(true)});
  }
  catch(error) { return NextResponse.json({success:false,error:error instanceof Error?error.message:'同步失败'},{status:503}); }
}
