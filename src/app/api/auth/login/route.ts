import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { queryTable } from "@/storage/database/memory-store";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  const body = await request.json();
  const { username, password } = body;

  if (!username || !password) {
    return NextResponse.json({ success: false, error: "请输入用户名和密码" }, { status: 400 });
  }

  // 首先从 Supabase 查找用户
  let user: Record<string, unknown> | null = null;
  
  if (supabase) {
    const { data: users, error } = await supabase
      .from("users")
      .select("*")
      .eq("username", username);

    if (!error && users && users.length > 0) {
      user = users[0];
    }
  }

  // 如果 Supabase 没有找到，从内存存储中查找
  if (!user) {
    const { data: memoryUsers } = await queryTable("users");
    const memoryUserList = (memoryUsers || []) as Array<Record<string, unknown>>;
    const foundUser = memoryUserList.find((u) => u.username === username);
    if (foundUser) {
      user = foundUser;
    }
  }

  if (!user) {
    return NextResponse.json({ success: false, error: "用户名或密码错误" }, { status: 401 });
  }

  // 获取用户角色
  let roleName = "user"; // 默认角色
  
  if (supabase && user.id) {
    // 首先尝试从 user_roles 表获取角色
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
    } else if (user.role) {
      // 如果 user_roles 没有记录，检查 users.role 是否是角色名称
      const roleValue = user.role as string;
      // 检查是否是 UUID 格式（role_id）
      if (roleValue.includes("-") && roleValue.length > 30) {
        // 是 role_id，查询角色名称
        const { data: role } = await supabase
          .from("roles")
          .select("name")
          .eq("id", roleValue)
          .single();
        if (role?.name) {
          roleName = role.name;
        }
      } else if (["admin", "manager", "user"].includes(roleValue)) {
        // 直接是角色名称
        roleName = roleValue;
      } else if (roleValue.startsWith("role-")) {
        // 旧格式 role-xxx，提取角色名
        roleName = roleValue.replace("role-", "");
      }
    }
  } else if (user.role) {
    // 没有 supabase，使用用户表的 role 字段
    const roleValue = user.role as string;
    if (["admin", "manager", "user"].includes(roleValue)) {
      roleName = roleValue;
    } else if (roleValue.startsWith("role-")) {
      roleName = roleValue.replace("role-", "");
    }
  }

  // 验证密码 (支持 bcrypt 加密或明文)
  let validPassword = false;
  if (user.password_hash) {
    // bcrypt 加密的密码
    validPassword = await bcrypt.compare(password, user.password_hash as string);
  } else if (user.password) {
    // 明文密码
    validPassword = user.password === password;
  }

  if (!validPassword) {
    return NextResponse.json({ success: false, error: "用户名或密码错误" }, { status: 401 });
  }

  // Generate token
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  // Store token in database (if Supabase is available)
  if (supabase) {
    await supabase.from("user_tokens").insert({
      token,
      user_id: user.id as string,
      expires_at: expiresAt.toISOString()
    });
  }

  // Set cookie
  const cookieStore = await cookies();
  cookieStore.set("auth_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: expiresAt,
    path: "/"
  });

  return NextResponse.json({
    success: true,
    data: {
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        role: { name: roleName }
      },
      token
    }
  });
}
