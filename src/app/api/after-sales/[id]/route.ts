import { NextRequest, NextResponse } from "next/server";
import { updateRecord, deleteRecord } from "@/storage/database/supabase-client";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { success, error } = await deleteRecord("after_sales_orders", { id });

  if (!success || error) {
    console.error("Delete error:", error);
    return NextResponse.json({ success: false, error: "删除失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const now = new Date().toISOString();

    const updateData = {
      date: body.date,
      platform: body.platform,
      order_no: body.orderNo,
      customer_name: body.customerName,
      phone: body.phone,
      address: body.address,
      price: body.price,
      after_sales_type: body.afterSalesType,
      after_sales_reason: body.afterSalesReason,
      return_logistics_no: body.returnLogisticsNo,
      special_note: body.specialNote,
      model: body.model,
      delivery_time: body.deliveryTime,
      recorder: body.recorder,
      defective: body.defective || "无",
      updated_at: now,
    };

    const { error } = await updateRecord("after_sales_orders", { id }, updateData);

    if (error) {
      console.error("Update error:", error);
      return NextResponse.json({ success: false, error: "更新失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ success: false, error: "更新失败" }, { status: 500 });
  }
}
