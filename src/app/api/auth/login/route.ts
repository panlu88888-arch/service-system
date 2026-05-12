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

  // 先从内存存储获取角色（更可靠）
  const { data: memoryUserRoles } = await queryTable("user_roles");
  console.log("[Login] memoryUserRoles:", memoryUserRoles);
  const userRole = (memoryUserRoles || []).find(
    (ur: Record<string, unknown>) => ur.user_id === user.id
  );
  console.log("[Login] userRole for", user.id, ":", userRole);
  
  if (userRole?.role_id) {
    const { data: memoryRoles } = await queryTable("roles");
    console.log("[Login] memoryRoles:", memoryRoles);
    const role = (memoryRoles || []).find(
      (r: Record<string, unknown>) => r.id === userRole.role_id
    );
    console.log("[Login] found role:", role);
    if (role?.name) {
      roleName = role.name as string;
    }
  } else if (user.role) {
    const roleValue = user.role as string;
    if (["admin", "manager", "user"].includes(roleValue)) {
      roleName = roleValue;
    } else if (roleValue.startsWith("role-")) {
      roleName = roleValue.replace("role-", "");
    }
  }
  
  console.log("[Login] Final roleName:", roleName);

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
