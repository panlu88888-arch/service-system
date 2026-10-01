import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

interface ReturnOrder {
  id: string;
  date: string | null;
  refund_date: string | null;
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
  customer_service_note: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const refundStatus = searchParams.get("refundStatus") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  // 使用分页查询获取所有数据（Supabase 默认最多返回 1000 条）
  const PAGE_SIZE = 1000;
  let allOrders: ReturnOrder[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("return_orders")
      .select("*")
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error("Query error:", error);
      return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
    }

    if (!data || data.length === 0) break;
    allOrders = allOrders.concat(data as ReturnOrder[]);

    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  let orderList: ReturnOrder[] = allOrders;

  // 排序逻辑：
  // 1. 按到仓日期排序（有日期的排前面，日期降序）
  // 2. 相同到仓日期的按新增顺序排序（created_at 降序，最新录入的在前）
  orderList.sort((a, b) => {
    const dateA = a.arrival_date || "";
    const dateB = b.arrival_date || "";

    // 都有到仓日期，按日期降序
    if (dateA && dateB) {
      const dateCompare = dateB.localeCompare(dateA);
      if (dateCompare !== 0) return dateCompare;
      // 相同日期，按新增时间降序（最新录入的在前）
      return (b.created_at || "").localeCompare(a.created_at || "");
    }
    // A 有值排前面
    if (dateA) return -1;
    // B 有值排前面
    if (dateB) return 1;
    // 都没有到仓日期，按新增时间降序
    return (b.created_at || "").localeCompare(a.created_at || "");
  });

  // Apply filters
  if (search) {
    const lowerSearch = search.toLowerCase();
    orderList = orderList.filter(
      (o) =>
        o.order_no?.toLowerCase().includes(lowerSearch) ||
        o.customer_name?.toLowerCase().includes(lowerSearch) ||
        o.phone?.includes(search) ||
        o.return_logistics_no?.toLowerCase().includes(lowerSearch)
    );
  }

  if (platform) {
    orderList = orderList.filter((o) => o.platform === platform);
  }

  if (refundStatus) {
    orderList = orderList.filter((o) => o.refund_status === refundStatus);
  }

  // 日期区间筛选：到仓日期或退款日期任一在范围内即可
  if (startDate || endDate) {
    orderList = orderList.filter((o) => {
      // 检查到仓日期是否在范围内
      const arrivalInRange = o.arrival_date && (
        (!startDate || o.arrival_date >= startDate) &&
        (!endDate || o.arrival_date <= endDate)
      );
      // 检查退款日期是否在范围内
      const dateVal = o.date || o.refund_date;
      const refundInRange = dateVal && (
        (!startDate || dateVal >= startDate) &&
        (!endDate || dateVal <= endDate)
      );
      return arrivalInRange || refundInRange;
    });
  }

  return NextResponse.json({
    success: true,
    data: orderList,
    total: orderList.length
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
    date: body.refund_date || body.date || null,
    refund_date: body.refund_date || body.date || null,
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
    after_sales_reason: body.after_sales_reason || null,
    remark: body.remark || null,
    recorder: body.recorder || null,
    customer_service_note: body.customer_service_note || body.customerServiceNote || null,
    user_id: body.user_id || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { error } = await supabase
    .from("return_orders")
    .insert(newOrder);

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单添加成功" });
}

export async function DELETE() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const { error } = await supabase
    .from("return_orders")
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000"); // Delete all

  if (error) {
    console.error("Delete error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "所有订单已删除" });
}
