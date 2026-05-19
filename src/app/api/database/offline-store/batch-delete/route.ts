import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 批量删除门店
export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ 
        success: false, 
        error: "数据库未配置" 
      }, { status: 500 });
    }

    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ 
        success: false, 
        error: "请选择要删除的门店" 
      }, { status: 400 });
    }

    const { error } = await supabase
      .from("offline_stores")
      .delete()
      .in("id", ids);

    if (error) {
      console.error("批量删除门店失败:", error);
      return NextResponse.json({ 
        success: false, 
        error: error.message 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true,
      deletedCount: ids.length 
    });
  } catch (error) {
    console.error("批量删除门店异常:", error);
    return NextResponse.json({ 
      success: false, 
      error: "服务器错误" 
    }, { status: 500 });
  }
}
