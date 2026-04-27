import { NextRequest, NextResponse } from "next/server";
import { queryTable, insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

interface ReplaceOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  model: string | null;
  after_sales_type: string | null;
  after_sales_reason: string | null;
  delivery_no: string | null;
  delivery_date: string | null;
  special_note: string | null;
  recorder: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const afterSalesType = searchParams.get("afterSalesType") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";

  const { data: orders, error } = await queryTable<ReplaceOrder>("replace_orders");

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  let orderList: ReplaceOrder[] = (orders || []) as ReplaceOrder[];

  // 应用搜索筛选
  if (search) {
    const lowerSearch = search.toLowerCase();
    orderList = orderList.filter(
      (o) =>
        o.order_no?.toLowerCase().includes(lowerSearch) ||
        o.customer_name?.toLowerCase().includes(lowerSearch) ||
        o.phone?.includes(search) ||
        o.delivery_no?.toLowerCase().includes(lowerSearch) ||
        o.address?.toLowerCase().includes(lowerSearch)
    );
  }

  if (platform) {
    orderList = orderList.filter((o) => o.platform === platform);
  }

  if (afterSalesType) {
    orderList = orderList.filter((o) => o.after_sales_type === afterSalesType);
  }

  if (startDate) {
    orderList = orderList.filter((o) => o.date && o.date >= startDate);
  }

  if (endDate) {
    orderList = orderList.filter((o) => o.date && o.date <= endDate);
  }

  // Sort by date descending
  orderList.sort((a, b) => {
    const dateA = a.date || a.created_at;
    const dateB = b.date || b.created_at;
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
    model: order.model,
    afterSalesType: order.after_sales_type,
    afterSalesReason: order.after_sales_reason,
    deliveryNo: order.delivery_no,
    deliveryDate: order.delivery_date,
    specialNote: order.special_note,
    recorder: order.recorder,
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
      model: body.model || "",
      after_sales_type: body.afterSalesType || "",
      after_sales_reason: body.afterSalesReason || "",
      delivery_no: body.deliveryNo || "",
      delivery_date: body.deliveryDate || null,
      special_note: body.specialNote || "",
      recorder: body.recorder || "",
      created_at: now,
      updated_at: now,
    };

    const { error } = await insertRecord("replace_orders", order);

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
