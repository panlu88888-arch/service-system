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

  const { data: stats, error } = await supabase
    .from("sales_stats")
    .select("*")
    .order("date", { ascending: false });

  if (error) {
    console.error("Query error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  let statList: SalesStat[] = (stats || []) as SalesStat[];

  // Also get data from memory store (for imported data)
  const { data: memoryStats } = await queryTable<SalesStat>("sales_stats");
  if (memoryStats && memoryStats.length > 0) {
    // Merge memory store data with Supabase data, avoiding duplicates by ID
    const existingIds = new Set(statList.map(s => s.id));
    const newFromMemory = memoryStats.filter(s => !existingIds.has(s.id));
    statList = [...statList, ...newFromMemory];
    // Sort by date descending
    statList.sort((a, b) => {
      const dateA = a.date || "";
      const dateB = b.date || "";
      return dateB.localeCompare(dateA);
    });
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

  if (model) {
    statList = statList.filter((s) => s.model === model);
  }

  if (startDate) {
    statList = statList.filter((s) => s.date && s.date >= startDate);
  }

  if (endDate) {
    statList = statList.filter((s) => s.date && s.date <= endDate);
  }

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
    
    // Calculate overall statistics - only count models containing "双键盘"
    const totalQuantity = statList.reduce((sum, s) => {
      const modelName = s.model || "";
      if (modelName.includes("双键盘")) {
        return sum + (parseFloat(s.quantity || "0") || 0);
      }
      return sum;
    }, 0);
    const totalRevenue = statList.reduce((sum, s) => {
      const modelName = s.model || "";
      if (modelName.includes("双键盘")) {
        return sum + (parseFloat(s.total_price || "0") || 0);
      }
      return sum;
    }, 0);

    return NextResponse.json({
      success: true,
      data: groupedData,
      total: groupedData.length,
      statistics: {
        totalQuantity,
        totalRevenue,
        recordCount: statList.length,
        groupCount: groupedData.length,
      },
    });
  }

  // 计算统计数据 - 只统计包含"双键盘"的型号
  const totalQuantity = statList.reduce((sum, s) => {
    const modelName = s.model || "";
    if (modelName.includes("双键盘")) {
      return sum + (parseFloat(s.quantity || "0") || 0);
    }
    return sum;
  }, 0);
  const totalRevenue = statList.reduce((sum, s) => {
    const modelName = s.model || "";
    if (modelName.includes("双键盘")) {
      return sum + (parseFloat(s.total_price || "0") || 0);
    }
    return sum;
  }, 0);

  return NextResponse.json({
    success: true,
    data: statList,
    total: statList.length,
    statistics: {
      totalQuantity,
      totalRevenue,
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
