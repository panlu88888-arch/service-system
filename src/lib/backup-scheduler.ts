import cron, { type ScheduledTask } from "node-cron";
import nodemailer from "nodemailer";
import ExcelJS from "exceljs";
import { getSupabaseClient } from "@/storage/database/supabase-client";

export interface BackupConfig {
  enabled: boolean;
  backupTime: string;
  retentionDays: number;
  lastBackupTime?: string;
  nextBackupTime?: string;
}

interface EmailConfig {
  enabled: boolean;
  recipients: string[];
  recipient?: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
}

let scheduledTask: ScheduledTask | null = null;
let currentConfig: BackupConfig = {
  enabled: false,
  backupTime: "03:00",
  retentionDays: 7,
};

// 分页获取所有数据
async function fetchAllRecords(tableName: string) {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const allRecords: any[] = [];
  let page = 0;
  const pageSize = 1000;

  while (true) {
    const { data, error } = await supabase
      .from(tableName)
      .select("*")
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error || !data || data.length === 0) break;
    allRecords.push(...data);
    if (data.length < pageSize) break;
    page++;
  }

  return allRecords;
}

// 生成备份 Excel 文件
async function generateBackupExcel(): Promise<{ buffer: Buffer; stats: Record<string, number> }> {
  const workbook = new ExcelJS.Workbook();
  const stats: Record<string, number> = {};

  // 1. 销售订单
  const salesStats = await fetchAllRecords("sales_stats");
  stats.salesStats = salesStats.length;

  if (salesStats.length > 0) {
    const sheet = workbook.addWorksheet("销售订单");
    sheet.columns = [
      { header: "序号", key: "index", width: 8 },
      { header: "日期", key: "date", width: 12 },
      { header: "平台", key: "platform", width: 12 },
      { header: "型号", key: "model", width: 20 },
      { header: "数量", key: "quantity", width: 10 },
      { header: "均价", key: "avg_price", width: 12 },
      { header: "总价", key: "total_price", width: 12 },
      { header: "仓库", key: "warehouse", width: 15 },
      { header: "客服备注", key: "customer_service_note", width: 25 },
      { header: "核对状态", key: "verified", width: 12 },
    ];
    salesStats.forEach((item: any, index: number) => {
      sheet.addRow({
        index: index + 1,
        date: item.date || "",
        platform: item.platform || "",
        model: item.model || "",
        quantity: item.quantity || "",
        avg_price: item.avg_price || "",
        total_price: item.total_price || "",
        warehouse: item.warehouse || "",
        customer_service_note: item.customer_service_note || "",
        verified: item.verified || "",
      });
    });
  }

  // 2. 售后订单
  const afterSales = await fetchAllRecords("after_sales_orders");
  stats.afterSales = afterSales.length;

  if (afterSales.length > 0) {
    const sheet = workbook.addWorksheet("售后订单");
    sheet.columns = [
      { header: "序号", key: "index", width: 8 },
      { header: "登记日期", key: "date", width: 12 },
      { header: "平台", key: "platform", width: 12 },
      { header: "订单编号", key: "order_no", width: 22 },
      { header: "姓名", key: "customer_name", width: 12 },
      { header: "电话", key: "phone", width: 18 },
      { header: "地址", key: "address", width: 40 },
      { header: "订单金额", key: "price", width: 12 },
      { header: "售后类型", key: "after_sales_type", width: 10 },
      { header: "售后原因", key: "after_sales_reason", width: 25 },
      { header: "备注", key: "special_note", width: 25 },
      { header: "退回物流", key: "return_logistics_no", width: 22 },
      { header: "型号", key: "model", width: 15 },
      { header: "副品", key: "defective", width: 10 },
      { header: "客服备注", key: "customer_service_note", width: 25 },
      { header: "发货时间", key: "delivery_time", width: 15 },
      { header: "录入员", key: "recorder", width: 10 },
    ];
    afterSales.forEach((item: any, index: number) => {
      sheet.addRow({
        index: index + 1,
        date: item.date || "",
        platform: item.platform || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        phone: item.phone || "",
        address: item.address || "",
        price: item.price || "",
        after_sales_type: item.after_sales_type || "",
        after_sales_reason: item.after_sales_reason || "",
        special_note: item.special_note || "",
        return_logistics_no: item.return_logistics_no || "",
        model: item.model || "",
        defective: item.defective || "",
        customer_service_note: item.customer_service_note || "",
        delivery_time: item.delivery_time || "",
        recorder: item.recorder || "",
      });
    });
  }

  // 3. 退货订单
  const returnOrders = await fetchAllRecords("return_orders");
  stats.returnOrders = returnOrders.length;

  if (returnOrders.length > 0) {
    const sheet = workbook.addWorksheet("退货订单");
    sheet.columns = [
      { header: "序号", key: "index", width: 8 },
      { header: "退款日期", key: "refund_date", width: 12 },
      { header: "购货平台", key: "platform", width: 12 },
      { header: "订单号", key: "order_no", width: 22 },
      { header: "客户姓名", key: "customer_name", width: 12 },
      { header: "电话", key: "phone", width: 18 },
      { header: "地址", key: "address", width: 40 },
      { header: "退款金额", key: "refund_amount", width: 12 },
      { header: "售后类型", key: "after_sales_type", width: 10 },
      { header: "售后原因", key: "after_sales_reason", width: 25 },
      { header: "备注", key: "remark", width: 25 },
      { header: "退回物流单号", key: "return_logistics_no", width: 22 },
      { header: "到仓日期", key: "arrival_date", width: 12 },
      { header: "型号", key: "model", width: 15 },
      { header: "SN码", key: "sn_code", width: 20 },
      { header: "副品", key: "defective", width: 10 },
      { header: "退款状态", key: "refund_status", width: 12 },
    ];
    returnOrders.forEach((item: any, index: number) => {
      sheet.addRow({
        index: index + 1,
        refund_date: item.refund_date || "",
        platform: item.platform || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        phone: item.phone || "",
        address: item.address || "",
        refund_amount: item.refund_amount || "",
        after_sales_type: item.after_sales_type || "",
        after_sales_reason: item.after_sales_reason || "",
        remark: item.remark || "",
        return_logistics_no: item.return_logistics_no || "",
        arrival_date: item.arrival_date || "",
        model: item.model || "",
        sn_code: item.sn_code || "",
        defective: item.defective || "",
        refund_status: item.refund_status || "",
      });
    });
  }

  // 4. 补发订单
  const replaceOrders = await fetchAllRecords("replace_orders");
  stats.replaceOrders = replaceOrders.length;

  if (replaceOrders.length > 0) {
    const sheet = workbook.addWorksheet("补发订单");
    sheet.columns = [
      { header: "序号", key: "index", width: 8 },
      { header: "日期", key: "date", width: 12 },
      { header: "平台", key: "platform", width: 12 },
      { header: "订单编号", key: "order_no", width: 22 },
      { header: "姓名", key: "customer_name", width: 12 },
      { header: "电话", key: "phone", width: 18 },
      { header: "地址", key: "address", width: 40 },
      { header: "原产品型号", key: "original_model", width: 15 },
      { header: "换货产品型号", key: "replace_model", width: 15 },
      { header: "换货数量", key: "replace_quantity", width: 10 },
      { header: "换货原因", key: "replace_reason", width: 25 },
      { header: "特殊备注", key: "special_note", width: 25 },
      { header: "寄出快递单号", key: "send_logistics_no", width: 22 },
      { header: "出库日期", key: "outbound_date", width: 12 },
      { header: "录入员", key: "recorder", width: 10 },
    ];
    replaceOrders.forEach((item: any, index: number) => {
      sheet.addRow({
        index: index + 1,
        date: item.date || "",
        platform: item.platform || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        phone: item.phone || "",
        address: item.address || "",
        original_model: item.original_model || "",
        replace_model: item.replace_model || "",
        replace_quantity: item.replace_quantity || "",
        replace_reason: item.replace_reason || "",
        special_note: item.special_note || "",
        send_logistics_no: item.send_logistics_no || "",
        outbound_date: item.outbound_date || "",
        recorder: item.recorder || "",
      });
    });
  }

  // 5. 返现订单
  const cashbackOrders = await fetchAllRecords("cashback_orders");
  stats.cashbackOrders = cashbackOrders.length;

  if (cashbackOrders.length > 0) {
    const sheet = workbook.addWorksheet("返现订单");
    sheet.columns = [
      { header: "序号", key: "index", width: 8 },
      { header: "登记日期", key: "registration_date", width: 12 },
      { header: "平台", key: "platform", width: 12 },
      { header: "订单号", key: "order_no", width: 22 },
      { header: "姓名", key: "customer_name", width: 12 },
      { header: "订单价格", key: "order_price", width: 12 },
      { header: "返现原因", key: "cashback_reason", width: 25 },
      { header: "返现金额", key: "cashback_amount", width: 12 },
      { header: "返现账号", key: "cashback_account", width: 20 },
      { header: "返现日期", key: "cashback_date", width: 12 },
      { header: "聊天凭证", key: "chat_proof", width: 15 },
      { header: "录入员", key: "recorder", width: 10 },
    ];
    cashbackOrders.forEach((item: any, index: number) => {
      sheet.addRow({
        index: index + 1,
        registration_date: item.registration_date || "",
        platform: item.platform || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        order_price: item.order_price || "",
        cashback_reason: item.cashback_reason || "",
        cashback_amount: item.cashback_amount || "",
        cashback_account: item.cashback_account || "",
        cashback_date: item.cashback_date || "",
        chat_proof: item.chat_proof || "",
        recorder: item.recorder || "",
      });
    });
  }

  // 6. 发票订单
  const invoiceOrders = await fetchAllRecords("invoice_orders");
  stats.invoiceOrders = invoiceOrders.length;

  if (invoiceOrders.length > 0) {
    const sheet = workbook.addWorksheet("发票订单");
    sheet.columns = [
      { header: "序号", key: "index", width: 8 },
      { header: "登记日期", key: "registration_date", width: 12 },
      { header: "平台", key: "platform", width: 12 },
      { header: "订单号", key: "order_no", width: 22 },
      { header: "姓名", key: "customer_name", width: 12 },
      { header: "订单价格", key: "order_price", width: 12 },
      { header: "发票类型", key: "invoice_type", width: 12 },
      { header: "发票抬头", key: "invoice_title", width: 25 },
      { header: "税号", key: "tax_number", width: 20 },
      { header: "开票日期", key: "invoice_date", width: 12 },
      { header: "发票号码", key: "invoice_number", width: 20 },
      { header: "录入员", key: "recorder", width: 10 },
    ];
    invoiceOrders.forEach((item: any, index: number) => {
      sheet.addRow({
        index: index + 1,
        registration_date: item.registration_date || "",
        platform: item.platform || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        order_price: item.order_price || "",
        invoice_type: item.invoice_type || "",
        invoice_title: item.invoice_title || "",
        tax_number: item.tax_number || "",
        invoice_date: item.invoice_date || "",
        invoice_number: item.invoice_number || "",
        recorder: item.recorder || "",
      });
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return { buffer: Buffer.from(buffer), stats };
}

// 从数据库获取邮件配置
async function getEmailConfig(): Promise<EmailConfig | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "email_config")
      .single();

    if (error || !data) return null;

    const config = typeof data.config_value === "string"
      ? JSON.parse(data.config_value)
      : data.config_value;

    // 兼容旧格式
    let recipients = config.recipients || [];
    if (!recipients.length && config.recipient) {
      recipients = config.recipient.split(",").filter((r: string) => r.trim());
    }

    return { ...config, recipients };
  } catch (error) {
    console.error("[Backup Scheduler] 获取邮件配置失败:", error);
    return null;
  }
}

// 发送备份邮件（带 Excel 附件）
async function sendBackupEmail(
  emailConfig: EmailConfig,
  buffer: Buffer,
  stats: Record<string, number>
): Promise<void> {
  const transporter = nodemailer.createTransport({
    host: emailConfig.smtpHost,
    port: emailConfig.smtpPort,
    secure: emailConfig.smtpPort === 465,
    auth: {
      user: emailConfig.smtpUser,
      pass: emailConfig.smtpPass,
    },
  });

  const fileName = `系统备份_${new Date().toISOString().split("T")[0]}.xlsx`;
  const totalRecords = Object.values(stats).reduce((sum, count) => sum + count, 0);

  const nameMap: Record<string, string> = {
    salesStats: "销售订单",
    afterSales: "售后订单",
    returnOrders: "退货订单",
    replaceOrders: "补发订单",
    cashbackOrders: "返现订单",
    invoiceOrders: "发票订单",
  };

  const statsText = Object.entries(stats)
    .map(([key, count]) => `${nameMap[key] || key}: ${count} 条`)
    .join("\n");

  const recipients = emailConfig.recipients.join(",");

  await transporter.sendMail({
    from: `"系统备份" <${emailConfig.smtpUser}>`,
    to: recipients,
    subject: `系统自动备份 - ${new Date().toLocaleString("zh-CN")}`,
    text: `系统自动备份完成\n\n备份时间: ${new Date().toLocaleString("zh-CN")}\n总记录数: ${totalRecords} 条\n\n详细统计:\n${statsText}\n\n备份文件已作为附件发送。`,
    attachments: [
      {
        filename: fileName,
        content: buffer,
      },
    ],
  });

  console.log(`[Backup Scheduler] 备份邮件已发送至: ${recipients}, 共 ${totalRecords} 条记录`);
}

// 执行备份任务
async function executeBackupTask(): Promise<void> {
  console.log("[Backup Scheduler] 开始执行备份任务...");

  try {
    // 获取邮件配置
    const emailConfig = await getEmailConfig();
    if (!emailConfig || !emailConfig.enabled) {
      console.log("[Backup Scheduler] 邮件通知未启用，跳过备份");
      return;
    }

    if (!emailConfig.smtpHost || !emailConfig.smtpUser || !emailConfig.smtpPass) {
      console.log("[Backup Scheduler] 邮件配置不完整，跳过备份");
      return;
    }

    if (!emailConfig.recipients || emailConfig.recipients.length === 0) {
      console.log("[Backup Scheduler] 未配置收件人，跳过备份");
      return;
    }

    // 生成备份 Excel
    const { buffer, stats } = await generateBackupExcel();
    const totalRecords = Object.values(stats).reduce((sum, count) => sum + count, 0);
    console.log(`[Backup Scheduler] 备份数据生成完成，共 ${totalRecords} 条记录`);

    // 发送邮件（带附件）
    await sendBackupEmail(emailConfig, buffer, stats);

    // 更新最后备份时间
    currentConfig.lastBackupTime = new Date().toISOString();
    currentConfig.nextBackupTime = currentConfig.enabled
      ? getNextRunTime(currentConfig.backupTime).toISOString()
      : undefined;

    console.log("[Backup Scheduler] 备份任务完成");
  } catch (error) {
    console.error("[Backup Scheduler] 备份任务失败:", error);
  }
}

// 计算下次运行时间（基于北京时间 UTC+8）
export function getNextRunTime(backupTime: string): Date {
  const [hours, minutes] = backupTime.split(":").map(Number);
  const now = new Date();
  
  // 获取当前北京时间
  const utcNow = now.getTime() + now.getTimezoneOffset() * 60000;
  const beijingOffset = 8 * 60 * 60000; // UTC+8
  const beijingNow = new Date(utcNow + beijingOffset);
  
  // 设置北京时间的备份时间
  const next = new Date(beijingNow);
  next.setUTCHours(hours, minutes, 0, 0);
  
  // 转换回本地时间进行比较
  const nextLocal = new Date(next.getTime() - beijingOffset);
  
  if (nextLocal <= now) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  
  return nextLocal;
}

// 启动定时备份
export function startScheduledBackup(config: BackupConfig): void {
  // 停止现有任务
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }

  currentConfig = {
    ...config,
    nextBackupTime: config.enabled
      ? getNextRunTime(config.backupTime).toISOString()
      : undefined,
  };

  if (config.enabled) {
    // 将北京时间转换为 UTC 时间用于 cron 表达式
    const [hours, minutes] = config.backupTime.split(":").map(Number);
    const utcHours = (hours - 8 + 24) % 24; // 北京时间转 UTC
    const cronExpression = `${minutes} ${utcHours} * * *`;

    scheduledTask = cron.schedule(cronExpression, () => {
      executeBackupTask();
    });

    console.log(`[Backup Scheduler] 定时备份已启动，每天北京时间 ${config.backupTime}（UTC ${String(utcHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}）执行`);
  }
}

// 停止定时备份
export function stopScheduledBackup(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
  currentConfig.enabled = false;
  currentConfig.nextBackupTime = undefined;
  console.log("[Backup Scheduler] 定时备份已停止");
}

// 获取当前备份配置
export function getBackupConfig(): BackupConfig {
  return { ...currentConfig };
}

// 检查并执行备份（用于 serverless 环境）
export async function checkAndExecuteBackup(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;

  try {
    // 从数据库获取最新配置
    const { data } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "backup_config")
      .single();

    if (!data) return;

    const dbConfig = typeof data.config_value === "string"
      ? JSON.parse(data.config_value)
      : data.config_value;

    if (!dbConfig.enabled) return;

    // 更新内存配置
    currentConfig = {
      ...currentConfig,
      enabled: dbConfig.enabled,
      backupTime: dbConfig.backupTime || "03:00",
      retentionDays: dbConfig.retentionDays || 7,
    };

    // 检查是否到了备份时间
    const now = new Date();
    const [hours, minutes] = currentConfig.backupTime.split(":").map(Number);
    const backupToday = new Date(now);
    backupToday.setHours(hours, minutes, 0, 0);

    // 如果在备份时间之后且今天还没备份过
    if (now >= backupToday) {
      const lastBackup = currentConfig.lastBackupTime
        ? new Date(currentConfig.lastBackupTime)
        : null;

      if (!lastBackup || lastBackup < backupToday) {
        // 确保定时任务已启动
        if (!scheduledTask) {
          startScheduledBackup(currentConfig);
        }
      }
    }
  } catch (error) {
    console.error("[Backup Scheduler] 检查备份任务失败:", error);
  }
}

// 初始化备份调度器（从数据库加载配置并启动）
export async function initBackupScheduler(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    console.log("[Backup Scheduler] 数据库不可用，跳过初始化");
    return;
  }

  try {
    const { data } = await supabase
      .from("system_config")
      .select("config_value")
      .eq("config_key", "backup_config")
      .single();

    if (!data) {
      console.log("[Backup Scheduler] 未找到备份配置");
      return;
    }

    const dbConfig = typeof data.config_value === "string"
      ? JSON.parse(data.config_value)
      : data.config_value;

    if (dbConfig.enabled) {
      const config: BackupConfig = {
        enabled: true,
        backupTime: dbConfig.backupTime || "03:00",
        retentionDays: dbConfig.retentionDays || 7,
      };
      startScheduledBackup(config);
      console.log(`[Backup Scheduler] 已从数据库恢复定时备份，每天 ${config.backupTime} 执行`);
    }
  } catch (error) {
    console.error("[Backup Scheduler] 初始化失败:", error);
  }
}
