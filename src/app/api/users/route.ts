import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

const supabase = getSupabaseClient();

// GET - 获取用户列表
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const search = searchParams.get("search") || "";

  if (!supabase) {
    return NextResponse.json({ success: false, error: "数据库未初始化" }, { status: 500 });
  }

  let query = supabase
    .from("users")
    .select("id, username, display_name, email, role, is_active, created_at, updated_at")
    .order("created_at", { ascending: false });

  if (search) {
    query = query.or(`username.ilike.%${search}%,display_name.ilike.%${search}%`);
  }

  const { data: users, error } = await query;

  if (error) {
    console.error("Query users error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    data: users || [],
    total: (users || []).length
  });
}

// POST - 创建用户
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { username, password, display_name, email, role = "user" } = body;

  if (!username || !password) {
    return NextResponse.json({ success: false, error: "用户名和密码不能为空" }, { status: 400 });
  }

  if (!supabase) {
    return NextResponse.json({ success: false, error: "数据库未初始化" }, { status: 500 });
  }

  // 检查用户名是否已存在
  const { data: existingUsers } = await supabase
    .from("users")
    .select("id")
    .eq("username", username)
    .single();

  if (existingUsers) {
    return NextResponse.json({ success: false, error: "用户名已存在" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("users")
    .insert({
      username,
      password,
      display_name: display_name || username,
      email: email || null,
      is_active: true,
      role,
      created_at: now,
      updated_at: now
    })
    .select("id")
    .single();

  if (error) {
    console.error("Create user error:", error);
    return NextResponse.json({ success: false, error: "创建用户失败" }, { status: 500 });
  }

  // 同步创建 user_roles 记录
  if (data?.id && role) {
    // 先删除可能存在的旧记录
    await supabase.from("user_roles").delete().eq("user_id", data.id);
    // 插入新记录
    await supabase.from("user_roles").insert({
      user_id: data.id,
      role_id: role
    });
  }

  return NextResponse.json({ success: true, message: "用户创建成功", data: { id: data.id } });
}
