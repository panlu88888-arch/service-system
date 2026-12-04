import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import { findShippingOrderGroups } from "@/lib/after-sales-shipping-db";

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

  const focusId = searchParams.get("focusId")?.trim();
  if (focusId && !/^[a-zA-Z0-9_-]{1,36}$/.test(focusId)) return NextResponse.json({ success: false, error: "售后订单 ID 无效" }, { status: 400 });
  const exactOrderNo = searchParams.get("exactOrderNo")?.trim();
  if (exactOrderNo) {
    if (exactOrderNo.length > 200) return NextResponse.json({ success: false, error: "订单号过长" }, { status: 400 });
    const { data, error } = await supabase.from("after_sales_orders").select("order_no").eq("order_no", exactOrderNo).limit(1);
    if (error) return NextResponse.json({ success: false, error: "订单查询失败" }, { status: 500 });
    return NextResponse.json({ success: true, data: data || [] }, { headers: { "Cache-Control": "private, no-store" } });
  }

  // 列表页只传输当前页；未指定分页的内部调用继续使用原有返回格式。
  const requestedPage = Number(searchParams.get("page"));
  const requestedSize = Number(searchParams.get("pageSize"));
  const paging = Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 10000;
  const pageSizeForList = [10, 20, 50, 100].includes(requestedSize) ? requestedSize : 10;
  const pageStart = paging ? (requestedPage - 1) * pageSizeForList : 0;
  if (paging && !search) {
    const startOfYear = `${new Date().getFullYear()}-01-01`;
    let list = supabase.from("after_sales_orders").select("*", { count: "exact" })
      .order("date", { ascending: false }).order("created_at", { ascending: false }).order("id");
    if (focusId) list = list.eq("id", focusId);
    if (platform) list = list.eq("platform", platform);
    if (afterSalesType) list = list.eq("after_sales_type", afterSalesType);
    if (recorder) list = list.eq("recorder", recorder);
    if (startDate) list = list.gte("date", startDate);
    if (endDate) list = list.lte("date", endDate);

    const countYear = (type?: string) => {
      const query = supabase.from("after_sales_orders")
        .select("id", { count: "exact", head: true }).gte("date", startOfYear);
      return type ? query.eq("after_sales_type", type) : query;
    };
    const [rows, totalOrders, exchange, repair, returnCount, returnOrderCount] = await Promise.all([
      list.range(pageStart, pageStart + pageSizeForList - 1),
      countYear(), countYear("换货"), countYear("维修"), countYear("召回"), countYear("退货"),
    ]);
    const error = [totalOrders, exchange, repair, returnCount, returnOrderCount, rows]
      .find((result) => result.error)?.error;
    // PostgREST can return 416 when the requested page was removed by a concurrent deletion.
    if (error && !(rows.status === 416 && rows.error === error && rows.count !== null)) {
      console.error("After-sales list query failed:", error.code);
      return NextResponse.json({ success: false, error: "售后订单查询失败，请重试" }, { status: 500 });
    }
    return NextResponse.json({
      success: true,
      data: rows.data ?? [],
      total: rows.count ?? 0,
      statistics: {
        totalOrders: totalOrders.count ?? 0, exchange: exchange.count ?? 0, repair: repair.count ?? 0,
        returnCount: returnCount.count ?? 0, returnOrderCount: returnOrderCount.count ?? 0,
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  }

  // 旧式内部调用和关键字筛选保留原来的匹配规则，分页请求仍只返回当前页。
  const allOrders: AfterSalesOrder[] = [];
  let from = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from("after_sales_orders")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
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
    data: paging ? orderList.slice(pageStart, pageStart + pageSizeForList) : orderList,
    total: orderList.length,
    statistics,
  }, { headers: { "Cache-Control": "private, no-store" } });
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

  if (body.shipping_source) {
    const { shop, orderNo } = body.shipping_source;
    if (typeof shop !== 'string' || typeof orderNo !== 'string' || !shop.trim() || !orderNo.trim() || shop.length > 200 || orderNo.length > 200 || body.order_no !== orderNo) {
      return NextResponse.json({ success: false, error: '旺店通来源订单信息无效，请重新查询' }, { status: 400 });
    }
    try {
      const groups = await findShippingOrderGroups(orderNo, shop);
      if (groups.length !== 1) return NextResponse.json({ success: false, error: '来源订单已不存在，请重新查询' }, { status: 409 });
      newOrder.shipping_source_shop = shop;
      newOrder.shipping_source_order_no = orderNo;
      newOrder.shipping_items = groups[0].items;
    } catch {
      return NextResponse.json({ success: false, error: '读取来源订单失败，请稍后重试' }, { status: 503 });
    }
  }
  const { error } = await supabase.from("after_sales_orders").insert(newOrder);

  if (error) {
    if (body.shipping_source && error.code === "23505") return NextResponse.json({ success: false, error: "该店铺的旺店通订单已建立售后记录，请编辑原记录。" }, { status: 409 });
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单添加成功" });
}
