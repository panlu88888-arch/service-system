import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { createAppSession, readUserRole, sessionCookie } from '@/lib/app-session';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password ||
        username.length > 50 || password.length > 255) {
      return NextResponse.json({ success: false, error: '请输入有效的用户名和密码' }, { status: 400 });
    }
    const db = getSupabaseClient();
    if (!db) throw new Error('Database unavailable');
    const { data: user, error } = await db.from('users')
      .select('id, username, display_name, role, password')
      .eq('username', username).eq('is_active', true).maybeSingle();
    if (error) throw new Error('Unable to load account');
    const stored = user?.password;
    const hashed = typeof stored === 'string' && /^\x24[2][aby]\x24\d{2}\x24/.test(stored);
    const valid = hashed ? await bcrypt.compare(password, stored) : !!stored && password === stored;
    if (!user || !valid) {
      return NextResponse.json({ success: false, error: '用户名或密码错误' }, { status: 401 });
    }
    if (!hashed && Buffer.byteLength(password, 'utf8') <= 72) {
      const { error: updateError } = await db.from('users')
        .update({ password: await bcrypt.hash(password, 12) }).eq('id', user.id).eq('password', stored);
      if (updateError) throw new Error('Unable to update account');
    }
    const role = await readUserRole(user as { id: string; role?: string });
    const { token, expires } = await createAppSession(user.id);
    const response = NextResponse.json({ success: true, data: { user: {
      id: user.id, username: user.username, displayName: user.display_name, role,
    } } });
    response.cookies.set(sessionCookie, token, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', expires,
    });
    return response;
  } catch {
    return NextResponse.json({ success: false, error: '登录服务暂不可用' }, { status: 503 });
  }
}
