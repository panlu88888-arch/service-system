import { NextRequest, NextResponse } from 'next/server';
import { readAppSession, sessionCookie } from '@/lib/app-session';

const publicRoutes = new Map([
  ['/api/auth/login', 'POST'],
  ['/api/auth/logout', 'POST'],
  ['/api/auth/session', 'GET'],
  // This route validates its own dedicated integration token.
  ['/api/public/return-report', 'GET'],
  ['/api/public/order-records', 'GET'],
]);

const permissionModules: Record<string, string> = {
  'after-sales': 'afterSales', return: 'return', replace: 'replace',
};

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/$/, '');
  const method = request.method;
  if (publicRoutes.get(path) === method) return NextResponse.next();
  if (path === '/api/auth/register') {
    return NextResponse.json({ success: false, error: '请联系管理员开通账号' }, { status: 403 });
  }
  try {
    const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
    if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });

    const [module, action] = path.slice('/api/'.length).split('/');
    const isAdministrator = user.role.name === 'admin' || user.role.permissions.includes('all');
    const adminOnly = ['users', 'settings', 'roles', 'backup'].includes(module) ||
      (module === 'config' && !['GET', 'HEAD'].includes(method));
    if (adminOnly && !isAdministrator) {
      return NextResponse.json({ success: false, error: '需要管理员权限' }, { status: 403 });
    }

    const permissionModule = permissionModules[module];
    const permissionAction = action?.startsWith('export') ? 'export' :
      action === 'import' ? 'import' : method === 'DELETE' || action === 'batch-delete' ? 'delete' :
      ['GET', 'HEAD'].includes(method) ? 'read' : 'write';
    const configuredPermissions = user.role.permissions;
    if (permissionModule && configuredPermissions.some(value => value.includes(':')) && !isAdministrator &&
        !configuredPermissions.includes(permissionModule + ':' + permissionAction)) {
      return NextResponse.json({ success: false, error: '当前角色没有此操作权限' }, { status: 403 });
    }
    return NextResponse.next();
  } catch {
    return NextResponse.json({ success: false, error: '无法验证登录状态' }, { status: 503 });
  }
}

export const config = { matcher: '/api/:path*' };
