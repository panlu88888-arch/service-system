import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { id } = await params;

  const { data: order, error } = await supabase
    .from("return_orders")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "订单不存在" }, { status: 404 });
  }

  return NextResponse.json({ success: true, data: order });
}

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

  // Convert camelCase to snake_case for storage
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const [key, value] of Object.entries(body)) {
    // Field name mappings for return_orders table
    if (key === "refund_date") {
      updates["date"] = value;
      updates["refund_date"] = value;
    } else if (key === "date") {
      updates["date"] = value;
      updates["refund_date"] = value;
    } else if (key === "remark") {
      updates["special_note"] = value;
      updates["remark"] = value;
    } else {
      const snakeKey = key.replace(/([A-Z])/g, "_$1").toLowerCase();
      updates[snakeKey] = value;
    }
  }

  const { error } = await supabase
    .from("return_orders")
    .update(updates)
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
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { id } = await params;

  const { error } = await supabase
    .from("return_orders")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单删除成功" });
}
