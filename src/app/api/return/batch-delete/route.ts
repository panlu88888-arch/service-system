import { NextRequest, NextResponse } from "next/server";
import { deleteRecord } from "@/storage/database/memory-store";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: "请提供要删除的订单ID列表" }, { status: 400 });
    }

    let deletedCount = 0;
    for (const id of ids) {
      const { error } = await deleteRecord("return_orders", { id });
      if (!error) {
        deletedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      deleted: deletedCount,
      total: ids.length,
    });
  } catch (error) {
    console.error("Batch delete error:", error);
    return NextResponse.json({ success: false, error: "批量删除失败" }, { status: 500 });
  }
}
