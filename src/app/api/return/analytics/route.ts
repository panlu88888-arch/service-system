import { NextRequest, NextResponse } from "next/server";
import { queryTable } from "@/storage/database/supabase-client";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // 获取时间范围参数
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    
    // 查询所有退货订单
    const orders = await queryTable("return_orders");
    
    if (!orders || orders.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          total: 0,
          reasons: [],
        },
      });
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
    
    return NextResponse.json({
      success: true,
      data: {
        total,
        reasons: sortedReasons,
      },
    });
  } catch (error) {
    console.error("[Return Analytics] Error:", error);
    return NextResponse.json({ success: false, error: "Internal error" }, { status: 500 });
  }
}
