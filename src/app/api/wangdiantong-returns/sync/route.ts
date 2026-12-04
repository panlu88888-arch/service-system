import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { canSyncReturns, syncReturnApplications } from '@/lib/wangdiantong-return-sync';
export async function POST(request: NextRequest) {
  const user=await readAppSession(request.cookies.get(sessionCookie)?.value);
  if(!user) return NextResponse.json({success:false,error:'请先登录'},{status:401});
  if(!canSyncReturns(user)) return NextResponse.json({success:false,error:'当前账号没有新增售后权限，请联系管理员'},{status:403});
  try { return NextResponse.json({success:true,data:await syncReturnApplications(true)}); }
  catch(error) { return NextResponse.json({success:false,error:error instanceof Error?error.message:'同步失败'},{status:503}); }
}
