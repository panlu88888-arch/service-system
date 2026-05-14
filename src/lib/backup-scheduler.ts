import cron from "node-cron";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { S3Storage } from "coze-coding-dev-sdk";
import { sendBackupEmail, EmailConfig } from "./email-sender";

export interface BackupConfig {
  enabled: boolean;
  backupTime: string; // 格式: "HH:MM" 如 "03:00"
  retentionDays: number;
  lastBackupTime?: string;
  nextBackupTime?: string;
}

let scheduledTask: ReturnType<typeof cron.schedule> | null = null;
let currentConfig: BackupConfig = {
  enabled: false,
  backupTime: "03:00",
  retentionDays: 7,
};
let isBackupRunning = false; // 备份执行锁，防止并发执行

// 将时间字符串转换为 cron 表达式
function timeToCron(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  return `${minute} ${hour} * * *`; // 每天 hour:minute 执行
}

// 计算下次执行时间（使用 Asia/Shanghai 时区）
export function getNextRunTime(backupTime: string): Date {
  const [hour, minute] = backupTime.split(":").map(Number);
  
  // 获取当前 UTC 时间
  const now = new Date();
  const nowUtc = Date.now();
  
  // 北京时间偏移：UTC+8 = 8小时 = 480分钟
  const beijingOffsetMs = 8 * 60 * 60 * 1000;
  
  // 当前北京时间的时间戳
  const nowBeijingMs = nowUtc + beijingOffsetMs;
  
  // 计算今天北京时间指定时间的时间戳
  // 首先获取今天北京时间的日期部分
  const beijingDate = new Date(nowBeijingMs);
  const year = beijingDate.getUTCFullYear();
  const month = beijingDate.getUTCMonth();
  const day = beijingDate.getUTCDate();
  
  // 创建今天北京时间指定时间的 Date 对象（使用 UTC 方法，因为我们要操作的是北京时间的值）
  const targetBeijingMs = Date.UTC(year, month, day, hour, minute, 0);
  
  // 如果目标时间已过，设置为明天
  let nextBeijingMs = targetBeijingMs;
  if (targetBeijingMs <= nowBeijingMs) {
    // 加一天（24小时）
    nextBeijingMs = targetBeijingMs + 24 * 60 * 60 * 1000;
  }
  
  // 转换回 UTC 时间戳
  const nextUtcMs = nextBeijingMs - beijingOffsetMs;
  
  return new Date(nextUtcMs);
}

// 启动定时任务
export function startScheduledBackup(config: BackupConfig): void {
  // 停止现有任务
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }

  currentConfig = { ...config };

  if (!config.enabled || !config.backupTime) {
    console.log("[Auto Backup] 定时备份未启用或未设置时间");
    return;
  }

  const cronExpression = timeToCron(config.backupTime);
  
  scheduledTask = cron.schedule(cronExpression, async () => {
    console.log("[Auto Backup] 触发定时备份...");
    await executeBackup();
  }, {
    timezone: "Asia/Shanghai"
  });

  currentConfig.nextBackupTime = getNextRunTime(config.backupTime).toISOString();
  console.log(`[Auto Backup] 定时备份已启动，时间: ${config.backupTime}`);
  console.log(`[Auto Backup] 下次备份时间: ${currentConfig.nextBackupTime}`);
}

// 获取当前配置
export function getBackupConfig(): BackupConfig {
  return { ...currentConfig };
}

// 停止定时任务
export function stopScheduledBackup(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
  currentConfig.enabled = false;
  console.log("[Auto Backup] 定时备份已停止");
}

// 执行备份 - 调用主备份API的逻辑
async function executeBackup(): Promise<void> {
  // 检查是否正在执行备份
  if (isBackupRunning) {
    console.log("[Auto Backup] 备份正在执行中，跳过本次请求");
    return;
  }
  
  isBackupRunning = true;
  const backupTime = new Date();
  console.log(`[Auto Backup] 开始备份... 时间: ${backupTime.toISOString()}`);

  try {
    // 调用备份API生成Excel，传递 backupType=scheduled 参数
    const response = await fetch(`http://127.0.0.1:${process.env.DEPLOY_RUN_PORT || 5000}/api/backup?backupType=scheduled`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`备份API返回错误: ${response.status}`);
    }

    const result = await response.json();
    
    if (!result.success) {
      throw new Error(result.error || '备份失败');
    }

    console.log(`[Auto Backup] 备份完成! 文件: ${result.downloadUrl?.split('/').pop()?.split('?')[0]}`);

    // 更新最后备份时间
    currentConfig.lastBackupTime = backupTime.toISOString();
    
    // 计算下次备份时间
    if (currentConfig.enabled && currentConfig.backupTime) {
      currentConfig.nextBackupTime = getNextRunTime(currentConfig.backupTime).toISOString();
    }

    // 发送邮件通知
    await sendEmailNotification(result.downloadUrl, result.stats);

  } catch (error) {
    console.error("[Auto Backup] 备份失败:", error);
  } finally {
    isBackupRunning = false;
  }
}

// 发送邮件通知
async function sendEmailNotification(downloadUrl: string, stats: any): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    
    const { data: emailConfigData } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "email_config")
      .single();
    
    if (!emailConfigData?.config_value) {
      console.log("[Auto Backup] 未配置邮件通知");
      return;
    }
    
    const emailConfig = typeof emailConfigData.config_value === 'string' 
      ? JSON.parse(emailConfigData.config_value) 
      : emailConfigData.config_value;
    
    // 支持多个收件人
    const recipients = emailConfig.recipients && emailConfig.recipients.length > 0
      ? emailConfig.recipients
      : (emailConfig.recipient ? emailConfig.recipient.split(",").map((r: string) => r.trim()).filter(Boolean) : []);
    
    if (!emailConfig.enabled || recipients.length === 0) {
      console.log("[Auto Backup] 邮件通知未启用或无收件人");
      return;
    }

    console.log(`[Auto Backup] 发送邮件通知到: ${recipients.join(', ')}`);
    
    // 发送邮件
    await sendBackupEmail({
      smtpHost: emailConfig.smtpHost,
      smtpPort: emailConfig.smtpPort,
      smtpUser: emailConfig.smtpUser,
      smtpPass: emailConfig.smtpPass,
      recipients: recipients,
      downloadUrl: downloadUrl,
      stats: stats,
      backupTime: new Date().toLocaleString('zh-CN'),
    });

    console.log("[Auto Backup] 邮件通知发送成功");
  } catch (error) {
    console.error("[Auto Backup] 邮件发送失败:", error);
  }
}

// 初始化时从数据库加载配置
export async function initBackupScheduler(): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    console.log("[Auto Backup] 开始初始化，从数据库加载配置...");
    
    const { data, error } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "backup_config")
      .single();
    
    if (error) {
      console.log("[Auto Backup] 数据库查询错误:", error.message);
    }
    
    if (data?.config_value) {
      const config = typeof data.config_value === 'string' 
        ? JSON.parse(data.config_value) 
        : data.config_value;
      
      console.log("[Auto Backup] 数据库配置:", JSON.stringify(config));
      
      if (config.enabled) {
        startScheduledBackup({
          enabled: config.enabled,
          backupTime: config.backupTime,
          retentionDays: config.retentionDays || 7,
        });
        console.log("[Auto Backup] 从数据库恢复定时备份配置成功");
      } else {
        console.log("[Auto Backup] 定时备份未启用");
      }
    } else {
      console.log("[Auto Backup] 数据库中无备份配置");
    }
  } catch (error) {
    console.error("[Auto Backup] 初始化失败:", error);
  }
}

// 检查并执行自动备份（用于 serverless 环境）
// 如果当前时间已经过了预定的备份时间，并且今天还没有执行备份，就触发备份
export async function checkAndExecuteBackup(): Promise<void> {
  // 如果备份正在执行，直接返回
  if (isBackupRunning) {
    console.log("[Auto Backup] 备份正在执行中，跳过检查");
    return;
  }
  
  try {
    const supabase = getSupabaseClient();
    
    // 1. 获取备份配置
    const { data: configData, error: configError } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "backup_config")
      .single();
    
    if (configError || !configData?.config_value) {
      return;
    }
    
    const config = typeof configData.config_value === 'string' 
      ? JSON.parse(configData.config_value) 
      : configData.config_value;
    
    if (!config.enabled || !config.backupTime) {
      return;
    }
    
    // 2. 检查今天是否已经执行过自动备份
    // 使用北京时间判断"今天"
    const now = new Date();
    const beijingOffsetMs = 8 * 60 * 60 * 1000;
    const beijingNow = new Date(now.getTime() + beijingOffsetMs);
    const beijingTodayStart = new Date(
      Date.UTC(
        beijingNow.getUTCFullYear(),
        beijingNow.getUTCMonth(),
        beijingNow.getUTCDate(),
        0, 0, 0, 0
      ) - beijingOffsetMs
    );
    
    const { data: todayBackup } = await supabase
      .from("backup_history")
      .select("id")
      .eq("backup_type", "scheduled")
      .gte("created_at", beijingTodayStart.toISOString())
      .limit(1);
    
    if (todayBackup && todayBackup.length > 0) {
      console.log("[Auto Backup] 今天已执行过自动备份");
      return;
    }
    
    // 3. 检查最近5分钟内是否有备份（防止并发请求）
    const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);
    const { data: recentBackup } = await supabase
      .from("backup_history")
      .select("id")
      .eq("backup_type", "scheduled")
      .gte("created_at", fiveMinutesAgo.toISOString())
      .limit(1);
    
    if (recentBackup && recentBackup.length > 0) {
      console.log("[Auto Backup] 最近5分钟内已执行过自动备份");
      return;
    }
    
    // 4. 检查当前时间是否已经过了预定的备份时间（使用北京时间）
    const [hour, minute] = config.backupTime.split(":").map(Number);
    const beijingHour = beijingNow.getUTCHours();
    const beijingMinute = beijingNow.getUTCMinutes();
    const currentBeijingMinutes = beijingHour * 60 + beijingMinute;
    const scheduledMinutes = hour * 60 + minute;
    
    // 如果当前北京时间已经过了预定的备份时间
    if (currentBeijingMinutes >= scheduledMinutes) {
      console.log(`[Auto Backup] 检测到需要执行备份，预定时间: ${config.backupTime}，当前北京时间: ${String(beijingHour).padStart(2, '0')}:${String(beijingMinute).padStart(2, '0')}`);
      await executeBackup();
    }
  } catch (error) {
    console.error("[Auto Backup] 检查备份失败:", error);
  }
}

// 清理过期备份
async function cleanOldBackups(retentionDays: number): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
    
    // 获取过期备份
    const { data: oldBackups, error } = await supabase
      .from("backup_history")
      .select("id, file_path")
      .lt("created_at", cutoffDate.toISOString());
    
    if (error || !oldBackups?.length) {
      return;
    }
    
    // 删除文件和记录
    const s3 = new S3Storage();
    for (const backup of oldBackups) {
      try {
        await s3.deleteFile({ fileKey: backup.file_path });
      } catch (e) {
        console.error(`[Auto Backup] 删除文件失败: ${backup.file_path}`);
      }
    }
    
    // 删除数据库记录
    await supabase
      .from("backup_history")
      .delete()
      .in("id", oldBackups.map(b => b.id));
    
    console.log(`[Auto Backup] 清理了 ${oldBackups.length} 个过期备份`);
  } catch (error) {
    console.error("[Auto Backup] 清理过期备份失败:", error);
  }
}
