import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { deleteRecords } from "@/storage/database/memory-store";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { ids } = body;

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ success: false, error: "请选择要删除的记录" }, { status: 400 });
  }

  // 从 Supabase 删除
  const supabase = getSupabaseClient();
  let supabaseError: Error | null = null;
  if (supabase) {
    const { error } = await supabase
      .from("sales_stats")
      .delete()
      .in("id", ids);

    if (error) {
      console.error("Supabase batch delete error:", error);
      supabaseError = error;
    }
  }

  // 从内存存储删除
  const memoryResult = await deleteRecords("sales_stats", ids);
  if (memoryResult.error) {
    console.error("Memory store delete error:", memoryResult.error);
  }

  if (supabaseError && memoryResult.error) {
    return NextResponse.json({ success: false, error: "删除失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: `成功删除 ${ids.length} 条记录` });
}
