import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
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

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  const search = searchParams.get("search") || "";
  const platform = searchParams.get("platform") || "";
  const model = searchParams.get("model") || "";
  const startDate = searchParams.get("startDate") || "";
  const endDate = searchParams.get("endDate") || "";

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

  // 计算统计数据
  const totalQuantity = statList.reduce((sum, s) => sum + (parseFloat(s.quantity || "0") || 0), 0);
  const totalRevenue = statList.reduce((sum, s) => sum + (parseFloat(s.total_price || "0") || 0), 0);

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

  const newStat: Record<string, unknown> = {
    id: uuidv4(),
    date: body.date || null,
    platform: body.platform || null,
    model: body.model || null,
    quantity: body.quantity || null,
    avg_price: body.avg_price || null,
    total_price: body.total_price || null,
    warehouse: body.warehouse || null,
    customer_service_note: body.customer_service_note || null,
    recorder: body.recorder || null,
    user_id: body.user_id || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from("sales_stats")
    .insert(newStat);

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "记录添加成功" });
}
