import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/storage/database/supabase-client";

// POST: 批量删除产品参数
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "请选择要删除的记录" }, { status: 400 });
    }

    const result = await supabase
      .from("product_params")
      .delete()
      .in("id", ids);

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, deletedCount: ids.length });
  } catch (error) {
    console.error("批量删除产品参数错误:", error);
    return NextResponse.json({ error: "服务器错误" }, { status: 500 });
  }
}