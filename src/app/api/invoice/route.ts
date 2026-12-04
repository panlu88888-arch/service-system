import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

interface InvoiceOrder {
  id: string;
  date: string | null;           // 登记日期
  platform: string | null;        // 平台
  order_no: string | null;        // 订单号
  model: string | null;            // 型号
  invoice_amount: string | null;  // 开票金额
  invoice_info: string | null;     // 开票信息
  email: string | null;           // 邮箱号
  invoice_date: string | null;     // 开票日期
  customer_service_note: string | null; // 客服备注
  recorder: string | null;         // 录入员
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";
  const page = parseInt(searchParams.get("page") || "1");
  const pageSize = parseInt(searchParams.get("pageSize") || "20");

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  // 使用分页查询获取所有数据，避免 Supabase 1000 条上限
  const allOrders: InvoiceOrder[] = [];
  let from = 0;
  const fetchPageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from("invoice_orders")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false }).order("id")
      .range(from, from + fetchPageSize - 1);

    if (error) {
      console.error("Query error:", error);
      return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
    }

    if (!data || data.length === 0) {
      break;
    }

    allOrders.push(...data as InvoiceOrder[]);

    if (data.length < fetchPageSize) {
      break;
    }

    from += fetchPageSize;
  }

  let orderList: InvoiceOrder[] = allOrders;

  // Apply filters
  if (search) {
    const lowerSearch = search.toLowerCase();
    orderList = orderList.filter(
      (o) =>
        o.order_no?.toLowerCase().includes(lowerSearch) ||
        o.model?.toLowerCase().includes(lowerSearch) ||
        o.invoice_info?.toLowerCase().includes(lowerSearch) ||
        o.email?.toLowerCase().includes(lowerSearch) ||
        o.recorder?.toLowerCase().includes(lowerSearch)
    );
  }

  if (platform) {
    orderList = orderList.filter((o) => o.platform === platform);
  }

  if (startDate) {
    orderList = orderList.filter((o) => o.date && o.date >= startDate);
  }

  if (endDate) {
    orderList = orderList.filter((o) => o.date && o.date <= endDate);
  }

  // Calculate statistics
  const totalAmount = orderList.reduce((sum, o) => sum + (parseFloat(o.invoice_amount || "0") || 0), 0);

  // Pagination
  const total = orderList.length;
  const paginatedOrders = orderList.slice((page - 1) * pageSize, page * pageSize);

  // Format response
  const data = paginatedOrders.map((o) => ({
    id: o.id,
    date: o.date,
    platform: o.platform,
    orderNo: o.order_no,
    model: o.model,
    invoiceAmount: o.invoice_amount,
    invoiceInfo: o.invoice_info,
    email: o.email,
    invoiceDate: o.invoice_date,
    customerServiceNote: o.customer_service_note,
    recorder: o.recorder,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
  }));

  return NextResponse.json({
    success: true,
    data,
    total,
    page,
    pageSize,
    statistics: {
      totalOrders: total,
      totalAmount: totalAmount.toFixed(2),
    },
  });
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const body = await request.json();

  const newOrder = {
    id: uuidv4(),
    date: body.date || null,
    platform: body.platform || null,
    order_no: body.orderNo || null,
    model: body.model || null,
    invoice_amount: body.invoiceAmount || null,
    invoice_info: body.invoiceInfo || null,
    email: body.email || null,
    invoice_date: body.invoiceDate || null,
    customer_service_note: body.customerServiceNote || null,
    recorder: body.recorder || null,
    user_id: body.userId || null,
  };

  const { data, error } = await supabase
    .from("invoice_orders")
    .insert([newOrder])
    .select()
    .single();

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: "新增失败" }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    data: {
      id: data.id,
      date: data.date,
      platform: data.platform,
      orderNo: data.order_no,
      model: data.model,
      invoiceAmount: data.invoice_amount,
      invoiceInfo: data.invoice_info,
      email: data.email,
      invoiceDate: data.invoice_date,
      customerServiceNote: data.customer_service_note,
      recorder: data.recorder,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    },
  });
}
