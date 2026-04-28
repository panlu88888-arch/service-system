import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord } from "@/storage/database/supabase-client";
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
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const afterSalesType = searchParams.get("afterSalesType") || "";
  const recorder = searchParams.get("recorder") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";

  const { data: orders, error } = await queryTable<AfterSalesOrder>("after_sales_orders");

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  let orderList: AfterSalesOrder[] = (orders || []) as AfterSalesOrder[];

  // Apply filters
  if (search) {
    const lowerSearch = search.toLowerCase();
    orderList = orderList.filter(
      (o) =>
        o.order_no?.toLowerCase().includes(lowerSearch) ||
        o.customer_name?.toLowerCase().includes(lowerSearch) ||
        o.phone?.includes(search) ||
        o.recorder?.toLowerCase().includes(lowerSearch)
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

  // Sort by created_at descending
  orderList.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  // Calculate statistics
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const statistics = {
    totalOrders: orderList.length,
    monthlyNew: orderList.filter((o) => o.date?.startsWith(currentMonth)).length,
    refund: orderList.filter((o) => o.after_sales_type === "退货").length,
    exchange: orderList.filter((o) => o.after_sales_type === "换货").length,
    repair: orderList.filter((o) => o.after_sales_type === "维修").length,
    returnCount: orderList.filter((o) => o.after_sales_type === "拒收退回").length,
  };

  // Get unique recorders
  const recorders = [...new Set(orderList.map((o) => o.recorder).filter(Boolean) as string[])];

  // Convert to camelCase for frontend
  const ordersCamelCase = orderList.map((o) => ({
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
    deliveryTime: o.delivery_time,
    recorder: o.recorder,
    defective: o.defective,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
  }));

  return NextResponse.json({
    orders: ordersCamelCase,
    statistics,
    filters: { recorders },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const id = uuidv4();
    const now = new Date().toISOString();

    const order: AfterSalesOrder = {
      id,
      date: body.date || now.split("T")[0],
      platform: body.platform || "",
      order_no: body.orderNo || "",
      customer_name: body.customerName || "",
      phone: body.phone || "",
      address: body.address || "",
      price: body.price || "",
      after_sales_type: body.afterSalesType || "",
      after_sales_reason: body.afterSalesReason || "",
      return_logistics_no: body.returnLogisticsNo || "",
      special_note: body.specialNote || "",
      model: body.model || "",
      delivery_time: body.deliveryTime || "",
      recorder: body.recorder || "",
      defective: body.defective || "无",
      user_id: body.userId || null,
      created_at: now,
      updated_at: now,
    };

    const { error } = await insertRecord("after_sales_orders", order as unknown as Record<string, unknown>);

    if (error) {
      console.error("Insert error:", error);
      return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
    }

    return NextResponse.json({ success: true, order });
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
  }
}
