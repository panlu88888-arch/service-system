import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const body = await request.json();
  const { ids, cashback_date } = body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ success: false, error: "请选择要更新的记录" }, { status: 400 });
  }

  if (!cashback_date) {
    return NextResponse.json({ success: false, error: "请设置返现日期" }, { status: 400 });
  }

  const { error } = await supabase
    .from("cashback_orders")
    .update({ cashback_date, updated_at: new Date().toISOString() })
    .in("id", ids);

  if (error) {
    console.error("Batch update date error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: `已成功更新 ${ids.length} 条记录的返现日期` });
}
