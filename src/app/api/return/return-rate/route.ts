import { NextRequest, NextResponse } from "next/server";
import { getReturnReportModelMatcher } from "@/lib/return-report-models";
import { getConfiguredReturnRateMatcher } from "@/lib/return-rate-scope";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 平台合并映射
const platformMergeMap: Record<string, string> = {
  '京东POP': '京东',
  '京东自营': '京东',
  '京东pop': '京东',
  '抖音': '抖音',
  '抖音企业店': '抖音',
  '天猫': '天猫',
  '拼多多视感店': '拼多多',
  '拼多多旗舰店': '拼多多',
  '拼多多格势店': '拼多多',
  '小红书': '小红书',
  '视频号格势店': '视频号',
  '视频号视感店': '视频号',
  '得物视感': '得物',
  '得物格势': '得物',
  'B站': 'B站',
  '快手': '快手',
  '荣耀': '荣耀',
  '有品': '有品',
  '微信商店': '微信商店',
  '闲鱼': '闲鱼',
};

// 优先排序的平台
const priorityPlatforms = ['天猫', '京东', '抖音', '小红书', '视频号', '拼多多', '得物'];

function getMergedPlatform(platform: string | null): string {
  if (!platform) return '未知';
  const merged = platformMergeMap[platform];
  return merged || platform;
}

// 获取当月日期范围
function getMonthDateRange() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const endDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { startDate, endDate };
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  // 获取日期范围参数，默认当月
  const defaultRange = getMonthDateRange();
  const startDate = searchParams.get("startDate") || defaultRange.startDate;
  const endDate = searchParams.get("endDate") || defaultRange.endDate;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  try {
    // The report page opts into its saved scope. Existing callers keep their established scope.
    const configured = searchParams.get("scope") === "report" ? await getConfiguredReturnRateMatcher(supabase) : null;
    if (configured && !configured.scope.erpCodes) {
      return NextResponse.json({
        success: true,
        data: [],
        totals: { salesCount: 0, returnCount: 0, returnRate: '0.00%' },
        dateRange: { startDate, endDate },
        scope: configured.scope,
      });
    }
    const matchesModel = configured ? configured.matcher : await getReturnReportModelMatcher(supabase);

    // 1. 从退货订单获取各平台退货数量（按到仓日期筛选，然后在代码中过滤型号）
    // 注：退货订单表的订单天然就是退货类型，无需验证after_sales_type
    // 使用分页查询获取所有数据，避免 Supabase 1000 条上限
    const allReturnOrders: any[] = [];
    let from = 0;
    const pageSize = 1000;

    while (true) {
      const { data, error: returnError } = await supabase
        .from("return_orders")
        .select("platform, model, arrival_date, date")
        .gte('arrival_date', startDate)
        .lte('arrival_date', endDate)
        .order("id")
        .range(from, from + pageSize - 1);

      if (returnError) {
        console.error("Return orders query error:", returnError);
        return NextResponse.json({ success: false, error: returnError.message }, { status: 500 });
      }

      if (!data || data.length === 0) {
        break;
      }

      allReturnOrders.push(...data);

      if (data.length < pageSize) {
        break;
      }

      from += pageSize;
    }

    const returnOrders = allReturnOrders.filter(order => matchesModel(order.model));

    // 统计退货订单中的型号分布
    const modelCount: Record<string, number> = {};
    for (const order of returnOrders || []) {
      const m = order.model || '未知';
      modelCount[m] = (modelCount[m] || 0) + 1;
    }
    console.error("return-orders model distribution:", modelCount);

    // 2. 从销售订单管理获取各平台在当前统计范围内的销量
    // 使用分页查询获取所有数据，避免 Supabase 1000 条上限
    const allSalesOrders: any[] = [];
    from = 0;

    while (true) {
      const { data, error: salesError } = await supabase
        .from("sales_stats")
        .select("platform, model, quantity, date")
        .gte('date', startDate)
        .lte('date', endDate)
        .order("id")
        .range(from, from + pageSize - 1);

      if (salesError) {
        console.error("Sales stats query error:", salesError);
        return NextResponse.json({ success: false, error: salesError.message }, { status: 500 });
      }

      if (!data || data.length === 0) {
        break;
      }

      allSalesOrders.push(...data);

      if (data.length < pageSize) {
        break;
      }

      from += pageSize;
    }

    const salesOrders = allSalesOrders.filter(order => matchesModel(order.model));

    // 3. 统计退货数量（按合并后的平台）- 仅从退货订单表获取
    const returnCountMap: Record<string, number> = {};
    
    // 已按当前统计范围筛选的退货记录
    for (const order of returnOrders || []) {
      const mergedPlatform = getMergedPlatform(order.platform);
      returnCountMap[mergedPlatform] = (returnCountMap[mergedPlatform] || 0) + 1;
    }

    // 4. 统计销售数量（按合并后的平台）
    const salesCountMap: Record<string, number> = {};
    for (const order of salesOrders || []) {
      const mergedPlatform = getMergedPlatform(order.platform);
      const qty = parseInt(order.quantity) || 0;
      salesCountMap[mergedPlatform] = (salesCountMap[mergedPlatform] || 0) + qty;
    }

    // 合并所有平台
    const allPlatforms = new Set([...Object.keys(returnCountMap), ...Object.keys(salesCountMap)]);

    // 构建结果数据
    const data: Array<{
      platform: string;
      salesCount: number;
      returnCount: number;
      returnRate: string;
    }> = [];

    for (const platform of allPlatforms) {
      const salesCount = salesCountMap[platform] || 0;
      const returnCount = returnCountMap[platform] || 0;
      const returnRate = salesCount > 0 ? ((returnCount / salesCount) * 100).toFixed(2) + '%' : '0.00%';

      data.push({
        platform,
        salesCount,
        returnCount,
        returnRate,
      });
    }

    // 按优先顺序排序，其他平台按字母排序
    const priorityData = data.filter(item => priorityPlatforms.includes(item.platform));
    const otherData = data.filter(item => !priorityPlatforms.includes(item.platform))
      .sort((a, b) => a.platform.localeCompare(b.platform));

    const sortedData = [...priorityData, ...otherData];

    // 计算合计
    const totals = {
      salesCount: sortedData.reduce((sum, item) => sum + item.salesCount, 0),
      returnCount: sortedData.reduce((sum, item) => sum + item.returnCount, 0),
      returnRate: '0.00%',
    };

    if (totals.salesCount > 0) {
      totals.returnRate = ((totals.returnCount / totals.salesCount) * 100).toFixed(2) + '%';
    }

    return NextResponse.json({
      success: true,
      data: sortedData,
      totals,
      dateRange: { startDate, endDate },
      ...(configured ? { scope: configured.scope } : {}),
    });
  } catch (error) {
    console.error("Return rate summary error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}

