import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

interface AfterSalesOrder {
  id: string;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
}

export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();
  const searchParams = request.nextUrl.searchParams;

  const keyword = searchParams.get("keyword") || "";

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  if (!keyword) {
    return NextResponse.json({ success: true, data: [] });
  }

  const { data, error } = await supabase
    .from("after_sales_orders")
    .select("id, order_no, customer_name, phone, platform, model, price, defective, address, special_note, after_sales_type, return_logistics_no, after_sales_reason, customer_service_note")
    .or(`order_no.ilike.%${keyword}%,customer_name.ilike.%${keyword}%,phone.ilike.%${keyword}%,return_logistics_no.ilike.%${keyword}%,special_note.ilike.%${keyword}%`)
    .limit(10);

  if (error) {
    console.error("Lookup error:", error);
    return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
  }

  return NextResponse.json({ success: true, orders: data || [] });
}
