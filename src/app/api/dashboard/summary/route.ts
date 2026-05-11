import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

interface SummaryData {
  platform: string;
  monthlySales: number;      // 月销售额
  monthlyReturns: number;   // 月退货金额
  actualSales: number;      // 实际销售额
  quantity: number;         // 数量（双键盘、双键盘+音箱）
}

// 统一平台名称（转小写用于匹配）
const normalizePlatform = (platform: string): string => {
  return (platform || "未知").trim().toLowerCase();
};

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  // 获取当月日期范围（使用本地时间）
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const currentMonthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const currentMonthEnd = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  // 1. 获取当月销售数据
  const { data: salesData, error: salesError } = await supabase
    .from("sales_stats")
    .select("date, platform, total_price, quantity, model");

  if (salesError) {
    console.error("Sales query error:", salesError);
    return NextResponse.json({ success: false, error: "查询销售数据失败" }, { status: 500 });
  }

  // 2. 获取当月退货数据
  const { data: returnData, error: returnError } = await supabase
    .from("return_orders")
    .select("date, platform, refund_amount");

  if (returnError) {
    console.error("Return query error:", returnError);
    return NextResponse.json({ success: false, error: "查询退货数据失败" }, { status: 500 });
  }

  // 3. 计算月销售额（按平台，使用小写key存储，保留原始名称）
  const salesByPlatform: Record<string, { sales: number; quantity: number; originalPlatform: string }> = {};
  
  (salesData || []).forEach((item: Record<string, unknown>) => {
    const date = item.date as string | null;
    const platformRaw = (item.platform as string) || "未知";
    const platform = normalizePlatform(platformRaw);
    const totalPrice = parseFloat((item.total_price as string) || "0") || 0;
    const model = (item.model as string) || "";
    const quantity = parseFloat((item.quantity as string) || "0") || 0;

    // 只统计当月数据
    if (date && date >= currentMonthStart && date <= currentMonthEnd) {
      if (!salesByPlatform[platform]) {
        salesByPlatform[platform] = { sales: 0, quantity: 0, originalPlatform: platformRaw };
      }
      salesByPlatform[platform].sales += totalPrice;

      // 统计双键盘、双键盘+音箱的数量
      const modelUpper = model.toUpperCase();
      if (modelUpper.includes("双键盘")) {
        salesByPlatform[platform].quantity += quantity;
      }
    }
  });

  // 4. 计算月退货金额（按平台，使用小写key存储，保留原始名称）
  const returnsByPlatform: Record<string, { returns: number; originalPlatform: string }> = {};
  
  (returnData || []).forEach((item: Record<string, unknown>) => {
    const date = item.date as string | null;
    const platform = normalizePlatform(item.platform as string);
    const refundAmount = parseFloat((item.refund_amount as string) || "0") || 0;

    // 只统计当月数据
    if (date && date >= currentMonthStart && date <= currentMonthEnd) {
      if (!returnsByPlatform[platform]) {
        returnsByPlatform[platform] = { returns: 0, originalPlatform: (item.platform as string) || "未知" };
      }
      returnsByPlatform[platform].returns += refundAmount;
    }
  });

  // 5. 合并数据，计算实际销售额
  const allPlatforms = new Set([
    ...Object.keys(salesByPlatform),
    ...Object.keys(returnsByPlatform),
  ]);

  const summaryData: SummaryData[] = [];
  
  allPlatforms.forEach(platformKey => {
    const salesInfo = salesByPlatform[platformKey];
    const returnsInfo = returnsByPlatform[platformKey];
    
    const monthlySales = salesInfo?.sales || 0;
    const monthlyReturns = returnsInfo?.returns || 0;
    const actualSales = monthlySales - monthlyReturns;
    const quantity = salesInfo?.quantity || 0;

    // 显示名称：优先使用销售数据的原始名称，否则使用退货数据的原始名称
    const displayPlatform = salesInfo?.originalPlatform || returnsInfo?.originalPlatform || platformKey;

    // 只有当有数据时才添加
    if (monthlySales > 0 || monthlyReturns > 0) {
      summaryData.push({
        platform: displayPlatform,
        monthlySales,
        monthlyReturns,
        actualSales,
        quantity,
      });
    }
  });

  // 按平台名称排序
  summaryData.sort((a, b) => a.platform.localeCompare(b.platform, 'zh-CN'));

  // 计算总计
  const totals = summaryData.reduce(
    (acc, item) => ({
      monthlySales: acc.monthlySales + item.monthlySales,
      monthlyReturns: acc.monthlyReturns + item.monthlyReturns,
      actualSales: acc.actualSales + item.actualSales,
      quantity: acc.quantity + item.quantity,
    }),
    { monthlySales: 0, monthlyReturns: 0, actualSales: 0, quantity: 0 }
  );

  return NextResponse.json({
    success: true,
    data: summaryData,
    totals,
    dateRange: {
      start: currentMonthStart,
      end: currentMonthEnd,
    },
  });
}
