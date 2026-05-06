import { NextRequest, NextResponse } from "next/server";
import { queryTable, updateRecord, deleteRecord } from "@/storage/database/memory-store";

interface User {
  id: string;
  username: string;
  password: string;
  display_name: string;
  role: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// PUT - 更新用户
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { username, password, display_name, role, email, is_active } = body;

  // 检查用户是否存在
  const { data: users } = await queryTable<User>("users");
  const userList = (users || []) as User[];
  const existingUser = userList.find(u => u.id === id);

  if (!existingUser) {
    return NextResponse.json({ success: false, error: "用户不存在" }, { status: 404 });
  }

  // 检查用户名是否被其他用户使用
  if (username && username !== existingUser.username) {
    if (userList.some(u => u.username === username && u.id !== id)) {
      return NextResponse.json({ success: false, error: "用户名已被使用" }, { status: 400 });
    }
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString()
  };

  if (username !== undefined) updates.username = username;
  if (display_name !== undefined) updates.display_name = display_name;
  if (role !== undefined) updates.role = role;
  if (email !== undefined) updates.email = email;
  if (is_active !== undefined) updates.is_active = is_active;
  if (password) updates.password = password; // 实际生产环境应该加密

  const { error } = await updateRecord("users", { id }, updates);

  if (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ success: false, error: "更新用户失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "用户更新成功" });
}

// DELETE - 删除用户
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // 检查用户是否存在
  const { data: users } = await queryTable<User>("users");
  const userList = (users || []) as User[];
  const existingUser = userList.find(u => u.id === id);

  if (!existingUser) {
    return NextResponse.json({ success: false, error: "用户不存在" }, { status: 404 });
  }

  // 不允许删除管理员账号
  if (existingUser.username === "admin") {
    return NextResponse.json({ success: false, error: "不能删除管理员账号" }, { status: 400 });
  }

  const { error } = await deleteRecord("users", { id });

  if (error) {
    console.error("Delete user error:", error);
    return NextResponse.json({ success: false, error: "删除用户失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "用户删除成功" });
}
