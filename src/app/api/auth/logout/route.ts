import { NextRequest, NextResponse } from 'next/server';
import { sessionCookie, sessionDigest } from '@/lib/app-session';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export async function POST(request: NextRequest) {
  const token = request.cookies.get(sessionCookie)?.value;
  if (token) {
    const db = getSupabaseClient();
    if (db) await db.from('user_tokens').delete().eq('token', sessionDigest(token));
  }
  const response = NextResponse.json({ success: true });
  response.cookies.delete(sessionCookie);
  return response;
}
