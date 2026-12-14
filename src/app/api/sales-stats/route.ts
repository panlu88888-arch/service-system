import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { queryTable } from "@/storage/database/memory-store";
import { v4 as uuidv4 } from "uuid";

interface SalesStat {
  id: string;
  date: string | null;
  platform: string | null;
  model: string | null;
  quantity: string | null;
  avg_price: string | null;
  total_price: string | null;
  warehouse: string | null;
  customer_service_note: string | null;
  recorder: string | null;
  verified: boolean;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

interface GroupedStat {
  date: string;
  platform: string;
  details: SalesStat[];
  totalQuantity: number;
  totalRevenue: number;
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const model = searchParams.get("model") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";
  const groupByDatePlatform = searchParams.get("grouped") === "true";

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const currentMonthStart = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const currentMonthEnd = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  async function readStats(start: string, end: string) {
    const rows: SalesStat[] = [];
    const fetchPageSize = 1000;

    for (let from = 0; ; from += fetchPageSize) {
      let query = supabase!.from("sales_stats").select("*");
      if (start) query = query.gte("date", start);
      if (end) query = query.lte("date", end);

      const { data, error } = await query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + fetchPageSize - 1);
      if (error) throw error;

      rows.push(...(data ?? []) as SalesStat[]);
      if (!data || data.length < fetchPageSize) return rows;
    }
  }

  // 月度汇总始终覆盖本月，即使列表筛选的是其他日期。
  const listCoversMonth = (!startDate || startDate <= currentMonthStart) && (!endDate || endDate >= currentMonthEnd);
  let statList: SalesStat[];
  let monthlyData: SalesStat[];
  try {
    const [rows, monthRows] = await Promise.all([
      readStats(startDate, endDate),
      listCoversMonth ? null : readStats(currentMonthStart, currentMonthEnd),
    ]);
    statList = rows;
    monthlyData = (monthRows ?? rows).filter(({ date }) => date && date >= currentMonthStart && date <= currentMonthEnd);
  } catch (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  // Apply filters
  if (search) {
    const lowerSearch = search.toLowerCase();
    statList = statList.filter(
      (s) =>
        s.platform?.toLowerCase().includes(lowerSearch) ||
        s.model?.toLowerCase().includes(lowerSearch) ||
        s.warehouse?.toLowerCase().includes(lowerSearch) ||
        s.recorder?.toLowerCase().includes(lowerSearch) ||
        s.customer_service_note?.toLowerCase().includes(lowerSearch)
    );
  }

  if (platform) {
    statList = statList.filter((s) => s.platform === platform);
  }

  // 型号筛选（支持多选，逗号分隔）
  const modelsParam = searchParams.get("models") || model;
  if (modelsParam) {
    const modelList = modelsParam.split(",").map((m) => m.trim());
    statList = statList.filter((s) => s.model && modelList.includes(s.model));
  }

  if (startDate) {
    statList = statList.filter((s) => s.date && s.date >= startDate);
  }

  if (endDate) {
    statList = statList.filter((s) => s.date && s.date <= endDate);
  }

  const monthlyTotalQuantity = monthlyData.reduce((sum: number, s: SalesStat) => {
    return sum + (parseFloat(s.quantity || "0") || 0);
  }, 0);
  const monthlyTotalRevenue = monthlyData.reduce((sum: number, s: SalesStat) => {
    return sum + (parseFloat(s.total_price || "0") || 0);
  }, 0);

  // If grouped, group by date + platform
  if (groupByDatePlatform) {
    const groupedMap = new Map<string, GroupedStat>();
    
    statList.forEach((s) => {
      const key = `${s.date || ""}|${s.platform || ""}`;
      if (!groupedMap.has(key)) {
        groupedMap.set(key, {
          date: s.date || "",
          platform: s.platform || "",
          details: [],
          totalQuantity: 0,
          totalRevenue: 0,
        });
      }
      const group = groupedMap.get(key)!;
      group.details.push(s);
      group.totalQuantity += parseFloat(s.quantity || "0") || 0;
      group.totalRevenue += parseFloat(s.total_price || "0") || 0;
    });

    const groupedData = Array.from(groupedMap.values());

    return NextResponse.json({
      success: true,
      data: groupedData,
      total: groupedData.length,
      statistics: {
        totalQuantity: monthlyTotalQuantity,
        totalRevenue: monthlyTotalRevenue,
        recordCount: statList.length,
        groupCount: groupedData.length,
        filteredTotalQuantity: statList.reduce((sum, s) => sum + (parseFloat(s.quantity || "0") || 0), 0),
        filteredTotalRevenue: statList.reduce((sum, s) => sum + (parseFloat(s.total_price || "0") || 0), 0),
      },
    });
  }

  const result = statList.map((s) => ({
    ...s,
    verified: s.verified || false,
  }));

  return NextResponse.json({
    success: true,
    data: result,
    total: result.length,
    statistics: {
      totalQuantity: monthlyTotalQuantity,
      totalRevenue: monthlyTotalRevenue,
      recordCount: statList.length,
    },
  });
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const body = await request.json();

  // Support both single record and batch insert
  const records = Array.isArray(body.details) 
    ? body.details  // Batch insert from new page
    : [body];       // Single record

  const statsToInsert = records
    .filter((r: Record<string, unknown>) => r.model || r.quantity || r.total_price)
    .map((r: Record<string, unknown>) => ({
      id: uuidv4(),
      date: body.date || r.date || null,
      platform: body.platform || r.platform || null,
      model: r.model || null,
      quantity: r.quantity != null ? String(r.quantity) : null,
      avg_price: r.avg_price || r.unitPrice ? String(r.avg_price || r.unitPrice) : null,
      total_price: r.total_price || String(r.totalPrice) || null,
      warehouse: r.warehouse || null,
      customer_service_note: r.customer_service_note || r.note || null,
      recorder: r.recorder || body.recorder || null,
      user_id: r.user_id || body.user_id || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

  if (statsToInsert.length === 0) {
    return NextResponse.json({ success: false, error: "没有有效数据需要保存" }, { status: 400 });
  }

  const { error } = await supabase
    .from("sales_stats")
    .insert(statsToInsert);

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: `成功添加 ${statsToInsert.length} 条记录` });
}
