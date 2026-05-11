import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

interface SummaryData {
  platform: string;
  monthlySales: number;      // 月销售额
  monthlyReturns: number;   // 月退货金额
  actualSales: number;      // 实际销售额
  quantity: number;         // 数量（双键盘、双键盘+音箱）
  yesterdaySales: number;    // 昨日销售额
  yesterdayReturns: number; // 昨日退货金额
}

// 平台名称映射（用于合并相似平台）
const platformMergeMap: Record<string, string> = {
  // 视频号
  "视频号格势店": "视频号",
  "视频号视感店": "视频号",
  "视频号": "视频号",
  // 得物
  "得物视感": "得物",
  "得物格势": "得物",
  "得物": "得物",
  // 拼多多
  "拼多多视感店": "拼多多",
  "拼多多旗舰店": "拼多多",
  "拼多多": "拼多多",
  // 京东
  "京东pop": "京东",
  "京东自营": "京东",
  "京东": "京东",
  // 抖音
  "抖音": "抖音",
  "抖音企业店": "抖音",
};

// 获取合并后的平台名称
const getMergedPlatform = (platform: string): string => {
  const normalized = platform.trim();
  return platformMergeMap[normalized] || platformMergeMap[normalized.toLowerCase()] || normalized;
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

  // 获取昨日日期
  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, "0")}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;

  // 1. 获取当月销售数据（直接筛选当月数据）
  const { data: salesData, error: salesError } = await supabase
    .from("sales_stats")
    .select("date, platform, total_price, quantity, model")
    .gte("date", currentMonthStart)
    .lte("date", currentMonthEnd);

  if (salesError) {
    console.error("Sales query error:", salesError);
    return NextResponse.json({ success: false, error: "查询销售数据失败" }, { status: 500 });
  }

  // 2. 获取当月退货数据（直接筛选当月数据）
  const { data: returnData, error: returnError } = await supabase
    .from("return_orders")
    .select("date, platform, refund_amount")
    .gte("date", currentMonthStart)
    .lte("date", currentMonthEnd);

  if (returnError) {
    console.error("Return query error:", returnError);
    return NextResponse.json({ success: false, error: "查询退货数据失败" }, { status: 500 });
  }

  // 3. 获取昨日销售数据（直接筛选昨日数据）
  const { data: yesterdaySalesData, error: yesterdaySalesError } = await supabase
    .from("sales_stats")
    .select("date, platform, total_price")
    .eq("date", yesterday);

  if (yesterdaySalesError) {
    console.error("Yesterday sales query error:", yesterdaySalesError);
  }

  // 4. 获取昨日退货数据（直接筛选昨日数据）
  const { data: yesterdayReturnData, error: yesterdayReturnError } = await supabase
    .from("return_orders")
    .select("date, platform, refund_amount")
    .eq("date", yesterday);

  if (yesterdayReturnError) {
    console.error("Yesterday return query error:", yesterdayReturnError);
  }

  // 3. 计算月销售额（按平台，合并相似平台）
  const salesByPlatform: Record<string, { sales: number; quantity: number; originalPlatform: string }> = {};
  
  (salesData || []).forEach((item: Record<string, unknown>) => {
    const platformRaw = (item.platform as string) || "未知";
    const mergedPlatform = getMergedPlatform(platformRaw);
    const totalPrice = parseFloat((item.total_price as string) || "0") || 0;
    const model = (item.model as string) || "";
    const quantity = parseFloat((item.quantity as string) || "0") || 0;

    // 数据已在SQL中筛选过当月，无需再筛选
    if (!salesByPlatform[mergedPlatform]) {
      salesByPlatform[mergedPlatform] = { sales: 0, quantity: 0, originalPlatform: mergedPlatform };
    }
    salesByPlatform[mergedPlatform].sales += totalPrice;

    // 统计双键盘、双键盘+音箱的数量
    const modelUpper = model.toUpperCase();
    if (modelUpper.includes("双键盘")) {
      salesByPlatform[mergedPlatform].quantity += quantity;
    }
  });

  // 4. 计算月退货金额（按平台，合并相似平台）
  const returnsByPlatform: Record<string, { returns: number; originalPlatform: string }> = {};
  
  (returnData || []).forEach((item: Record<string, unknown>) => {
    const platformRaw = (item.platform as string) || "未知";
    const mergedPlatform = getMergedPlatform(platformRaw);
    const refundAmount = parseFloat((item.refund_amount as string) || "0") || 0;

    if (!returnsByPlatform[mergedPlatform]) {
      returnsByPlatform[mergedPlatform] = { returns: 0, originalPlatform: mergedPlatform };
    }
    returnsByPlatform[mergedPlatform].returns += refundAmount;
  });

  // 4.1 计算昨日销售数据（按平台，合并相似平台）
  const yesterdaySalesByPlatform: Record<string, number> = {};
  
  (yesterdaySalesData || []).forEach((item: Record<string, unknown>) => {
    const platformRaw = (item.platform as string) || "未知";
    const mergedPlatform = getMergedPlatform(platformRaw);
    const totalPrice = parseFloat((item.total_price as string) || "0") || 0;

    if (!yesterdaySalesByPlatform[mergedPlatform]) {
      yesterdaySalesByPlatform[mergedPlatform] = 0;
    }
    yesterdaySalesByPlatform[mergedPlatform] += totalPrice;
  });

  // 4.2 计算昨日退货数据（按平台，合并相似平台）
  const yesterdayReturnsByPlatform: Record<string, number> = {};
  
  (yesterdayReturnData || []).forEach((item: Record<string, unknown>) => {
    const platformRaw = (item.platform as string) || "未知";
    const mergedPlatform = getMergedPlatform(platformRaw);
    const refundAmount = parseFloat((item.refund_amount as string) || "0") || 0;

    if (!yesterdayReturnsByPlatform[mergedPlatform]) {
      yesterdayReturnsByPlatform[mergedPlatform] = 0;
    }
    yesterdayReturnsByPlatform[mergedPlatform] += refundAmount;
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
    const yesterdaySales = yesterdaySalesByPlatform[platformKey] || 0;
    const yesterdayReturns = yesterdayReturnsByPlatform[platformKey] || 0;

    // 显示名称直接使用合并后的平台名称
    const displayPlatform = platformKey;

    // 只有当有数据时才添加
    if (monthlySales > 0 || monthlyReturns > 0 || yesterdaySales > 0 || yesterdayReturns > 0) {
      summaryData.push({
        platform: displayPlatform,
        monthlySales,
        monthlyReturns,
        actualSales,
        quantity,
        yesterdaySales,
        yesterdayReturns,
      });
    }
  });

  // 平台排序：指定顺序优先，其他按字母排序
  const platformOrder = ["天猫", "京东", "抖音", "小红书", "视频号", "拼多多", "得物"];
  
  summaryData.sort((a, b) => {
    const aIndex = platformOrder.indexOf(a.platform);
    const bIndex = platformOrder.indexOf(b.platform);
    
    // 如果都在指定顺序中，按顺序排
    if (aIndex !== -1 && bIndex !== -1) {
      return aIndex - bIndex;
    }
    // 如果只有a在指定顺序中，a排前面
    if (aIndex !== -1) {
      return -1;
    }
    // 如果只有b在指定顺序中，b排前面
    if (bIndex !== -1) {
      return 1;
    }
    // 其他按字母排序
    return a.platform.localeCompare(b.platform, 'zh-CN');
  });

  // 计算总计
  const totals = summaryData.reduce(
    (acc, item) => ({
      monthlySales: acc.monthlySales + item.monthlySales,
      monthlyReturns: acc.monthlyReturns + item.monthlyReturns,
      actualSales: acc.actualSales + item.actualSales,
      quantity: acc.quantity + item.quantity,
      yesterdaySales: acc.yesterdaySales + item.yesterdaySales,
      yesterdayReturns: acc.yesterdayReturns + item.yesterdayReturns,
    }),
    { monthlySales: 0, monthlyReturns: 0, actualSales: 0, quantity: 0, yesterdaySales: 0, yesterdayReturns: 0 }
  );

  return NextResponse.json({
    success: true,
    data: summaryData,
    totals,
    dateRange: {
      start: currentMonthStart,
      end: currentMonthEnd,
    },
    yesterday,
  });
}
