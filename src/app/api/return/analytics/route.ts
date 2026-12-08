import { NextRequest, NextResponse } from "next/server";
import { getConfiguredReturnRateMatcher } from "@/lib/return-rate-scope";
import { getReturnReportModelMatcher } from "@/lib/return-report-models";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export async function GET(request: NextRequest) {
  try {
    const startDate = request.nextUrl.searchParams.get("startDate");
    const endDate = request.nextUrl.searchParams.get("endDate");
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error("Database not initialized");

    const configured = request.nextUrl.searchParams.get("scope") === "report"
      ? await getConfiguredReturnRateMatcher(supabase)
      : null;
    if (configured && !configured.scope.erpCodes) {
      return NextResponse.json({ success: true, data: { total: 0, reasons: [] }, scope: configured.scope });
    }
    const matchesModel = configured ? configured.matcher : await getReturnReportModelMatcher(supabase);
    const pageSize = 1000;
    const counts = new Map<string, number>();
    let total = 0;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await supabase.from("return_orders")
        .select("return_reason,model,arrival_date")
        .not("return_reason", "is", null)
        .order("id")
        .range(offset, offset + pageSize - 1);
      if (error) throw error;
      for (const order of data ?? []) {
        if (!order.return_reason || !matchesModel(order.model)) continue;
        if (configured && (startDate || endDate) && !order.arrival_date) continue;
        if (startDate && order.arrival_date && order.arrival_date < startDate) continue;
        if (endDate && order.arrival_date && order.arrival_date > endDate) continue;
        const reason = String(order.return_reason);
        counts.set(reason, (counts.get(reason) ?? 0) + 1);
        total += 1;
      }
      if (!data || data.length < pageSize) break;
    }
    const reasons = [...counts]
      .map(([reason, count]) => ({ reason, count, percentage: Math.round((count / total) * 10000) / 100 }))
      .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason, "zh-CN"));
    return NextResponse.json({ success: true, data: { total, reasons }, ...(configured ? { scope: configured.scope } : {}) });
  } catch (error) {
    console.error("[Return Analytics]", error);
    return NextResponse.json({ success: false, error: "Internal error" }, { status: 500 });
  }
}

