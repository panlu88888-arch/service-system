import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcryptjs";

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { data: users, error } = await supabase
    .from("users")
    .select("id, username, role, created_at");

  if (error) {
    console.error("Query users error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, data: users || [] });
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  const body = await request.json();
  const { username, password, role = "user" } = body;

  if (!username || !password) {
    return NextResponse.json({ success: false, error: "请输入用户名和密码" }, { status: 400 });
  }

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  // Check if user exists
  const { data: existingUsers } = await supabase
    .from("users")
    .select("*")
    .eq("username", username);

  if (existingUsers && existingUsers.length > 0) {
    return NextResponse.json({ success: false, error: "用户名已存在" }, { status: 400 });
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // Create user
  const userId = uuidv4();
  const { error: userError } = await supabase
    .from("users")
    .insert({
      id: userId,
      username,
      password_hash: passwordHash,
      role,
      created_at: new Date().toISOString()
    });

  if (userError) {
    console.error("Create user error:", userError);
    return NextResponse.json({ success: false, error: "创建用户失败" }, { status: 500 });
  }

  // Create user role
  await supabase.from("user_roles").insert({
    user_id: userId,
    role,
    permissions: role === "admin" ? ["read", "write", "delete", "export", "manage"] :
                 role === "manager" ? ["read", "write", "export"] : ["read"]
  });

  return NextResponse.json({ success: true, message: "用户创建成功" });
}
