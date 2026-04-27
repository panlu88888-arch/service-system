import { NextRequest, NextResponse } from "next/server";
import { updateRecord, deleteRecord } from "@/storage/database/supabase-client";

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { success, error } = await deleteRecord("replace_orders", { id });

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
      model: body.model,
      after_sales_type: body.afterSalesType,
      after_sales_reason: body.afterSalesReason,
      delivery_no: body.deliveryNo,
      delivery_date: body.deliveryDate,
      special_note: body.specialNote,
      recorder: body.recorder,
      updated_at: now,
    };

    const { error } = await updateRecord("replace_orders", { id }, updateData);

    if (error) {
      return NextResponse.json({ success: false, error: "更新失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: "更新失败" }, { status: 500 });
  }
}
