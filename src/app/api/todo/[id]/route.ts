import { NextRequest, NextResponse } from "next/server";
import { queryTable, updateRecord, deleteRecord } from "@/storage/database/supabase-client";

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

// PUT - 更新待办任务
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { platform, orderNo, taskContent, isCompleted } = body;

    const updates: Record<string, unknown> = {};
    if (platform !== undefined) updates.platform = platform;
    if (orderNo !== undefined) updates.order_no = orderNo;
    if (taskContent !== undefined) updates.task_content = taskContent;
    if (isCompleted !== undefined) updates.is_completed = isCompleted;

    const result = await updateRecord("todo_tasks", id, updates);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    // 查询更新后的记录
    const tasks = await queryTable<TodoTask>("todo_tasks", { id });
    const updatedTask = tasks[0];

    if (!updatedTask) {
      return NextResponse.json({ error: "待办任务不存在" }, { status: 404 });
    }

    return NextResponse.json({ task: updatedTask });
  } catch (error) {
    console.error("Failed to update todo task:", error);
    return NextResponse.json({ error: "更新待办任务失败" }, { status: 500 });
  }
}

// DELETE - 删除待办任务
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const result = await deleteRecord("todo_tasks", { id });

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete todo task:", error);
    return NextResponse.json({ error: "删除待办任务失败" }, { status: 500 });
  }
}
