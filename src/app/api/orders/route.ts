import { NextRequest, NextResponse } from "next/server";
import { orderStore } from "@/lib/store";
import { Order, FilterParams, Statistics } from "@/types/order";
import { v4 as uuidv4 } from "uuid";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const afterSalesType = searchParams.get("afterSalesType") || "";
  const recorder = searchParams.get("recorder") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";

  let orders = orderStore.getAll();

  // Apply filters
  if (search) {
    const lowerSearch = search.toLowerCase();
    orders = orders.filter(
      (o) =>
        o.orderNo.toLowerCase().includes(lowerSearch) ||
        o.customerName.toLowerCase().includes(lowerSearch) ||
        o.phone.includes(lowerSearch) ||
        o.recorder.toLowerCase().includes(lowerSearch)
    );
  }

  if (platform) {
    orders = orders.filter((o) => o.platform === platform);
  }

  if (afterSalesType) {
    orders = orders.filter((o) => o.afterSalesType === afterSalesType);
  }

  if (recorder) {
    orders = orders.filter((o) => o.recorder === recorder);
  }

  if (startDate) {
    orders = orders.filter((o) => o.date >= startDate);
  }

  if (endDate) {
    orders = orders.filter((o) => o.date <= endDate);
  }

  // Sort by date descending
  orders.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Calculate statistics
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const statistics: Statistics = {
    totalOrders: orders.length,
    monthlyNew: orders.filter((o) => o.date.startsWith(currentMonth)).length,
    refund: orders.filter((o) => o.afterSalesType === "退货").length,
    exchange: orders.filter((o) => o.afterSalesType === "换货").length,
    repair: orders.filter((o) => o.afterSalesType === "维修").length,
  };

  // Get unique values for filters
  const uniqueRecorders = [...new Set(orders.map((o) => o.recorder).filter(Boolean))];

  return NextResponse.json({
    orders,
    statistics,
    filters: {
      recorders: uniqueRecorders,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const now = new Date().toISOString();

    const order: Order = {
      id: body.id || uuidv4(),
      date: body.date || now.split("T")[0],
      platform: body.platform || "",
      orderNo: body.orderNo || "",
      customerName: body.customerName || "",
      phone: body.phone || "",
      address: body.address || "",
      price: body.price || "",
      afterSalesType: body.afterSalesType || "",
      afterSalesReason: body.afterSalesReason || "",
      returnLogisticsNo: body.returnLogisticsNo || "",
      specialNote: body.specialNote || "",
      model: body.model || "",
      defective: body.defective || "",
      customerServiceNote: body.customerServiceNote || "",
      deliveryTime: body.deliveryTime || "",
      recorder: body.recorder || "",
      createdAt: now,
      updatedAt: now,
    };

    orderStore.add(order);
    return NextResponse.json({ success: true, order });
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request body" }, { status: 400 });
  }
}
