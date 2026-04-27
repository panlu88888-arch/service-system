import { NextRequest, NextResponse } from "next/server";
import { queryTable } from "@/storage/database/supabase-client";

interface AfterSalesOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  after_sales_type: string | null;
  after_sales_reason: string | null;
  return_logistics_no: string | null;
  special_note: string | null;
  model: string | null;
  defective: string | null;
  delivery_time: string | null;
  recorder: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

// GET /api/after-sales/lookup - 根据订单号搜索售后订单
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const orderNo = searchParams.get("orderNo") || "";

  if (!orderNo) {
    return NextResponse.json({ success: false, error: "订单号不能为空" }, { status: 400 });
  }

  const { data: orders, error } = await queryTable<AfterSalesOrder>("after_sales_orders");

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  const orderList = (orders || []) as AfterSalesOrder[];
  
  // 模糊搜索订单号
  const lowerOrderNo = orderNo.toLowerCase();
  const matchedOrders = orderList.filter((o) =>
    o.order_no?.toLowerCase().includes(lowerOrderNo)
  );

  // 按订单号精确匹配优先，然后模糊匹配
  matchedOrders.sort((a, b) => {
    const aExact = a.order_no?.toLowerCase() === lowerOrderNo;
    const bExact = b.order_no?.toLowerCase() === lowerOrderNo;
    if (aExact && !bExact) return -1;
    if (!aExact && bExact) return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  return NextResponse.json({
    success: true,
    orders: matchedOrders.slice(0, 20), // 最多返回20条
    total: matchedOrders.length,
  });
}
