import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

interface Params {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("invoice_orders")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    return NextResponse.json({ success: false, error: "订单不存在" }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    data: {
      id: data.id,
      date: data.date,
      platform: data.platform,
      orderNo: data.order_no,
      model: data.model,
      invoiceAmount: data.invoice_amount,
      invoiceInfo: data.invoice_info,
      email: data.email,
      invoiceDate: data.invoice_date,
      customerServiceNote: data.customer_service_note,
      recorder: data.recorder,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
  });
}

export async function PUT(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const body = await request.json();

  const updateData: Record<string, string | null> = {};
  if (body.date !== undefined) updateData.date = body.date;
  if (body.platform !== undefined) updateData.platform = body.platform;
  if (body.orderNo !== undefined) updateData.order_no = body.orderNo;
  if (body.model !== undefined) updateData.model = body.model;
  if (body.invoiceAmount !== undefined) updateData.invoice_amount = body.invoiceAmount;
  if (body.invoiceInfo !== undefined) updateData.invoice_info = body.invoiceInfo;
  if (body.email !== undefined) updateData.email = body.email;
  if (body.invoiceDate !== undefined) updateData.invoice_date = body.invoiceDate;
  if (body.customerServiceNote !== undefined) updateData.customer_service_note = body.customerServiceNote;
  if (body.recorder !== undefined) updateData.recorder = body.recorder;

  const { data, error } = await supabase
    .from("invoice_orders")
    .update(updateData)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Update error:", error);
    return NextResponse.json({ success: false, error: "更新失败" }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    data: {
      id: data.id,
      date: data.date,
      platform: data.platform,
      orderNo: data.order_no,
      model: data.model,
      invoiceAmount: data.invoice_amount,
      invoiceInfo: data.invoice_info,
      email: data.email,
      invoiceDate: data.invoice_date,
      customerServiceNote: data.customer_service_note,
      recorder: data.recorder,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
  });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { error } = await supabase
    .from("invoice_orders")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ success: false, error: "删除失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
