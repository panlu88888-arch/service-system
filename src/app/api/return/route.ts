import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

interface ReturnOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  return_reason: string | null;
  return_logistics_no: string | null;
  refund_amount: string | null;
  refund_status: string | null;
  special_note: string | null;
  model: string | null;
  recorder: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const refundStatus = searchParams.get("refundStatus") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";

  const { data: orders, error } = await queryTable<ReturnOrder>("return_orders");

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  let orderList: ReturnOrder[] = (orders || []) as ReturnOrder[];

  // Apply filters
  if (search) {
    const lowerSearch = search.toLowerCase();
    orderList = orderList.filter(
      (o) =>
        o.order_no?.toLowerCase().includes(lowerSearch) ||
        o.customer_name?.toLowerCase().includes(lowerSearch) ||
        o.phone?.includes(search)
    );
  }

  if (platform) {
    orderList = orderList.filter((o) => o.platform === platform);
  }

  if (refundStatus) {
    orderList = orderList.filter((o) => o.refund_status === refundStatus);
  }

  if (startDate) {
    orderList = orderList.filter((o) => o.date && o.date >= startDate);
  }

  if (endDate) {
    orderList = orderList.filter((o) => o.date && o.date <= endDate);
  }

  // Sort by created_at descending
  orderList.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return NextResponse.json({ orders: orderList });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const now = new Date().toISOString();

    const order: ReturnOrder = {
      id: uuidv4(),
      date: body.date || now.split("T")[0],
      platform: body.platform || "",
      order_no: body.orderNo || "",
      customer_name: body.customerName || "",
      phone: body.phone || "",
      address: body.address || "",
      price: body.price || "",
      return_reason: body.returnReason || "",
      return_logistics_no: body.returnLogisticsNo || "",
      refund_amount: body.refundAmount || "",
      refund_status: body.refundStatus || "待处理",
      special_note: body.specialNote || "",
      model: body.model || "",
      recorder: body.recorder || "",
      created_at: now,
      updated_at: now,
    };

    const { error } = await insertRecord("return_orders", order as unknown as Record<string, unknown>);

    if (error) {
      console.error("Insert error:", error);
      return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
  }
}
