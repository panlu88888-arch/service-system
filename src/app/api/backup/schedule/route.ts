import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { startScheduledBackup, getBackupConfig, BackupConfig } from "@/lib/backup-scheduler";

// 获取备份配置
export async function GET() {
  try {
    const supabase = getSupabaseClient();
    
    // 从数据库获取配置
    const { data, error } = await supabase
      .from("system_config")
      .select("*")
      .eq("config_key", "backup_config")
      .single();

    if (error && error.code !== "PGRST116") {
      console.error("获取备份配置失败:", error);
    }

    const dbConfig = data?.config_value as { enabled?: boolean; backupTime?: string; retentionDays?: number } | null;
    
    // 合并数据库配置和内存配置
    const memoryConfig = getBackupConfig();
    const config: BackupConfig = {
      enabled: dbConfig?.enabled ?? memoryConfig.enabled,
      backupTime: dbConfig?.backupTime ?? memoryConfig.backupTime,
      retentionDays: dbConfig?.retentionDays ?? memoryConfig.retentionDays,
      lastBackupTime: memoryConfig.lastBackupTime,
      nextBackupTime: memoryConfig.nextBackupTime,
    };

    return NextResponse.json({
      success: true,
      config,
    });
  } catch (error) {
    console.error("获取备份配置失败:", error);
    return NextResponse.json({ success: false, error: "获取配置失败" }, { status: 500 });
  }
}

// 保存备份配置
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { enabled, backupTime, retentionDays } = body;

    // 验证参数
    if (typeof enabled !== "boolean") {
      return NextResponse.json({ success: false, error: "无效的启用状态" }, { status: 400 });
    }

    if (enabled) {
      if (!backupTime || !/^\d{2}:\d{2}$/.test(backupTime)) {
        return NextResponse.json({ success: false, error: "无效的备份时间格式，应为 HH:MM" }, { status: 400 });
      }

      if (!retentionDays || retentionDays < 1 || retentionDays > 90) {
        return NextResponse.json({ success: false, error: "保留天数应在 1-90 之间" }, { status: 400 });
      }
    }

    const config: BackupConfig = {
      enabled,
      backupTime: backupTime || "03:00",
      retentionDays: retentionDays || 7,
    };

    // 保存到数据库
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("system_config")
      .upsert(
        {
          config_key: "backup_config",
          config_value: config,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "config_key" }
      );

    if (error) {
      console.error("保存备份配置失败:", error);
      return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
    }

    // 启动/停止定时任务
    if (enabled) {
      startScheduledBackup(config);
    } else {
      config.enabled = false;
    }

    // 返回更新后的配置
    const updatedConfig = getBackupConfig();

    return NextResponse.json({
      success: true,
      message: enabled ? "定时备份已启用" : "定时备份已禁用",
      config: updatedConfig,
    });
  } catch (error) {
    console.error("保存备份配置失败:", error);
    return NextResponse.json({ success: false, error: "保存失败" }, { status: 500 });
  }
}
