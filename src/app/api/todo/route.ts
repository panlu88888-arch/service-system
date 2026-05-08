import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient, queryTable, insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

interface TodoTask {
  id: string;
  platform: string | null;
  order_no: string | null;
  task_content: string | null;
  is_completed: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

// GET - 获取所有待办任务
export async function GET() {
  try {
    const tasks = await queryTable<TodoTask>("todo_tasks", undefined);
    // 按创建时间倒序排列
    tasks.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return NextResponse.json({ tasks });
  } catch (error) {
    console.error("Failed to fetch todo tasks:", error);
    return NextResponse.json({ error: "获取待办任务失败" }, { status: 500 });
  }
}

// POST - 新增待办任务
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platform, orderNo, taskContent, createdBy } = body;

    if (!taskContent) {
      return NextResponse.json({ error: "待解决事项不能为空" }, { status: 400 });
    }

    const id = uuidv4();
    const result = await insertRecord("todo_tasks", {
      id,
      platform: platform || "",
      order_no: orderNo || "",
      task_content: taskContent,
      is_completed: false,
      created_by: createdBy || "",
    });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    // 查询新创建的记录
    const tasks = await queryTable<TodoTask>("todo_tasks", { id });
    const newTask = tasks[0];

    return NextResponse.json({ task: newTask }, { status: 201 });
  } catch (error) {
    console.error("Failed to create todo task:", error);
    return NextResponse.json({ error: "创建待办任务失败" }, { status: 500 });
  }
}
