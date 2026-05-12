import { getSupabaseClient } from "./storage/database/supabase-client";
import { startScheduledBackup, type BackupConfig } from "./lib/backup-scheduler";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    console.log("[Instrumentation] 应用启动，初始化定时备份...");
    
    try {
      const supabase = getSupabaseClient();
      
      // 从数据库获取备份配置
      const { data, error } = await supabase
        .from("system_config")
        .select("*")
        .eq("config_key", "backup_config")
        .single();

      if (data?.config_value) {
        const config = data.config_value as BackupConfig;
        if (config.enabled) {
          console.log("[Instrumentation] 发现已启用的定时备份配置，启动中...");
          startScheduledBackup(config);
        } else {
          console.log("[Instrumentation] 定时备份未启用");
        }
      } else {
        console.log("[Instrumentation] 未找到备份配置");
      }
    } catch (err) {
      console.error("[Instrumentation] 初始化定时备份失败:", err);
    }
  }
}
