import { NextRequest, NextResponse } from "next/server";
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
    // 只统计型号包含"双键盘"的订单
    // 匹配模式：XX双键盘、XX双键盘+XX音箱

    // 1. 从退货订单获取各平台退货数量（只统计双键盘型号，按日期范围筛选）
    const { data: returnOrders, error: returnError } = await supabase
      .from("return_orders")
      .select("platform, model, date")
      .ilike('model', '%双键盘%')
      .gte('date', startDate)
      .lte('date', endDate);

    if (returnError) {
      console.error("Return orders query error:", returnError);
      return NextResponse.json({ success: false, error: returnError.message }, { status: 500 });
    }

    // 2. 从售后订单获取各平台退货数量（售后类型为"退货"的记录，只统计双键盘型号）
    const { data: afterSalesReturns, error: afterSalesError } = await supabase
      .from("after_sales_orders")
      .select("platform, model, date, after_sales_type")
      .eq('after_sales_type', '退货')
      .ilike('model', '%双键盘%')
      .gte('date', startDate)
      .lte('date', endDate);

    if (afterSalesError) {
      console.error("After sales orders query error:", afterSalesError);
      // 不阻塞，继续执行
    }

    // 3. 从销售订单管理获取各平台销售数量（只统计双键盘型号，按日期范围筛选）
    const { data: salesOrders, error: salesError } = await supabase
      .from("sales_stats")
      .select("platform, model, quantity, date")
      .ilike('model', '%双键盘%')
      .gte('date', startDate)
      .lte('date', endDate);

    if (salesError) {
      console.error("Sales stats query error:", salesError);
      return NextResponse.json({ success: false, error: salesError.message }, { status: 500 });
    }

    // 4. 统计退货数量（按合并后的平台）- 合并退货订单表和售后订单表
    const returnCountMap: Record<string, number> = {};
    
    // 退货订单表的数据
    for (const order of returnOrders || []) {
      const mergedPlatform = getMergedPlatform(order.platform);
      returnCountMap[mergedPlatform] = (returnCountMap[mergedPlatform] || 0) + 1;
    }
    
    // 售后订单表（售后类型为"退货"）的数据
    for (const order of afterSalesReturns || []) {
      const mergedPlatform = getMergedPlatform(order.platform);
      returnCountMap[mergedPlatform] = (returnCountMap[mergedPlatform] || 0) + 1;
    }

    // 统计销售数量（按合并后的平台）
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
    });
  } catch (error) {
    console.error("Return rate summary error:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
