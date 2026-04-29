import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: "请提供要删除的订单ID列表" }, { status: 400 });
    }

    const { error } = await supabase
      .from("after_sales_orders")
      .delete()
      .in("id", ids);

    if (error) {
      console.error("Batch delete error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      deleted: ids.length,
      total: ids.length,
    });
  } catch (error) {
    console.error("Batch delete error:", error);
    return NextResponse.json({ success: false, error: "批量删除失败" }, { status: 500 });
  }
}
