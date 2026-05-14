import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { startScheduledBackup, stopScheduledBackup, getBackupConfig, BackupConfig, getNextRunTime, checkAndExecuteBackup } from "@/lib/backup-scheduler";

// 获取备份配置
export async function GET() {
  try {
    // 在 serverless 环境中，每次访问时检查是否需要执行备份
    await checkAndExecuteBackup();
    
    const supabase = getSupabaseClient();
    
    // 默认配置
    const defaultConfig: BackupConfig = {
      enabled: false,
      backupTime: "03:00",
      retentionDays: 7,
    };
    
    // 如果数据库不可用，返回内存配置或默认配置
    if (!supabase) {
      const memoryConfig = getBackupConfig();
      return NextResponse.json({
        success: true,
        config: { ...defaultConfig, ...memoryConfig },
      });
    }
    
    // 从数据库获取配置
    const { data, error } = await supabase
      .from("system_config")
      .select("*")
      .eq("config_key", "backup_config")
      .single();

    // 网络错误时返回内存配置
    if (error) {
      console.log("[Backup Schedule] Error fetching config:", error.message);
      const memoryConfig = getBackupConfig();
      return NextResponse.json({
        success: true,
        config: { ...defaultConfig, ...memoryConfig },
      });
    }

    const dbConfig = data?.config_value as { enabled?: boolean; backupTime?: string; retentionDays?: number } | null;
    
    // 合并数据库配置和内存配置
    const memoryConfig = getBackupConfig();
    const backupTime = dbConfig?.backupTime ?? memoryConfig.backupTime;
    const enabled = dbConfig?.enabled ?? memoryConfig.enabled;
    
    // 根据 backupTime 重新计算下次备份时间
    const nextBackupTime = enabled ? getNextRunTime(backupTime).toISOString() : undefined;
    
    const config: BackupConfig = {
      enabled,
      backupTime,
      retentionDays: dbConfig?.retentionDays ?? memoryConfig.retentionDays,
      lastBackupTime: memoryConfig.lastBackupTime,
      nextBackupTime,
    };

    return NextResponse.json({
      success: true,
      config,
    });
  } catch (error) {
    console.error("获取备份配置失败:", error);
    // 网络错误时返回内存配置
    const memoryConfig = getBackupConfig();
    return NextResponse.json({
      success: true,
      config: memoryConfig,
    });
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
      stopScheduledBackup();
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
