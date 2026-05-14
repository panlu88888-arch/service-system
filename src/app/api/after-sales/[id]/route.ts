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

  // 检查是否更新了售后原因
  const shouldSyncReason = snakeCaseData['after_sales_reason'] !== undefined;

  // 如果需要同步售后原因，先获取订单号
  let orderNo: string | null = null;
  if (shouldSyncReason) {
    const { data: existingOrder } = await supabase
      .from("after_sales_orders")
      .select("order_no")
      .eq("id", id)
      .single();
    orderNo = existingOrder?.order_no;
  }

  const { error } = await supabase
    .from("after_sales_orders")
    .update({ ...snakeCaseData, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    console.error("Update error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  // 同步售后原因到退货订单
  if (shouldSyncReason && orderNo) {
    const { error: syncError } = await supabase
      .from("return_orders")
      .update({ 
        return_reason: snakeCaseData['after_sales_reason'],
        updated_at: new Date().toISOString() 
      })
      .eq("order_no", orderNo);

    if (syncError) {
      console.error("Sync return_reason to return_orders error:", syncError);
      // 不影响主流程，只记录错误
    } else {
      console.log(`Synced after_sales_reason to return_reason in return_orders for order ${orderNo}`);
    }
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
