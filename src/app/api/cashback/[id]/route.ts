import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { updateRecord, deleteRecord } from "@/storage/database/memory-store";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const supabase = getSupabaseClient();
    
    if (supabase) {
      const { data, error } = await supabase
        .from("cashback_orders")
        .update({
          date: body.date,
          platform: body.platform,
          order_no: body.order_no,
          customer_name: body.customer_name,
          price: body.price,
          cashback_reason: body.cashback_reason,
          cashback_amount: body.cashback_amount,
          cashback_account: body.cashback_account,
          cashback_date: body.cashback_date,
          account_set: body.account_set,
          cashback_qrcode: body.cashback_qrcode,
          chat_screenshot: body.chat_screenshot,
          recorder: body.recorder,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;

      return NextResponse.json({ data, message: "更新成功" });
    } else {
      const { data, error } = await updateRecord("cashback_orders", { id }, body);

      if (error) throw error;

      return NextResponse.json({ data, message: "更新成功" });
    }
  } catch (error: any) {
    console.error("[CashbackOrders PUT] Error:", error);
    return NextResponse.json({ error: error.message || "更新失败" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const supabase = getSupabaseClient();
    
    if (supabase) {
      const { error } = await supabase.from("cashback_orders").delete().eq("id", id);

      if (error) throw error;

      return NextResponse.json({ message: "删除成功" });
    } else {
      const { success, error } = await deleteRecord("cashback_orders", { id });

      if (error) throw error;

      return NextResponse.json({ message: "删除成功" });
    }
  } catch (error: any) {
    console.error("[CashbackOrders DELETE] Error:", error);
    return NextResponse.json({ error: error.message || "删除失败" }, { status: 500 });
  }
}
