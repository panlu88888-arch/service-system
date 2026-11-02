import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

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
  delivery_time: string | null;
  recorder: string | null;
  defective: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const afterSalesType = searchParams.get("afterSalesType") || "";
  const recorder = searchParams.get("recorder") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  // 使用分页查询获取所有数据，避免 Supabase 1000 条上限
  const allOrders: AfterSalesOrder[] = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from("after_sales_orders")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      console.error("Query error:", error);
      return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
    }

    if (!data || data.length === 0) {
      break;
    }

    allOrders.push(...data as AfterSalesOrder[]);

    if (data.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  let orderList: AfterSalesOrder[] = allOrders;

  // 计算当年1月1日的日期
  const currentYear = new Date().getFullYear();
  const startOfYear = `${currentYear}-01-01`;

  // 统计：基于当年所有订单（不受筛选条件影响）
  const yearOrders = allOrders.filter((o) => {
    if (!o.date) return false;
    return o.date >= startOfYear;
  });

  const statistics = {
    totalOrders: yearOrders.length,
    exchange: yearOrders.filter((o) => o.after_sales_type === "换货").length,
    repair: yearOrders.filter((o) => o.after_sales_type === "维修").length,
    returnCount: yearOrders.filter((o) => o.after_sales_type === "召回").length,
    returnOrderCount: yearOrders.filter((o) => o.after_sales_type === "退货").length,
  };

  // Apply filters
  if (search) {
    const lowerSearch = search.toLowerCase();
    orderList = orderList.filter(
      (o) =>
        o.order_no?.toLowerCase().includes(lowerSearch) ||
        o.customer_name?.toLowerCase().includes(lowerSearch) ||
        o.phone?.includes(search) ||
        o.recorder?.toLowerCase().includes(lowerSearch) ||
        o.return_logistics_no?.toLowerCase().includes(lowerSearch)
    );
  }

  if (platform) {
    orderList = orderList.filter((o) => o.platform === platform);
  }

  if (afterSalesType) {
    orderList = orderList.filter((o) => o.after_sales_type === afterSalesType);
  }

  if (recorder) {
    orderList = orderList.filter((o) => o.recorder === recorder);
  }

  if (startDate) {
    orderList = orderList.filter((o) => o.date && o.date >= startDate);
  }

  if (endDate) {
    orderList = orderList.filter((o) => o.date && o.date <= endDate);
  }

  return NextResponse.json({
    success: true,
    data: orderList,
    total: orderList.length,
    statistics,
  });
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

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
    after_sales_type: body.after_sales_type || null,
    after_sales_reason: body.after_sales_reason || null,
    return_logistics_no: body.return_logistics_no || null,
    special_note: body.special_note || null,
    model: body.model || null,
    delivery_time: body.delivery_time || null,
    recorder: body.recorder || null,
    defective: body.defective || null,
    customer_service_note: body.customer_service_note || null,
    user_id: body.user_id || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { error } = await supabase
    .from("after_sales_orders")
    .insert(newOrder);

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单添加成功" });
}
