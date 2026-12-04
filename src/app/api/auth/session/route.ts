import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';

export async function GET(request: NextRequest) {
  try {
    const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
    return NextResponse.json({ success: true, data: user });
  } catch {
    return NextResponse.json({ success: false, data: null }, { status: 503 });
  }
}
