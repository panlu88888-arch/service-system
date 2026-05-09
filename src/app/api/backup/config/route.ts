import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

// 获取备份配置
export async function GET() {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ error: "Database not initialized" }, { status: 500 });
  }

  try {
    const { data, error } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "backup_config")
      .single();

    if (error || !data) {
      return NextResponse.json({ 
        success: true, 
        config: {
          autoBackupEnabled: false,
          backupFrequency: "daily",
          backupTime: "03:00",
          apiKey: "",
          keepBackups: 7,
        }
      });
    }

    return NextResponse.json({ 
      success: true, 
      config: JSON.parse(data.config_value) 
    });
  } catch (error) {
    console.error("[Backup Config] Error:", error);
    return NextResponse.json({ 
      success: true, 
      config: {
        autoBackupEnabled: false,
        backupFrequency: "daily",
        backupTime: "03:00",
        apiKey: "",
        keepBackups: 7,
      }
    });
  }
}

// 保存备份配置
export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ error: "Database not initialized" }, { status: 500 });
  }

  try {
    const body = await request.json();
    const config = {
      autoBackupEnabled: body.autoBackupEnabled || false,
      backupFrequency: body.backupFrequency || "daily",
      backupTime: body.backupTime || "03:00",
      apiKey: body.apiKey || uuidv4(),
      keepBackups: body.keepBackups || 7,
      updatedAt: new Date().toISOString(),
    };

    // 先查询是否存在
    const { data: existing, error: queryError } = await supabase
      .from("system_config")
      .select("id")
      .eq("config_key", "backup_config")
      .single();

    if (queryError && queryError.code !== "PGRST116") {
      // PGRST116 是 "no rows returned" 错误，这是正常的
      console.error("[Backup Config] Query error:", queryError);
      return NextResponse.json({ 
        success: false, 
        message: "Failed to query config" 
      }, { status: 500 });
    }

    let result;
    if (existing) {
      // 更新现有记录
      result = await supabase
        .from("system_config")
        .update({ 
          config_value: JSON.stringify(config),
        })
        .eq("id", existing.id);
    } else {
      // 插入新记录
      result = await supabase
        .from("system_config")
        .insert({ 
          config_key: "backup_config", 
          config_value: JSON.stringify(config),
        });
    }

    if (result?.error) {
      console.error("[Backup Config] Save error:", result.error);
      return NextResponse.json({ 
        success: false, 
        message: "Failed to save config" 
      }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      message: "Backup config saved",
      config,
    });
  } catch (error) {
    console.error("[Backup Config] Error:", error);
    return NextResponse.json({ 
      success: false, 
      message: "Failed to save config" 
    }, { status: 500 });
  }
}
