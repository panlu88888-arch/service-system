import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { manualReviewStatuses } from '@/lib/wangdiantong-return-review';
const headers={'Cache-Control':'private, no-store'};
export async function GET() {
  const db=getSupabaseClient();
  if(!db) return NextResponse.json({success:false,error:'数据库未配置'},{status:503,headers});
  const [unread,pending,review]=await Promise.all([
    db.from('wangdiantong_returns').select('source_key',{count:'exact',head:true}).eq('notice_pending',true),
    db.from('wangdiantong_returns').select('source_key',{count:'exact',head:true}).eq('sync_status','pending'),
    db.from('wangdiantong_returns').select('source_key',{count:'exact',head:true}).in('sync_status',manualReviewStatuses)
  ]);
  if(unread.error||pending.error||review.error) return NextResponse.json({success:false,error:'查询提醒失败'},{status:503,headers});
  return NextResponse.json({success:true,data:{unread:unread.count||0,pending:pending.count||0,review:review.count||0}},{headers});
}
export async function POST(request:NextRequest) {
  const user=await readAppSession(request.cookies.get(sessionCookie)?.value);
  if(!user) return NextResponse.json({success:false,error:'请先登录'},{status:401});
  const db=getSupabaseClient();if(!db) return NextResponse.json({success:false,error:'数据库未配置'},{status:503});
  const body=await request.json().catch(()=>null);
  if(body?.acknowledge!==true) return NextResponse.json({success:false,error:'请求无效'},{status:400});
  const {error}=await db.from('wangdiantong_returns').update({notice_pending:false}).eq('notice_pending',true);
  if(error) return NextResponse.json({success:false,error:'标记已读失败'},{status:500});
  return NextResponse.json({success:true},{headers});
}
