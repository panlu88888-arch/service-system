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
  remark: string | null; // 备注
  return_logistics_no: string | null;
  refund_amount: string | null;
  refund_status: string | null;
  special_note: string | null;
  model: string | null;
  recorder: string | null;
  // 新增字段
  refund_date: string | null; // 退款日期
  arrival_date: string | null; // 到仓日期
  sn_code: string | null; // SN码
  after_sales_type: string | null; // 售后类型
  defective: string | null; // 副品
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

  // 应用搜索筛选
  if (search) {
    const lowerSearch = search.toLowerCase();
    orderList = orderList.filter(
      (o) =>
        o.order_no?.toLowerCase().includes(lowerSearch) ||
        o.customer_name?.toLowerCase().includes(lowerSearch) ||
        o.phone?.includes(search) ||
        o.return_logistics_no?.toLowerCase().includes(lowerSearch) ||
        o.address?.toLowerCase().includes(lowerSearch)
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

  // Sort by refund_date descending
  orderList.sort((a, b) => {
    const dateA = a.refund_date || a.created_at;
    const dateB = b.refund_date || b.created_at;
    return new Date(dateB).getTime() - new Date(dateA).getTime();
  });

  // 转换数据格式
  const transformedOrders = orderList.map(order => ({
    id: order.id,
    date: order.date,
    platform: order.platform,
    orderNo: order.order_no,
    customerName: order.customer_name,
    phone: order.phone,
    address: order.address,
    price: order.price,
    returnReason: order.return_reason,
    remark: order.remark,
    returnLogisticsNo: order.return_logistics_no,
    refundAmount: order.refund_amount,
    refundStatus: order.refund_status,
    specialNote: order.special_note,
    model: order.model,
    defective: order.defective,
    recorder: order.recorder,
    refundDate: order.refund_date,
    arrivalDate: order.arrival_date,
    snCode: order.sn_code,
    afterSalesType: order.after_sales_type,
    createdAt: order.created_at,
  }));

  return NextResponse.json({ orders: transformedOrders });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const now = new Date().toISOString();

    const order: Record<string, unknown> = {
      id: uuidv4(),
      date: body.date || now.split("T")[0],
      platform: body.platform || "",
      order_no: body.orderNo || "",
      customer_name: body.customerName || "",
      phone: body.phone || "",
      address: body.address || "",
      price: body.price || "",
      return_reason: body.returnReason || "",
      remark: body.remark || null,
      return_logistics_no: body.returnLogisticsNo || "",
      refund_amount: body.refundAmount || "",
      refund_status: body.refundStatus || "待处理",
      special_note: body.specialNote || "",
      model: body.model || "",
      defective: body.defective || null,
      recorder: body.recorder || "",
      // 新增字段
      refund_date: body.refundDate || null,
      arrival_date: body.arrivalDate || null,
      sn_code: body.snCode || null,
      after_sales_type: body.afterSalesType || null,
      created_at: now,
      updated_at: now,
    };

    const { error } = await insertRecord("return_orders", order);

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
