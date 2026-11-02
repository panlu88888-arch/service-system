import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

interface ReplaceOrder {
  id: string;
  date: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  original_model: string | null;
  replace_model: string | null;
  replace_quantity: string | null;
  replace_reason: string | null;
  special_note: string | null;
  platform: string | null;
  sn_code: string | null;
  customer_service_note: string | null;
  delivery_date: string | null;
  new_logistics_no: string | null;
  after_sales_type: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const afterSalesType = searchParams.get("afterSalesType") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";
  const startDeliveryDate = searchParams.get("startDeliveryDate") || "";
  const endDeliveryDate = searchParams.get("endDeliveryDate") || "";

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  // 使用分页查询获取所有数据，避免 Supabase 1000 条上限
  const allOrders: ReplaceOrder[] = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from("replace_orders")
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, from + pageSize - 1);

    if (error) {
      console.error("Query error:", error);
      return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
    }

    if (!data || data.length === 0) {
      break;
    }

    allOrders.push(...data as ReplaceOrder[]);

    if (data.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  let orderList: ReplaceOrder[] = allOrders;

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

  if (afterSalesType) {
    orderList = orderList.filter((o) => o.after_sales_type === afterSalesType);
  }

  // 按出库日期筛选（优先使用）
  if (startDeliveryDate) {
    orderList = orderList.filter((o) => o.delivery_date && o.delivery_date >= startDeliveryDate);
  }

  if (endDeliveryDate) {
    orderList = orderList.filter((o) => o.delivery_date && o.delivery_date <= endDeliveryDate);
  }

  // 按日期筛选（备用）
  if (!startDeliveryDate && startDate) {
    orderList = orderList.filter((o) => o.date && o.date >= startDate);
  }

  if (!endDeliveryDate && endDate) {
    orderList = orderList.filter((o) => o.date && o.date <= endDate);
  }

  // 按出库日期排序：没有出库日期的在最上面，其他的按出库日期降序（最近的在前）
  orderList.sort((a, b) => {
    if (!a.delivery_date && !b.delivery_date) return 0;
    if (!a.delivery_date) return -1;
    if (!b.delivery_date) return 1;
    return b.delivery_date.localeCompare(a.delivery_date);
  });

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
    date: body.date || null,
    order_no: body.order_no || null,
    customer_name: body.customer_name || null,
    phone: body.phone || null,
    address: body.address || null,
    price: body.price || null,
    model: body.model || null,
    original_model: body.original_model || null,
    replace_model: body.replace_model || null,
    replace_quantity: body.replace_quantity || null,
    replace_reason: body.replace_reason || null,
    replace_status: body.replace_status || null,
    after_sales_type: body.after_sales_type || null,
    new_logistics_no: body.new_logistics_no || null,
    old_logistics_no: body.old_logistics_no || null,
    delivery_date: body.delivery_date || null,
    special_note: body.special_note || null,
    customer_service_note: body.customer_service_note || null,
    platform: body.platform || null,
    sn_code: body.sn_code || body.snCode || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { error } = await supabase
    .from("replace_orders")
    .insert(newOrder);

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单添加成功" });
}
