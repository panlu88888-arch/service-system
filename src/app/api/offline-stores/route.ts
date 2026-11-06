import { NextResponse } from 'next/server';

const API_BASE = 'https://gbj9svbd9d.coze.site';
const LOGIN_EMAIL = 'panlu@poputar.com';
const LOGIN_PASSWORD = 'poputar1234';

// 缓存token
let cachedToken: string | null = null;
let tokenExpiresAt: number = 0;

// 登录获取token
async function login(): Promise<string> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  
  if (!res.ok) {
    throw new Error('登录失败');
  }
  
  const data = await res.json();
  cachedToken = data.session.access_token;
  tokenExpiresAt = data.session.expires_at * 1000; // 转换为毫秒
  return cachedToken!;
}

// 获取有效token
async function getToken(): Promise<string> {
  const now = Date.now();
  // 如果token存在且未过期（提前5分钟刷新）
  if (cachedToken && tokenExpiresAt > now + 5 * 60 * 1000) {
    return cachedToken;
  }
  return await login();
}

// GET /api/offline-stores - 获取门店列表
export async function GET() {
  try {
    const token = await getToken();
    
    const timestamp = Date.now();
    const res = await fetch(`${API_BASE}/api/stores?_t=${timestamp}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      cache: 'no-store', // 禁用缓存
    });
    
    if (!res.ok) {
      // 如果token失效，重新登录
      if (res.status === 401) {
        const newToken = await login();
        const retryRes = await fetch(`${API_BASE}/api/stores?_t=${timestamp}`, {
          headers: {
            'Authorization': `Bearer ${newToken}`,
            'Content-Type': 'application/json',
          },
          cache: 'no-store',
        });
        const data = await retryRes.json();
        return NextResponse.json(data);
      }
      throw new Error(`API请求失败: ${res.status}`);
    }
    
    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('获取门店数据失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '获取数据失败' },
      { status: 500 }
    );
  }
}
