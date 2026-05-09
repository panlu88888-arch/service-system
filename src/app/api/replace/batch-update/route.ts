import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function PUT(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const body = await request.json();
  const { ids, delivery_date } = body;

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ success: false, error: "请选择要更新的订单" }, { status: 400 });
  }

  if (!delivery_date) {
    return NextResponse.json({ success: false, error: "出库日期不能为空" }, { status: 400 });
  }

  const { error } = await supabase
    .from("replace_orders")
    .update({
      delivery_date: delivery_date,
      updated_at: new Date().toISOString()
    })
    .in("id", ids);

  if (error) {
    console.error("Batch update error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, updated: ids.length, message: `成功更新 ${ids.length} 条订单的出库日期` });
}
