import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import bcrypt from "bcryptjs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  const { id } = await params;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("id, username, role, created_at")
    .eq("id", id)
    .single();

  if (error) {
    console.error("Query user error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, data: user });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  const { id } = await params;
  const body = await request.json();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const updateData: Record<string, unknown> = {};

  if (body.username) {
    updateData.username = body.username;
  }

  if (body.role) {
    updateData.role = body.role;
  }

  if (body.password) {
    updateData.password_hash = await bcrypt.hash(body.password, 10);
  }

  const { error } = await supabase
    .from("users")
    .update(updateData)
    .eq("id", id);

  if (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  // Update role if changed
  if (body.role) {
    await supabase.from("user_roles").update({
      role: body.role,
      permissions: body.role === "admin" ? ["read", "write", "delete", "export", "manage"] :
                   body.role === "manager" ? ["read", "write", "export"] : ["read"]
    }).eq("user_id", id);
  }

  return NextResponse.json({ success: true, message: "用户更新成功" });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  const { id } = await params;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { error } = await supabase
    .from("users")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Delete user error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  // Delete user role
  await supabase.from("user_roles").delete().eq("user_id", id);

  return NextResponse.json({ success: true, message: "用户删除成功" });
}
