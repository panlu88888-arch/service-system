import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

const supabase = getSupabaseClient();

// PUT - 更新用户
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { username, password, display_name, email, role, is_active } = body;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "数据库未初始化" }, { status: 500 });
  }

  // 检查用户是否存在
  const { data: existingUser } = await supabase
    .from("users")
    .select("id, username")
    .eq("id", id)
    .single();

  if (!existingUser) {
    return NextResponse.json({ success: false, error: "用户不存在" }, { status: 404 });
  }

  // 检查用户名是否被其他用户使用
  if (username && username !== existingUser.username) {
    const { data: conflictUser } = await supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .single();
    
    if (conflictUser) {
      return NextResponse.json({ success: false, error: "用户名已被使用" }, { status: 400 });
    }
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString()
  };

  if (username !== undefined) updates.username = username;
  if (display_name !== undefined) updates.display_name = display_name;
  if (email !== undefined) updates.email = email;
  if (role !== undefined) updates.role = role;
  if (is_active !== undefined) updates.is_active = is_active;
  if (password) updates.password = password;

  const { error } = await supabase
    .from("users")
    .update(updates)
    .eq("id", id);

  if (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ success: false, error: "更新用户失败" }, { status: 500 });
  }

  // 同步更新 user_roles 表
  if (role) {
    // 先删除旧记录
    await supabase.from("user_roles").delete().eq("user_id", id);
    // 插入新记录
    await supabase.from("user_roles").insert({
      user_id: id,
      role_id: role
    });
  }

  return NextResponse.json({ success: true, message: "用户更新成功" });
}

// DELETE - 删除用户
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "数据库未初始化" }, { status: 500 });
  }

  // 检查用户是否存在
  const { data: existingUser } = await supabase
    .from("users")
    .select("id, username")
    .eq("id", id)
    .single();

  if (!existingUser) {
    return NextResponse.json({ success: false, error: "用户不存在" }, { status: 404 });
  }

  // 不允许删除管理员账号
  if (existingUser.username === "admin") {
    return NextResponse.json({ success: false, error: "不能删除管理员账号" }, { status: 400 });
  }

  const { error } = await supabase
    .from("users")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Delete user error:", error);
    return NextResponse.json({ success: false, error: "删除用户失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "用户删除成功" });
}
