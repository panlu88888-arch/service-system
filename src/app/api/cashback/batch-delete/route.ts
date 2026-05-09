import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { deleteRecord } from "@/storage/database/memory-store";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "请选择要删除的记录" }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    
    if (supabase) {
      const { error } = await supabase.from("cashback_orders").delete().in("id", ids);

      if (error) throw error;

      return NextResponse.json({ message: `成功删除 ${ids.length} 条记录` });
    } else {
      let successCount = 0;
      for (const id of ids) {
        const { success, error } = await deleteRecord("cashback_orders", { id });
        if (success && !error) {
          successCount++;
        }
      }

      return NextResponse.json({ message: `成功删除 ${successCount} 条记录` });
    }
  } catch (error: any) {
    console.error("[CashbackOrders BATCH DELETE] Error:", error);
    return NextResponse.json({ error: error.message || "批量删除失败" }, { status: 500 });
  }
}
