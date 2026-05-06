import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord, updateRecord, deleteRecord } from "@/storage/database/memory-store";
import { v4 as uuidv4 } from "uuid";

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

// GET - 获取用户列表
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const search = searchParams.get("search") || "";

  const { data: users, error } = await queryTable<User>("users");

  if (error) {
    console.error("Query users error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  let userList = (users || []) as User[];

  // 过滤密码字段
  userList = userList.map(user => ({
    ...user,
    password: undefined
  })) as User[];

  // 关键词搜索
  if (search) {
    const lowerSearch = search.toLowerCase();
    userList = userList.filter(
      (u) =>
        u.username?.toLowerCase().includes(lowerSearch) ||
        u.display_name?.toLowerCase().includes(lowerSearch)
    );
  }

  return NextResponse.json({
    success: true,
    data: userList,
    total: userList.length
  });
}

// POST - 创建用户
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { username, password, display_name, role = "user", email } = body;

  if (!username || !password) {
    return NextResponse.json({ success: false, error: "用户名和密码不能为空" }, { status: 400 });
  }

  // 检查用户名是否已存在
  const { data: existingUsers } = await queryTable<User>("users");
  const userList = (existingUsers || []) as User[];
  
  if (userList.some(u => u.username === username)) {
    return NextResponse.json({ success: false, error: "用户名已存在" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const newUser: Record<string, unknown> = {
    id: uuidv4(),
    username,
    password, // 实际生产环境应该加密
    display_name: display_name || username,
    role,
    email: email || null,
    is_active: true,
    created_at: now,
    updated_at: now
  };

  const { error } = await insertRecord("users", newUser);

  if (error) {
    console.error("Create user error:", error);
    return NextResponse.json({ success: false, error: "创建用户失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "用户创建成功" });
}
