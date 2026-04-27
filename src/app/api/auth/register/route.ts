import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

interface UserRecord {
  id: string;
  username: string;
  password: string;
  display_name: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface RoleRecord {
  id: string;
  name: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, password, displayName, email } = body;

    if (!username || !password || !displayName) {
      return NextResponse.json(
        { success: false, error: "请填写所有必填项" },
        { status: 400 }
      );
    }

    if (username.length < 3 || username.length > 50) {
      return NextResponse.json(
        { success: false, error: "用户名长度必须在3-50个字符之间" },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: "密码长度至少6个字符" },
        { status: 400 }
      );
    }

    // Check if username exists
    const { data: users } = await queryTable("users");
    const existingUser = users?.find((u) => u.username === username) as UserRecord | undefined;

    if (existingUser) {
      return NextResponse.json(
        { success: false, error: "用户名已存在" },
        { status: 409 }
      );
    }

    // Create user
    const userId = uuidv4();
    const now = new Date().toISOString();
    const { error: insertError } = await insertRecord("users", {
      id: userId,
      username,
      password, // In production, use bcrypt hash
      display_name: displayName,
      email: email || null,
      is_active: true,
      created_at: now,
      updated_at: now,
    } as Record<string, unknown>);

    if (insertError) {
      console.error("Create user error:", insertError);
      return NextResponse.json(
        { success: false, error: "注册失败" },
        { status: 500 }
      );
    }

    // Assign default role (user)
    const { data: roles } = await queryTable("roles");
    const defaultRole = roles?.find((r) => r.name === "user") as RoleRecord | undefined;

    if (defaultRole) {
      await insertRecord("user_roles", {
        user_id: userId,
        role_id: defaultRole.id,
      } as Record<string, unknown>);
    }

    return NextResponse.json({
      success: true,
      message: "注册成功，请登录",
    });
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { success: false, error: "注册失败" },
      { status: 500 }
    );
  }
}
