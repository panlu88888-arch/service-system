import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord, updateRecord, deleteRecord } from "@/storage/database/memory-store";

// GET /api/roles - 获取所有角色
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (id) {
      const result = await queryTable("roles", { eq: { column: "id", value: id } });
      return NextResponse.json({ success: true, data: result.data?.[0] || null });
    }

    const result = await queryTable("roles");
    return NextResponse.json({ success: true, data: result.data || [] });
  } catch (error) {
    console.error("[Roles GET] Error:", error);
    return NextResponse.json({ success: false, error: "获取角色列表失败" }, { status: 500 });
  }
}

// POST /api/roles - 创建角色
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, permissions, description } = body;

    if (!name) {
      return NextResponse.json({ success: false, error: "角色名称不能为空" }, { status: 400 });
    }

    const role = {
      id: `role-${Date.now()}`,
      name,
      permissions: permissions || [],
      description: description || "",
    };

    const result = await insertRecord("roles", role as unknown as Record<string, unknown>);
    
    if (result.error) {
      return NextResponse.json({ success: false, error: result.error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: result.data });
  } catch (error) {
    console.error("[Roles POST] Error:", error);
    return NextResponse.json({ success: false, error: "创建角色失败" }, { status: 500 });
  }
}

// PUT /api/roles - 更新角色
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, name, permissions, description } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "角色ID不能为空" }, { status: 400 });
    }

    // 不允许修改管理员角色
    if (id === "role-admin") {
      return NextResponse.json({ success: false, error: "不能修改系统管理员角色" }, { status: 403 });
    }

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (permissions !== undefined) updates.permissions = permissions;
    if (description !== undefined) updates.description = description;

    const result = await updateRecord("roles", { id }, updates);
    
    if (result.error) {
      return NextResponse.json({ success: false, error: result.error.message || "更新失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: result.data });
  } catch (error) {
    console.error("[Roles PUT] Error:", error);
    return NextResponse.json({ success: false, error: "更新角色失败" }, { status: 500 });
  }
}

// DELETE /api/roles - 删除角色
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "角色ID不能为空" }, { status: 400 });
    }

    // 不允许删除管理员角色
    if (id === "role-admin") {
      return NextResponse.json({ success: false, error: "不能删除系统管理员角色" }, { status: 403 });
    }

    await deleteRecord("roles", { id });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Roles DELETE] Error:", error);
    return NextResponse.json({ success: false, error: "删除角色失败" }, { status: 500 });
  }
}
