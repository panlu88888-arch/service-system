import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { canSyncReturns, syncReturnApplications } from '@/lib/wangdiantong-return-sync';
import { maxFileSize, parseReturns } from '@/lib/wangdiantong-returns-import';

export async function POST(request: NextRequest) {
  const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
  if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });
  let parsed;
  let filename: string;
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || !file.size) throw new Error('请选择退换文件');
    if (file.size > maxFileSize) throw new Error('文件不能超过 20 MB');
    filename = file.name;
    parsed = parseReturns(Buffer.from(await file.arrayBuffer()), filename);
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : '导入文件无效' }, { status: 400 });
  }
  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503 });
  const { data, error } = await db.rpc('import_wangdiantong_returns', {
    p_rows: parsed.orders, p_filename: filename, p_user: user.displayName || user.username,
    p_summary: parsed.summaryRows, p_duplicates: parsed.duplicateRows,
  });
  if (error) {
    console.error('退换管理导入失败', error.code);
    return NextResponse.json({ success: false, error: '数据库导入失败，本次数据未提交' }, { status: 500 });
  }
  let sync = null, syncError = '';
  if(canSyncReturns(user)) { try { sync=await syncReturnApplications(); } catch(error) { syncError=error instanceof Error?error.message:'自动售后同步失败，可重试'; } }
  else syncError='退换记录已导入，需有售后新增权限的账号执行同步';
  return NextResponse.json({ success: true, data: { ...data, sync, syncError } });
}
