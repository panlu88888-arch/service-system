import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord, updateRecord, deleteRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

// 邮箱验证
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// GET - 获取所有用户
export async function GET(request: NextRequest) {
  const { data: users, error } = await queryTable("users");

  if (error) {
    return NextResponse.json({ success: false, error: "获取用户列表失败" }, { status: 500 });
  }

  // 获取角色信息
  const { data: roles } = await queryTable("user_roles");
  
  const transformedUsers = (users || []).map((user: Record<string, unknown>) => {
    const userRole = (roles || []).find((r: Record<string, unknown>) => 
      (r as { user_id?: string }).user_id === user.id
    );
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.display_name,
      role: userRole ? (userRole as { role?: { name?: string } }).role : null,
      createdAt: user.created_at,
      isActive: user.is_active,
    };
  });

  return NextResponse.json({ users: transformedUsers });
}

// POST - 创建子账号
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, email, password, displayName, roleName } = body;

    // 验证邮箱格式
    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ success: false, error: "请输入有效的邮箱地址" }, { status: 400 });
    }

    // 验证必填字段
    if (!username || !password) {
      return NextResponse.json({ success: false, error: "用户名和密码不能为空" }, { status: 400 });
    }

    // 检查用户名是否已存在
    const { data: existingUsers } = await queryTable("users");
    const usernameExists = (existingUsers || []).some((u: Record<string, unknown>) => 
      (u as { username?: string }).username === username
    );
    if (usernameExists) {
      return NextResponse.json({ success: false, error: "用户名已存在" }, { status: 400 });
    }

    // 检查邮箱是否已存在
    const emailExists = (existingUsers || []).some((u: Record<string, unknown>) => 
      (u as { email?: string }).email === email
    );
    if (emailExists) {
      return NextResponse.json({ success: false, error: "邮箱已被使用" }, { status: 400 });
    }

    // 获取角色ID
    const { data: roles } = await queryTable("roles");
    const role = (roles || []).find((r: Record<string, unknown>) => 
      (r as { name?: string }).name === roleName
    );
    if (!role) {
      return NextResponse.json({ success: false, error: "角色不存在" }, { status: 400 });
    }

    const now = new Date().toISOString();
    const userId = uuidv4();

    // 创建用户
    const { error: userError } = await insertRecord("users", {
      id: userId,
      username,
      email,
      password, // 生产环境应该加密
      display_name: displayName || username,
      is_active: true,
      created_at: now,
      updated_at: now,
    });

    if (userError) {
      return NextResponse.json({ success: false, error: "创建用户失败" }, { status: 500 });
    }

    // 关联角色
    const { error: roleError } = await insertRecord("user_roles", {
      id: uuidv4(),
      user_id: userId,
      role_id: role.id,
      created_at: now,
    });

    if (roleError) {
      return NextResponse.json({ success: false, error: "创建用户角色关联失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "子账号创建成功" });
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json({ success: false, error: "创建用户失败" }, { status: 500 });
  }
}
