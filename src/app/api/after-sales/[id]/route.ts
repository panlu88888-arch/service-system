import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  const { id } = await params;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { data: order, error } = await supabase
    .from("after_sales_orders")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, data: order });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  const { id } = await params;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const body = await request.json();

  // 将驼峰格式转换为下划线格式
  const snakeCaseData: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
    snakeCaseData[snakeKey] = value;
  }

  const { error } = await supabase
    .from("after_sales_orders")
    .update({ ...snakeCaseData, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    console.error("Update error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单更新成功" });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  const { id } = await params;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { error } = await supabase
    .from("after_sales_orders")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单删除成功" });
}
