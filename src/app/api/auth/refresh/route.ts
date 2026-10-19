import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { queryTable } from "@/storage/database/supabase-client";
import { cookies } from "next/headers";

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  
  // 从 cookie 获取 token
  const cookieStore = await cookies();
  const token = cookieStore.get("auth_token")?.value;

  if (!token) {
    return NextResponse.json({ success: false, error: "未登录" }, { status: 401 });
  }

  // 从数据库查找 token
  let userId: string | null = null;
  
  if (supabase) {
    const { data: tokenData } = await supabase
      .from("user_tokens")
      .select("user_id, expires_at")
      .eq("token", token)
      .single();

    if (tokenData) {
      // 检查是否过期
      const expiresAt = new Date(tokenData.expires_at as string);
      if (expiresAt > new Date()) {
        userId = tokenData.user_id as string;
      }
    }
  }

  if (!userId) {
    return NextResponse.json({ success: false, error: "登录已过期" }, { status: 401 });
  }

  // 获取用户信息
  let user: Record<string, unknown> | null = null;
  
  if (supabase) {
    const { data: users } = await supabase
      .from("users")
      .select("*")
      .eq("id", userId);

    if (users && users.length > 0) {
      user = users[0];
    }
  }

  if (!user) {
    return NextResponse.json({ success: false, error: "用户不存在" }, { status: 404 });
  }

  // 获取用户角色
  let roleName = (user.role as string) || "user";
  
  if (supabase && user.id) {
    const { data: userRoles } = await supabase
      .from("user_roles")
      .select("role_id")
      .eq("user_id", user.id)
      .single();
    
    if (userRoles?.role_id) {
      const { data: role } = await supabase
        .from("roles")
        .select("name")
        .eq("id", userRoles.role_id)
        .single();
      if (role?.name) {
        roleName = role.name;
      }
    }
  }

  return NextResponse.json({
    success: true,
    data: {
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        role: { name: roleName }
      }
    }
  });
}
