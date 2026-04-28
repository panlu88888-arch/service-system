import { NextRequest, NextResponse } from "next/server";
import { deleteRecord } from "@/storage/database/supabase-client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: "请提供要删除的订单ID列表" }, { status: 400 });
    }

    let deleted = 0;
    const errors: string[] = [];

    // 批量删除
    for (const id of ids) {
      const { success, error } = await deleteRecord("return_orders", { id });
      if (success && !error) {
        deleted++;
      } else {
        if (errors.length < 5) {
          errors.push(`ID ${id}: 删除失败`);
        }
      }
    }

    return NextResponse.json({
      success: true,
      deleted,
      total: ids.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Batch delete error:", error);
    return NextResponse.json({ success: false, error: "批量删除失败" }, { status: 500 });
  }
}
