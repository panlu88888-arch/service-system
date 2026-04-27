import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

const TOKEN_COOKIE_NAME = "auth_token";
const TOKEN_EXPIRY = 7 * 24 * 60 * 60 * 1000; // 7 days

// Simple token storage (in production, use Redis or database)
const tokenStore = new Map<string, { userId: string; expiresAt: number }>();

function generateToken(): string {
  return uuidv4() + "-" + uuidv4();
}

export function createToken(userId: string): string {
  const token = generateToken();
  tokenStore.set(token, {
    userId,
    expiresAt: Date.now() + TOKEN_EXPIRY,
  });
  return token;
}

export function verifyToken(token: string): string | null {
  const data = tokenStore.get(token);
  if (!data) return null;
  if (Date.now() > data.expiresAt) {
    tokenStore.delete(token);
    return null;
  }
  return data.userId;
}

export function getTokenFromRequest(request: NextRequest): string | null {
  const cookie = request.cookies.get(TOKEN_COOKIE_NAME);
  return cookie?.value || null;
}

export function setTokenCookie(token: string): { name: string; value: string; options: object } {
  return {
    name: TOKEN_COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      maxAge: TOKEN_EXPIRY / 1000,
      path: "/",
    },
  };
}

export function clearTokenCookie(): { name: string; value: string; options: object } {
  return {
    name: TOKEN_COOKIE_NAME,
    value: "",
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      maxAge: 0,
      path: "/",
    },
  };
}

interface UserRecord {
  id: string;
  username: string;
  password: string;
  display_name: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface RoleRecord {
  id: string;
  name: string;
  permissions: string[];
  description: string;
}

export async function getCurrentUser(request: NextRequest) {
  const token = getTokenFromRequest(request);
  if (!token) return null;

  const userId = verifyToken(token);
  if (!userId) return null;

  const { data: users } = await queryTable("users");
  const user = users?.find((u) => u.id === userId) as UserRecord | undefined;

  if (!user) return null;

  // Get user role
  const { data: userRoles } = await queryTable("user_roles");
  const userRole = userRoles?.find((ur) => ur.user_id === userId) as { user_id: string; role_id: string } | undefined;

  let role: RoleRecord = { id: "", name: "user", permissions: [], description: "" };
  if (userRole?.role_id) {
    const { data: roles } = await queryTable("roles");
    const roleData = roles?.find((r) => r.id === userRole.role_id) as RoleRecord | undefined;
    if (roleData) {
      role = roleData;
    }
  }

  return { ...user, role };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json({ success: false, error: "请输入用户名和密码" }, { status: 400 });
    }

    // Find user
    const { data: users } = await queryTable("users");
    const user = users?.find((u) => u.username === username) as UserRecord | undefined;

    if (!user) {
      return NextResponse.json({ success: false, error: "用户名或密码错误" }, { status: 401 });
    }

    // Check password (in production, use bcrypt)
    if (user.password !== password) {
      return NextResponse.json({ success: false, error: "用户名或密码错误" }, { status: 401 });
    }

    if (!user.is_active) {
      return NextResponse.json({ success: false, error: "账号已被禁用" }, { status: 401 });
    }

    // Get user role
    const { data: userRoles } = await queryTable("user_roles");
    const userRole = userRoles?.find((ur) => ur.user_id === user.id) as { user_id: string; role_id: string } | undefined;

    let role: RoleRecord = { id: "", name: "user", permissions: [], description: "" };
    if (userRole?.role_id) {
      const { data: roles } = await queryTable("roles");
      const roleData = roles?.find((r) => r.id === userRole.role_id) as RoleRecord | undefined;
      if (roleData) {
        role = roleData;
      }
    }

    // Create token
    const token = createToken(user.id);

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        email: user.email,
        isActive: user.is_active,
        createdAt: user.created_at,
        updatedAt: user.updated_at,
        role,
      },
      token,
    });

    // Set cookie
    const cookie = setTokenCookie(token);
    response.cookies.set(cookie.name, cookie.value, cookie.options as Parameters<typeof response.cookies.set>[2]);

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ success: false, error: "登录失败" }, { status: 500 });
  }
}
