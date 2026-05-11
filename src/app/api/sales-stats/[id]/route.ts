import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { id } = await params;
  const body = await request.json();

  const updateData: Record<string, unknown> = {
    date: body.date,
    platform: body.platform,
    model: body.model,
    quantity: body.quantity,
    avg_price: body.avg_price,
    total_price: body.total_price,
    warehouse: body.warehouse,
    customer_service_note: body.customer_service_note,
    recorder: body.recorder,
    verified: body.verified,
    updated_at: new Date().toISOString(),
  };

  // 移除 undefined 值
  Object.keys(updateData).forEach((key) => {
    if (updateData[key] === undefined) {
      delete updateData[key];
    }
  });

  const { error } = await supabase
    .from("sales_stats")
    .update(updateData)
    .eq("id", id);

  if (error) {
    console.error("Update error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "记录更新成功" });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { id } = await params;

  const { error } = await supabase
    .from("sales_stats")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "记录删除成功" });
}
