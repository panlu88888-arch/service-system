import { createHash, randomUUID } from 'node:crypto';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const sessionCookie = 'auth_token';

export function sessionDigest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function readUserRole(user: { id: string; role?: string | null }) {
  const db = getSupabaseClient();
  if (!db) throw new Error('Database unavailable');
  const { data: assignment, error: assignmentError } = await db
    .from('user_roles')
    .select('role_id')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle();
  if (assignmentError) throw new Error('Unable to load user role');
  if (assignment?.role_id) {
    const { data: role, error } = await db
      .from('roles')
      .select('name, permissions')
      .eq('id', assignment.role_id)
      .maybeSingle();
    if (error) throw new Error('Unable to load role permissions');
    if (role) return { name: String(role.name), permissions: (role.permissions || []) as string[] };
  }
  return { name: user.role?.replace(/^role-/, '') || 'user', permissions: [] as string[] };
}

export async function createAppSession(userId: string) {
  const db = getSupabaseClient();
  if (!db) throw new Error('Database unavailable');
  const token = randomUUID();
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const { error } = await db.from('user_tokens').insert({
    token: sessionDigest(token),
    user_id: userId,
    expires_at: expires.toISOString(),
  });
  if (error) throw new Error('Unable to create session');
  return { token, expires };
}

export async function readAppSession(token: string | undefined) {
  if (!token || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(token)) return null;
  const db = getSupabaseClient();
  if (!db) throw new Error('Database unavailable');
  const { data: session, error: sessionError } = await db
    .from('user_tokens')
    .select('user_id')
    .eq('token', sessionDigest(token))
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (sessionError) throw new Error('Unable to check session');
  if (!session) return null;
  const { data: user, error } = await db
    .from('users')
    .select('id, username, display_name, role')
    .eq('id', session.user_id)
    .eq('is_active', true)
    .maybeSingle();
  if (error) throw new Error('Unable to check account');
  if (!user) return null;
  return { id: user.id as string, username: user.username as string,
    displayName: user.display_name as string, role: await readUserRole(user as { id: string; role?: string }) };
}
