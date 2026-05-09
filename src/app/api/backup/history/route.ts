import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { S3Storage } from "coze-coding-dev-sdk";

const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  bucketName: process.env.COZE_BUCKET_NAME,
});

// 获取备份历史
export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ error: "Database not initialized" }, { status: 500 });
  }

  try {
    // 从Supabase获取备份历史
    const { data: history, error } = await supabase
      .from("backup_history")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      console.error("[Backup History] Query error:", error);
      // 如果表不存在，返回空数组
      return NextResponse.json({ 
        success: true, 
        history: [] 
      });
    }

    return NextResponse.json({ 
      success: true, 
      history: history || [] 
    });
  } catch (error) {
    console.error("[Backup History] Error:", error);
    return NextResponse.json({ 
      success: true, 
      history: [] 
    });
  }
}
