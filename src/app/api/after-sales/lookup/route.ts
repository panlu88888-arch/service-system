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

// GET /api/after-sales/lookup - 根据多个条件搜索售后订单
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const keyword = searchParams.get("keyword") || "";

  if (!keyword) {
    return NextResponse.json({ success: false, error: "搜索关键词不能为空" }, { status: 400 });
  }

  const { data: orders, error } = await queryTable<AfterSalesOrder>("after_sales_orders");

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  const orderList = (orders || []) as AfterSalesOrder[];
  const lowerKeyword = keyword.toLowerCase();
  
  // 多条件模糊搜索：订单号、手机号、姓名、退回物流单号、备注
  const matchedOrders = orderList.filter((o) =>
    o.order_no?.toLowerCase().includes(lowerKeyword) ||
    o.phone?.toLowerCase().includes(lowerKeyword) ||
    o.customer_name?.toLowerCase().includes(lowerKeyword) ||
    o.return_logistics_no?.toLowerCase().includes(lowerKeyword) ||
    o.special_note?.toLowerCase().includes(lowerKeyword)
  );

  // 按精确匹配优先，然后按创建时间排序
  matchedOrders.sort((a, b) => {
    const aExact = 
      a.order_no?.toLowerCase() === lowerKeyword ||
      a.phone?.toLowerCase() === lowerKeyword ||
      a.customer_name?.toLowerCase() === lowerKeyword;
    const bExact = 
      b.order_no?.toLowerCase() === lowerKeyword ||
      b.phone?.toLowerCase() === lowerKeyword ||
      b.customer_name?.toLowerCase() === lowerKeyword;
    if (aExact && !bExact) return -1;
    if (!aExact && bExact) return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  // 转换为 camelCase 格式返回
  const ordersCamelCase = matchedOrders.slice(0, 20).map((o) => ({
    id: o.id,
    date: o.date,
    platform: o.platform,
    orderNo: o.order_no,
    customerName: o.customer_name,
    phone: o.phone,
    address: o.address,
    price: o.price,
    afterSalesType: o.after_sales_type,
    afterSalesReason: o.after_sales_reason,
    returnLogisticsNo: o.return_logistics_no,
    specialNote: o.special_note,
    model: o.model,
    defective: o.defective,
    deliveryTime: o.delivery_time,
    recorder: o.recorder,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
  }));

  return NextResponse.json({
    success: true,
    orders: ordersCamelCase,
    total: matchedOrders.length,
  });
}
