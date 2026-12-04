import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { readAppSession, sessionCookie } from '@/lib/app-session';

export async function POST(request: NextRequest) {
  try {
    const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
    if (!user) return NextResponse.json({ error: '请先登录' }, { status: 401 });
    if (user.role.name !== 'admin' && !user.role.permissions.includes('all')) return NextResponse.json({ error: '需要管理员权限' }, { status: 403 });
    const { ids, product_type } = await request.json();
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 || !ids.every(id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(id)) || !['', '主品', '副品'].includes(product_type)) {
      return NextResponse.json({ error: '请选择1至100个编码及有效类型' }, { status: 400 });
    }
    const db = getSupabaseClient();
    if (!db) return NextResponse.json({ error: '数据库未配置' }, { status: 503 });
    const { data, error } = await db.from('erp_codes').update({ product_type, updated_at: new Date().toISOString() }).in('id', [...new Set(ids)]).select('id');
    if (error) throw error;
    return NextResponse.json({ success: true, updated: data?.length || 0 });
  } catch {
    return NextResponse.json({ error: '批量设置类型失败，请重试' }, { status: 500 });
  }
}
