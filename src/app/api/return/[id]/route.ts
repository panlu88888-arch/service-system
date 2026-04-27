import { NextRequest, NextResponse } from "next/server";
import { updateRecord, deleteRecord } from "@/storage/database/supabase-client";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { success, error } = await deleteRecord("return_orders", { id });

  if (!success || error) {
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
      return_reason: body.returnReason,
      return_logistics_no: body.returnLogisticsNo,
      refund_amount: body.refundAmount,
      refund_status: body.refundStatus,
      special_note: body.specialNote,
      model: body.model,
      recorder: body.recorder,
      // 新增字段
      refund_date: body.refundDate,
      arrival_date: body.arrivalDate,
      sn_code: body.snCode,
      after_sales_type: body.afterSalesType,
      updated_at: now,
    };

    const { error } = await updateRecord("return_orders", { id }, updateData);

    if (error) {
      return NextResponse.json({ success: false, error: "更新失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: "更新失败" }, { status: 500 });
  }
}
