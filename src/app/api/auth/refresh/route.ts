import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';

export async function POST(request: NextRequest) {
  const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
  if (!user) return NextResponse.json({ success: false, error: '登录已过期' }, { status: 401 });
  return NextResponse.json({ success: true, data: { user } });
}
