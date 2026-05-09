import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";
import { S3Storage } from "coze-coding-dev-sdk";
import { v4 as uuidv4 } from "uuid";

// 定时任务API密钥（可在环境变量中配置）
const BACKUP_API_KEY = process.env.BACKUP_API_KEY || "backup-secret-key-change-me";

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  bucketName: process.env.COZE_BUCKET_NAME,
});

// 生成备份文件名
function generateBackupFilename(): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10); // YYYY-MM-DD
  const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, "-"); // HH-MM-SS
  return `backup/backup_${dateStr}_${timeStr}.xlsx`;
}

// 验证API密钥
function validateApiKey(request: NextRequest): boolean {
  const apiKey = request.headers.get("x-backup-key") || 
                 request.nextUrl.searchParams.get("api_key");
  return apiKey === BACKUP_API_KEY;
}

// 执行数据备份
async function performBackup(supabase: ReturnType<typeof getSupabaseClient>) {
  const workbook = new ExcelJS.Workbook();
  const workbookCreated = new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
  const backupId = uuidv4().slice(0, 8);

  // 1. 导出销售订单统计
  const { data: salesStats, error: salesError } = await supabase
    .from("sales_stats")
    .select("*")
    .order("date", { ascending: false });

  if (!salesError && salesStats) {
    const salesSheet = workbook.addWorksheet("销售订单统计");
    salesSheet.columns = [
      { header: "日期", key: "date", width: 15 },
      { header: "平台", key: "platform", width: 20 },
      { header: "型号", key: "model", width: 20 },
      { header: "数量", key: "quantity", width: 10 },
      { header: "均价", key: "avg_price", width: 12 },
      { header: "总价", key: "total_price", width: 15 },
      { header: "仓库", key: "warehouse", width: 20 },
      { header: "客服备注", key: "customer_service_note", width: 30 },
      { header: "录入员", key: "recorder", width: 15 },
      { header: "创建时间", key: "created_at", width: 20 },
    ];
    salesStats.forEach((item) => {
      salesSheet.addRow({
        date: item.date || "",
        platform: item.platform || "",
        model: item.model || "",
        quantity: item.quantity || "",
        avg_price: item.avg_price || "",
        total_price: item.total_price || "",
        warehouse: item.warehouse || "",
        customer_service_note: item.customer_service_note || "",
        recorder: item.recorder || "",
        created_at: item.created_at || "",
      });
    });
  }

  // 2. 导出售后订单
  const { data: afterSales, error: afterSalesError } = await supabase
    .from("after_sales_orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (!afterSalesError && afterSales) {
    const afterSalesSheet = workbook.addWorksheet("售后订单");
    afterSalesSheet.columns = [
      { header: "日期", key: "date", width: 15 },
      { header: "订单编号", key: "order_no", width: 25 },
      { header: "客户姓名", key: "customer_name", width: 15 },
      { header: "电话", key: "phone", width: 15 },
      { header: "地址", key: "address", width: 40 },
      { header: "价格", key: "price", width: 12 },
      { header: "售后类型", key: "after_sales_type", width: 12 },
      { header: "售后原因", key: "after_sales_reason", width: 20 },
      { header: "退回物流单号", key: "return_logistics_no", width: 20 },
      { header: "特殊备注", key: "special_note", width: 30 },
      { header: "型号", key: "model", width: 15 },
      { header: "发货时间", key: "ship_time", width: 15 },
      { header: "录入员", key: "recorder", width: 15 },
      { header: "平台", key: "platform", width: 15 },
      { header: "创建时间", key: "created_at", width: 20 },
    ];
    afterSales.forEach((item) => {
      afterSalesSheet.addRow({
        date: item.date || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        phone: item.phone || "",
        address: item.address || "",
        price: item.price || "",
        after_sales_type: item.after_sales_type || "",
        after_sales_reason: item.after_sales_reason || "",
        return_logistics_no: item.return_logistics_no || "",
        special_note: item.special_note || "",
        model: item.model || "",
        ship_time: item.ship_time || "",
        recorder: item.recorder || "",
        platform: item.platform || "",
        created_at: item.created_at || "",
      });
    });
  }

  // 3. 导出退货订单
  const { data: returnOrders, error: returnError } = await supabase
    .from("return_orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (!returnError && returnOrders) {
    const returnSheet = workbook.addWorksheet("退货订单");
    returnSheet.columns = [
      { header: "退款日期", key: "date", width: 15 },
      { header: "购货平台", key: "platform", width: 15 },
      { header: "订单号", key: "order_no", width: 25 },
      { header: "客户姓名", key: "customer_name", width: 15 },
      { header: "电话", key: "phone", width: 15 },
      { header: "地址", key: "address", width: 40 },
      { header: "退款金额", key: "price", width: 12 },
      { header: "售后类型", key: "after_sales_type", width: 12 },
      { header: "售后原因", key: "after_sales_reason", width: 20 },
      { header: "备注", key: "remark", width: 30 },
      { header: "退回物流单号", key: "return_logistics_no", width: 20 },
      { header: "到仓日期", key: "warehouse_date", width: 15 },
      { header: "型号", key: "model", width: 15 },
      { header: "副品", key: "defective", width: 10 },
      { header: "SN码", key: "sn_code", width: 20 },
      { header: "退款状态", key: "status", width: 12 },
      { header: "创建时间", key: "created_at", width: 20 },
    ];
    returnOrders.forEach((item) => {
      returnSheet.addRow({
        date: item.date || "",
        platform: item.platform || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        phone: item.phone || "",
        address: item.address || "",
        price: item.price || "",
        after_sales_type: item.after_sales_type || "",
        after_sales_reason: item.after_sales_reason || "",
        remark: item.remark || "",
        return_logistics_no: item.return_logistics_no || "",
        warehouse_date: item.warehouse_date || "",
        model: item.model || "",
        defective: item.defective || "",
        sn_code: item.sn_code || "",
        status: item.status || "",
        created_at: item.created_at || "",
      });
    });
  }

  // 4. 导出补寄换货订单
  const { data: replaceOrders, error: replaceError } = await supabase
    .from("replace_orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (!replaceError && replaceOrders) {
    const replaceSheet = workbook.addWorksheet("补寄换货订单");
    replaceSheet.columns = [
      { header: "日期", key: "date", width: 15 },
      { header: "订单编号", key: "order_no", width: 25 },
      { header: "客户姓名", key: "customer_name", width: 15 },
      { header: "电话", key: "phone", width: 15 },
      { header: "地址", key: "address", width: 40 },
      { header: "原产品型号", key: "original_model", width: 15 },
      { header: "换货产品型号", key: "replace_model", width: 15 },
      { header: "换货数量", key: "replace_quantity", width: 10 },
      { header: "换货原因", key: "replace_reason", width: 20 },
      { header: "特殊备注", key: "special_note", width: 30 },
      { header: "平台", key: "platform", width: 15 },
      { header: "录入员", key: "recorder", width: 15 },
      { header: "寄出快递单号", key: "new_logistics_no", width: 20 },
      { header: "出库日期", key: "delivery_date", width: 15 },
      { header: "退回单号", key: "old_logistics_no", width: 20 },
      { header: "创建时间", key: "created_at", width: 20 },
    ];
    replaceOrders.forEach((item) => {
      replaceSheet.addRow({
        date: item.date || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        phone: item.phone || "",
        address: item.address || "",
        original_model: item.original_model || "",
        replace_model: item.replace_model || "",
        replace_quantity: item.replace_quantity || "",
        replace_reason: item.replace_reason || "",
        special_note: item.special_note || "",
        platform: item.platform || "",
        recorder: item.recorder || "",
        new_logistics_no: item.new_logistics_no || "",
        delivery_date: item.delivery_date || "",
        old_logistics_no: item.old_logistics_no || "",
        created_at: item.created_at || "",
      });
    });
  }

  // 5. 导出返现订单
  const { data: cashbackOrders, error: cashbackError } = await supabase
    .from("cashback_orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (!cashbackError && cashbackOrders) {
    const cashbackSheet = workbook.addWorksheet("返现订单");
    cashbackSheet.columns = [
      { header: "登记日期", key: "date", width: 15 },
      { header: "平台", key: "platform", width: 15 },
      { header: "订单号", key: "order_no", width: 25 },
      { header: "姓名", key: "customer_name", width: 15 },
      { header: "订单价格", key: "price", width: 12 },
      { header: "返现原因", key: "cashback_reason", width: 30 },
      { header: "返现金额", key: "cashback_amount", width: 12 },
      { header: "返现账号", key: "cashback_account", width: 25 },
      { header: "返现日期", key: "cashback_date", width: 15 },
      { header: "录入员", key: "recorder", width: 15 },
      { header: "创建时间", key: "created_at", width: 20 },
    ];
    cashbackOrders.forEach((item) => {
      cashbackSheet.addRow({
        date: item.date || "",
        platform: item.platform || "",
        order_no: item.order_no || "",
        customer_name: item.customer_name || "",
        price: item.price || "",
        cashback_reason: item.cashback_reason || "",
        cashback_amount: item.cashback_amount || "",
        cashback_account: item.cashback_account || "",
        cashback_date: item.cashback_date || "",
        recorder: item.recorder || "",
        created_at: item.created_at || "",
      });
    });
  }

  // 生成buffer
  const buffer = await workbook.xlsx.writeBuffer();

  // 上传到对象存储
  const filename = generateBackupFilename();
  const fileKey = await storage.uploadFile({
    fileContent: Buffer.from(buffer),
    fileName: filename,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });

  // 生成下载链接
  const downloadUrl = await storage.generatePresignedUrl({
    key: fileKey,
    expireTime: 604800, // 7天
  });

  return {
    success: true,
    backupId,
    filename,
    downloadUrl,
    stats: {
      salesStats: salesStats?.length || 0,
      afterSales: afterSales?.length || 0,
      returnOrders: returnOrders?.length || 0,
      replaceOrders: replaceOrders?.length || 0,
      cashbackOrders: cashbackOrders?.length || 0,
    },
    createdAt: workbookCreated,
  };
}

// GET: 执行定时备份（用于定时任务调用）
export async function GET(request: NextRequest) {
  // 验证API密钥
  if (!validateApiKey(request)) {
    return NextResponse.json(
      { 
        error: "Unauthorized", 
        message: "Invalid or missing backup API key",
        hint: "Add '?api_key=YOUR_API_KEY' or 'X-Backup-Key' header"
      }, 
      { status: 401 }
    );
  }

  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ 
      error: "Database not initialized",
      message: "Supabase client is not available"
    }, { status: 500 });
  }

  try {
    const result = await performBackup(supabase);
    
    return NextResponse.json({
      status: "success",
      message: "Backup completed successfully",
      ...result,
    });
  } catch (error) {
    console.error("[Backup Schedule] Error:", error);
    return NextResponse.json({
      status: "error",
      message: "Backup failed",
      error: error instanceof Error ? error.message : "Unknown error",
    }, { status: 500 });
  }
}

// POST: 手动触发备份
export async function POST(request: NextRequest) {
  // 验证API密钥
  if (!validateApiKey(request)) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Invalid or missing backup API key" }, 
      { status: 401 }
    );
  }

  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ error: "Database not initialized" }, { status: 500 });
  }

  try {
    const result = await performBackup(supabase);
    
    return NextResponse.json({
      status: "success",
      message: "Backup completed successfully",
      ...result,
    });
  } catch (error) {
    console.error("[Backup Schedule] Error:", error);
    return NextResponse.json({
      status: "error",
      message: "Backup failed",
      error: error instanceof Error ? error.message : "Unknown error",
    }, { status: 500 });
  }
}
