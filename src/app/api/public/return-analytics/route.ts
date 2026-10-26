import { NextRequest, NextResponse } from "next/server";
import { queryTable } from "@/storage/database/supabase-client";

// CORS 配置
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// 处理 OPTIONS 预检请求
export async function OPTIONS() {
  return NextResponse.json(null, { headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // 获取时间范围参数
    let startDate = searchParams.get("startDate");
    let endDate = searchParams.get("endDate");
    
    // 支持月份参数 (year + month)
    const year = searchParams.get("year");
    const month = searchParams.get("month");
    
    // 如果传入了year和month，自动计算startDate和endDate
    if (year && month) {
      const yearNum = parseInt(year);
      const monthNum = parseInt(month);
      startDate = `${yearNum}-${String(monthNum).padStart(2, "0")}-01`;
      // 计算该月最后一天
      const lastDay = new Date(yearNum, monthNum, 0).getDate();
      endDate = `${yearNum}-${String(monthNum).padStart(2, "0")}-${lastDay}`;
    }
    
    // 查询所有退货订单
    const orders = await queryTable("return_orders");
    
    if (!orders || orders.length === 0) {
      return NextResponse.json(
        {
          success: true,
          data: {
            total: 0,
            reasons: [],
          },
        },
        { headers: CORS_HEADERS }
      );
    }
    
    // 过滤数据 - 只分析双键盘、双键盘+音箱、礼盒款的型号
    let filteredOrders = (orders || []).filter((order: any) => {
      // 排除空原因
      if (!order.return_reason) return false;
      
      // 只筛选包含"双键盘"或"礼盒款"的型号
      const model = order.model || "";
      if (!model.includes("双键盘") && !model.includes("礼盒款")) return false;
      
      // 按到仓日期筛选
      if (startDate && order.arrival_date && order.arrival_date < startDate) return false;
      if (endDate && order.arrival_date && order.arrival_date > endDate) return false;
      
      return true;
    });
    
    // 统计退货原因
    const reasonCount: Record<string, number> = {};
    let total = 0;
    
    for (const order of filteredOrders) {
      const reason = String(order.return_reason || "未知");
      reasonCount[reason] = (reasonCount[reason] || 0) + 1;
      total++;
    }
    
    // 按数量从多到少排序
    const sortedReasons = Object.entries(reasonCount)
      .map(([reason, count]) => ({
        reason,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100 * 100) / 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);
    
    return NextResponse.json(
      {
        success: true,
        data: {
          total,
          reasons: sortedReasons,
        },
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("[Public Return Analytics] Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal error" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
