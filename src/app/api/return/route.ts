import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord } from "@/storage/database/memory-store";
import { v4 as uuidv4 } from "uuid";

interface ReturnOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  refund_amount: string | null;
  return_reason: string | null;
  return_logistics_no: string | null;
  model: string | null;
  price: string | null;
  special_note: string | null;
  refund_status: string | null;
  recorder: string | null;
  after_sales_reason: string | null;
  after_sales_type: string | null;
  remark: string | null;
  arrival_date: string | null;
  defective: string | null;
  sn_code: string | null;
  user_id: string | null;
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
    orderList = orderList.filter((o) => o.arrival_date && o.arrival_date >= startDate);
  }

  if (endDate) {
    orderList = orderList.filter((o) => o.arrival_date && o.arrival_date <= endDate);
  }

  return NextResponse.json({
    success: true,
    data: orderList,
    total: orderList.length
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json();

  const newOrder: Record<string, unknown> = {
    id: uuidv4(),
    date: body.date || null,
    platform: body.platform || null,
    order_no: body.order_no || null,
    customer_name: body.customer_name || null,
    phone: body.phone || null,
    address: body.address || null,
    price: body.price || null,
    refund_amount: body.refund_amount || null,
    return_reason: body.return_reason || body.after_sales_reason || null,
    return_logistics_no: body.return_logistics_no || null,
    model: body.model || null,
    special_note: body.special_note || body.remark || null,
    refund_status: body.refund_status || null,
    after_sales_type: body.after_sales_type || null,
    defective: body.defective || null,
    sn_code: body.sn_code || null,
    arrival_date: body.arrival_date || null,
    recorder: body.recorder || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { error } = await insertRecord("return_orders", newOrder);

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单添加成功" });
}
