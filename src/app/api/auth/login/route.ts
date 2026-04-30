import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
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

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  // Query users from database
  const { data: users, error } = await supabase
    .from("users")
    .select("*")
    .eq("username", username);

  if (error) {
    console.error("Login error:", error);
    return NextResponse.json({ success: false, error: "登录失败" }, { status: 500 });
  }

  const user = (users || [])[0];

  if (!user) {
    return NextResponse.json({ success: false, error: "用户名或密码错误" }, { status: 401 });
  }

  // Get user role from user_roles table
  let roleName = "user";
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

  // Verify password (database stores plaintext passwords)
  const validPassword = user.password === password;

  if (!validPassword) {
    return NextResponse.json({ success: false, error: "用户名或密码错误" }, { status: 401 });
  }

  // Generate token
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  // Store token in database
  await supabase.from("user_tokens").insert({
    token,
    user_id: user.id,
    expires_at: expiresAt.toISOString()
  });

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
