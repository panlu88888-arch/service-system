import { NextRequest, NextResponse } from "next/server";
import { updateRecord, deleteRecord, queryTable } from "@/storage/database/supabase-client";

const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// PUT - 更新用户
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { email, displayName, password, roleName, isActive } = body;

    // 验证邮箱格式
    if (email && !isValidEmail(email)) {
      return NextResponse.json({ success: false, error: "请输入有效的邮箱地址" }, { status: 400 });
    }

    // 检查邮箱是否被其他用户使用
    if (email) {
      const { data: existingUsers } = await queryTable("users");
      const emailExists = (existingUsers || []).some((u: Record<string, unknown>) => 
        (u as { email?: string }).email === email && (u as { id?: string }).id !== id
      );
      if (emailExists) {
        return NextResponse.json({ success: false, error: "邮箱已被其他用户使用" }, { status: 400 });
      }
    }

    const updateData: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (email) updateData.email = email;
    if (displayName) updateData.display_name = displayName;
    if (password) updateData.password = password; // 生产环境应该加密
    if (typeof isActive === "boolean") updateData.is_active = isActive;

    // 更新用户信息
    const { error } = await updateRecord("users", { id }, updateData);

    if (error) {
      return NextResponse.json({ success: false, error: "更新用户失败" }, { status: 500 });
    }

    // 更新角色
    if (roleName) {
      const { data: roles } = await queryTable("roles");
      const role = (roles || []).find((r: Record<string, unknown>) => 
        (r as { name?: string }).name === roleName
      );

      if (role) {
        // 删除旧的角色关联
        await deleteRecord("user_roles", { user_id: id });

        // 创建新的角色关联
        const { v4: uuidv4 } = await import("uuid");
        await import("@/storage/database/supabase-client").then(async ({ insertRecord }) => {
          await insertRecord("user_roles", {
            id: uuidv4(),
            user_id: id,
            role_id: role.id,
            created_at: new Date().toISOString(),
          });
        });
      }
    }

    return NextResponse.json({ success: true, message: "更新成功" });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ success: false, error: "更新用户失败" }, { status: 500 });
  }
}

// DELETE - 删除用户
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    // 删除用户角色关联
    await deleteRecord("user_roles", { user_id: id });

    // 删除用户
    const { success, error } = await deleteRecord("users", { id });

    if (!success || error) {
      return NextResponse.json({ success: false, error: "删除用户失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "删除成功" });
  } catch (error) {
    console.error("Delete user error:", error);
    return NextResponse.json({ success: false, error: "删除用户失败" }, { status: 500 });
  }
}
