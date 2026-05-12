import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { queryTable as memoryQuery, insertRecord as memoryInsert, updateRecord as memoryUpdate, deleteRecord as memoryDelete } from "@/storage/database/memory-store";

// GET /api/roles - 获取所有角色
export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (supabase) {
      // 优先使用 Supabase
      if (id) {
        const { data, error } = await supabase
          .from("roles")
          .select("*")
          .eq("id", id)
          .single();
        
        if (error) {
          console.error("[Roles GET] Supabase error:", error);
          // 降级到内存存储
          const result = await memoryQuery("roles", { eq: { column: "id", value: id } });
          return NextResponse.json({ success: true, data: result.data?.[0] || null });
        }
        return NextResponse.json({ success: true, data });
      }

      const { data, error } = await supabase
        .from("roles")
        .select("*")
        .order("created_at", { ascending: true });
      
      if (error) {
        console.error("[Roles GET] Supabase error:", error);
        // 降级到内存存储
        const result = await memoryQuery("roles");
        return NextResponse.json({ success: true, data: result.data || [] });
      }
      return NextResponse.json({ success: true, data: data || [] });
    }

    // 使用内存存储
    if (id) {
      const result = await memoryQuery("roles", { eq: { column: "id", value: id } });
      return NextResponse.json({ success: true, data: result.data?.[0] || null });
    }
    const result = await memoryQuery("roles");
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

    const supabase = getSupabaseClient();
    const role = {
      id: `role-${Date.now()}`,
      name,
      permissions: permissions || [],
      description: description || "",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (supabase) {
      const { data, error } = await supabase
        .from("roles")
        .insert(role)
        .select()
        .single();
      
      if (error) {
        console.error("[Roles POST] Supabase error:", error);
        // 降级到内存存储
        const result = await memoryInsert("roles", role as unknown as Record<string, unknown>);
        return NextResponse.json({ success: true, data: result.data });
      }
      return NextResponse.json({ success: true, data });
    }

    // 使用内存存储
    const result = await memoryInsert("roles", role as unknown as Record<string, unknown>);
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
    updates.updated_at = new Date().toISOString();

    const supabase = getSupabaseClient();
    
    if (supabase) {
      const { data, error } = await supabase
        .from("roles")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      
      if (error) {
        console.error("[Roles PUT] Supabase error:", error);
        // 降级到内存存储
        const result = await memoryUpdate("roles", { id }, updates);
        return NextResponse.json({ success: true, data: result.data });
      }
      return NextResponse.json({ success: true, data });
    }

    // 使用内存存储
    const result = await memoryUpdate("roles", { id }, updates);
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

    const supabase = getSupabaseClient();
    
    if (supabase) {
      const { error } = await supabase
        .from("roles")
        .delete()
        .eq("id", id);
      
      if (error) {
        console.error("[Roles DELETE] Supabase error:", error);
        // 降级到内存存储
        await memoryDelete("roles", { id });
        return NextResponse.json({ success: true });
      }
      return NextResponse.json({ success: true });
    }

    // 使用内存存储
    await memoryDelete("roles", { id });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Roles DELETE] Error:", error);
    return NextResponse.json({ success: false, error: "删除角色失败" }, { status: 500 });
  }
}
