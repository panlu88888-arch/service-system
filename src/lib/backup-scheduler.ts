import cron from "node-cron";
import ExcelJS from "exceljs";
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

// 将时间字符串转换为 cron 表达式
function timeToCron(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  return `${minute} ${hour} * * *`; // 每天 hour:minute 执行
}

// 计算下次执行时间
function getNextRunTime(cronExpression: string): Date {
  const now = new Date();
  const [minute, hour] = cronExpression.split(" ").map(Number);
  
  const next = new Date();
  next.setHours(hour, minute, 0, 0);
  
  // 如果今天的时间已过，设置为明天
  if (next <= now) {
    next.setDate(next.getDate() + 1);
  }
  
  return next;
}

// 启动定时任务
export function startScheduledBackup(config: BackupConfig): void {
  // 停止现有任务
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }

  currentConfig = { ...config };

  if (!config.enabled) {
    console.log("[Auto Backup] 定时备份已禁用");
    return;
  }

  // 将时间转换为 cron 表达式
  const cronExpression = timeToCron(config.backupTime);
  console.log(`[Auto Backup] 备份时间 ${config.backupTime} -> cron: ${cronExpression}`);

  // 验证 cron 表达式
  if (!cron.validate(cronExpression)) {
    console.error("[Auto Backup] 无效的 cron 表达式:", cronExpression);
    return;
  }

  // 创建定时任务
  scheduledTask = cron.schedule(cronExpression, async () => {
    console.log("[Auto Backup] 执行定时备份任务...");
    await executeBackup();
  }, {
    timezone: "Asia/Shanghai",
  });

  // 计算下次备份时间
  currentConfig.nextBackupTime = getNextRunTime(cronExpression).toISOString();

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

// 执行备份
async function executeBackup(): Promise<void> {
  const backupTime = new Date();
  console.log(`[Auto Backup] 开始备份... 时间: ${backupTime.toISOString()}`);

  try {
    const supabase = getSupabaseClient();
    
    // 获取所有数据
    const [salesStats, afterSales, returnOrders, replaceOrders, cashbackOrders, invoiceOrders] = await Promise.all([
      supabase.from("sales_stats").select("*").then((r) => r.data || []),
      supabase.from("after_sales_orders").select("*").then((r) => r.data || []),
      supabase.from("return_orders").select("*").then((r) => r.data || []),
      supabase.from("replace_orders").select("*").then((r) => r.data || []),
      supabase.from("cashback_orders").select("*").then((r) => r.data || []),
      supabase.from("invoice_orders").select("*").then((r) => r.data || []),
    ]);

    // 创建 Excel
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "视感科技客服数据中心";
    workbook.created = backupTime;

    // 添加各数据表
    addSheet(workbook, "销售订单", salesStats, [
      { header: "日期", key: "date" },
      { header: "平台", key: "platform" },
      { header: "型号", key: "model" },
      { header: "数量", key: "quantity" },
      { header: "均价", key: "avgPrice" },
      { header: "总价", key: "totalPrice" },
      { header: "仓库", key: "warehouse" },
      { header: "客服备注", key: "customerServiceNote" },
    ]);

    addSheet(workbook, "售后订单", afterSales, [
      { header: "日期", key: "date" },
      { header: "订单编号", key: "orderNo" },
      { header: "客户姓名", key: "customerName" },
      { header: "电话", key: "phone" },
      { header: "地址", key: "address" },
      { header: "价格", key: "price" },
      { header: "售后类型", key: "afterSalesType" },
      { header: "售后原因", key: "afterSalesReason" },
      { header: "平台", key: "platform" },
    ]);

    addSheet(workbook, "退货订单", returnOrders, [
      { header: "退款日期", key: "refundDate" },
      { header: "购货平台", key: "platform" },
      { header: "订单号", key: "orderNo" },
      { header: "客户姓名", key: "customerName" },
      { header: "退款金额", key: "refundAmount" },
      { header: "退款状态", key: "refundStatus" },
    ]);

    addSheet(workbook, "补发订单", replaceOrders, [
      { header: "日期", key: "date" },
      { header: "订单编号", key: "orderNo" },
      { header: "客户姓名", key: "customerName" },
      { header: "平台", key: "platform" },
    ]);

    addSheet(workbook, "返现订单", cashbackOrders, [
      { header: "登记日期", key: "registerDate" },
      { header: "平台", key: "platform" },
      { header: "订单号", key: "orderNo" },
      { header: "姓名", key: "name" },
      { header: "返现金额", key: "cashbackAmount" },
    ]);

    addSheet(workbook, "发票订单", invoiceOrders, [
      { header: "登记日期", key: "registerDate" },
      { header: "平台", key: "platform" },
      { header: "订单号", key: "orderNo" },
      { header: "开票金额", key: "invoiceAmount" },
      { header: "发票抬头", key: "invoiceTitle" },
    ]);

    // 生成文件名
    const fileName = `auto_backup_${backupTime.toISOString().split("T")[0]}_${Date.now()}.xlsx`;

    // 生成 buffer
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());

    // 上传到 S3
    const s3 = new S3Storage();
    const fileKey = await s3.uploadFile({
      fileContent: buffer,
      fileName: `backups/${fileName}`,
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    // 生成下载链接
    const downloadUrl = await s3.generatePresignedUrl({
      key: fileKey,
      expireTime: 604800, // 7天
    });

    // 保存备份记录到数据库
    await supabase.from("backup_history").insert({
      file_name: fileName,
      file_path: fileKey,
      download_url: downloadUrl,
      file_size: buffer.length,
      backup_type: "scheduled",
    });

    // 清理过期备份
    await cleanOldBackups(currentConfig.retentionDays);

    // 更新最后备份时间
    currentConfig.lastBackupTime = backupTime.toISOString();
    
    // 计算下次备份时间
    if (currentConfig.enabled && currentConfig.backupTime) {
      const cronExpression = timeToCron(currentConfig.backupTime);
      currentConfig.nextBackupTime = getNextRunTime(cronExpression).toISOString();
    }

    console.log(`[Auto Backup] 备份完成! 文件: ${fileName}, 大小: ${(buffer.length / 1024).toFixed(2)}KB`);

    // 发送邮件通知
    try {
      const { data: emailConfigData } = await supabase
        .from("system_config")
        .select("config_value")
        .eq("config_key", "email_config")
        .single();
      
      if (emailConfigData?.config_value) {
        const emailConfig = typeof emailConfigData.config_value === 'string' 
          ? JSON.parse(emailConfigData.config_value) 
          : emailConfigData.config_value;
        
        // 支持多个收件人（recipients数组）或单个收件人（recipient）
        const recipients = emailConfig.recipients && emailConfig.recipients.length > 0
          ? emailConfig.recipients
          : (emailConfig.recipient ? emailConfig.recipient.split(",").map((r: string) => r.trim()).filter(Boolean) : []);
        
        if (emailConfig.enabled && recipients.length > 0) {
          await sendBackupEmail({
            smtpHost: emailConfig.smtpHost,
            smtpPort: emailConfig.smtpPort,
            smtpUser: emailConfig.smtpUser,
            smtpPassword: emailConfig.smtpPass,
            fromEmail: emailConfig.smtpUser,
            toEmail: recipients,
          }, {
            fileName,
            fileSize: buffer.length,
            backupTime: backupTime.toISOString(),
            downloadUrl,
            stats: {
              salesStats: salesStats.length,
              afterSales: afterSales.length,
              returnOrders: returnOrders.length,
              replaceOrders: replaceOrders.length,
              cashbackOrders: cashbackOrders.length,
              invoiceOrders: invoiceOrders.length,
            },
          });
          console.log(`[Auto Backup] 邮件通知已发送至: ${recipients.join(", ")}`);
        }
      }
    } catch (emailError) {
      console.error("[Auto Backup] 发送邮件通知失败:", emailError);
      // 邮件发送失败不影响备份结果
    }
  } catch (error) {
    console.error("[Auto Backup] 备份失败:", error);
    throw error;
  }
}

// 添加数据表
function addSheet(workbook: ExcelJS.Workbook, name: string, data: Record<string, unknown>[], columns: { header: string; key: string }[]): void {
  const sheet = workbook.addWorksheet(name);
  sheet.columns = columns;
  
  data.forEach((row) => {
    const rowData: Record<string, unknown> = {};
    columns.forEach((col) => {
      rowData[col.key] = row[col.key] ?? "";
    });
    sheet.addRow(rowData);
  });

  // 设置表头样式
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE0E0E0" },
  };
}

// 清理过期备份
async function cleanOldBackups(retentionDays: number): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    // 获取过期备份记录
    const { data: oldBackups, error } = await supabase
      .from("backup_history")
      .select("*")
      .lt("created_at", cutoffDate.toISOString())
      .eq("backup_type", "scheduled");

    if (error || !oldBackups) {
      console.error("[Auto Backup] 获取过期备份失败:", error);
      return;
    }

    if (oldBackups.length === 0) {
      console.log("[Auto Backup] 没有需要清理的过期备份");
      return;
    }

    // 删除数据库记录（S3文件会自动过期）
    const idsToDelete = oldBackups.map((b) => b.id);
    await supabase.from("backup_history").delete().in("id", idsToDelete);

    console.log(`[Auto Backup] 已清理 ${oldBackups.length} 个过期备份`);
  } catch (error) {
    console.error("[Auto Backup] 清理过期备份失败:", error);
  }
}

// 手动触发备份
export async function triggerManualBackup(): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    await executeBackup();
    return { success: true };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

// 初始化定时备份（应用启动时调用）
export async function initScheduledBackup(): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    
    // 从数据库读取备份配置
    const { data, error } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "backup_config")
      .single();

    if (error && error.code !== "PGRST116") {
      console.error("[Auto Backup] 初始化失败，读取配置出错:", error);
      return;
    }

    const config = data?.config_value as BackupConfig | null;
    
    if (config && config.enabled) {
      console.log("[Auto Backup] 从数据库加载配置，启动定时备份...");
      startScheduledBackup(config);
    } else {
      console.log("[Auto Backup] 定时备份未启用");
    }
  } catch (error) {
    console.error("[Auto Backup] 初始化失败:", error);
  }
}
