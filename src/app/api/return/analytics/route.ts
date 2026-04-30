import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const { searchParams } = new URL(request.url);
    
    // 获取时间范围参数
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    
    // 构建查询 - 只分析双键盘、双键盘+音箱的型号
    let query = supabase
      .from("return_orders")
      .select("return_reason, model")
      .neq("return_reason", "")
      .neq("return_reason", null);
    
    // 只筛选包含"双键盘"的型号
    query = query.or('model.ilike.%双键盘%,model.ilike.%双键盘+音箱%');
    
    // 按到仓日期筛选
    if (startDate) {
      query = query.gte("arrival_date", startDate);
    }
    if (endDate) {
      query = query.lte("arrival_date", endDate);
    }
    
    const { data, error } = await query;
    
    if (error) {
      console.error("[Return Analytics] Query error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    
    // 统计退货原因
    const reasonCount: Record<string, number> = {};
    let total = 0;
    
    for (const order of data || []) {
      const reason = order.return_reason || "未知";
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
