import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";
import { S3Storage } from "coze-coding-dev-sdk";

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  bucketName: process.env.COZE_BUCKET_NAME,
});

// 导出所有数据
export async function GET(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ error: "Database not initialized" }, { status: 500 });
  }

  try {
    const workbook = new ExcelJS.Workbook();

    // 1. 导出销售订单管理
    const { data: salesStats } = await supabase
      .from("sales_stats")
      .select("*", { count: "exact" })
      .range(0, 100000)
      .order("date", { ascending: false });

    if (salesStats && salesStats.length > 0) {
      const sheet = workbook.addWorksheet("销售订单");
      // 列顺序与页面导出汇总保持一致
      sheet.columns = [
        { header: "日期", key: "date", width: 15 },
        { header: "平台", key: "platform", width: 20 },
        { header: "型号", key: "model", width: 20 },
        { header: "数量", key: "quantity", width: 10 },
        { header: "均价", key: "avg_price", width: 12 },
        { header: "总价", key: "total_price", width: 15 },
        { header: "仓库", key: "warehouse", width: 20 },
        { header: "客服备注", key: "customer_service_note", width: 30 },
        { header: "核对状态", key: "verified", width: 12 },
      ];
      salesStats.forEach((item) => {
        sheet.addRow({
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

    // 2. 导出售后订单
    const { data: afterSales } = await supabase
      .from("after_sales_orders")
      .select("*", { count: "exact" })
      .range(0, 100000)
      .order("created_at", { ascending: false });

    if (afterSales && afterSales.length > 0) {
      const sheet = workbook.addWorksheet("售后订单");
      // 列顺序与页面导出汇总保持一致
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
      afterSales.forEach((item, index) => {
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

    // 3. 导出退货订单
    const { data: returnOrders } = await supabase
      .from("return_orders")
      .select("*", { count: "exact" })
      .range(0, 100000)
      .order("created_at", { ascending: false });

    if (returnOrders && returnOrders.length > 0) {
      const sheet = workbook.addWorksheet("退货订单");
      // 列顺序与页面导出汇总保持一致
      sheet.columns = [
        { header: "退款日期", key: "date", width: 15 },
        { header: "购货平台", key: "platform", width: 15 },
        { header: "订单号", key: "order_no", width: 25 },
        { header: "客户姓名", key: "customer_name", width: 15 },
        { header: "电话", key: "phone", width: 15 },
        { header: "地址", key: "address", width: 40 },
        { header: "退款金额", key: "refund_amount", width: 12 },
        { header: "售后类型", key: "after_sales_type", width: 12 },
        { header: "售后原因", key: "return_reason", width: 25 },
        { header: "特殊备注", key: "special_note", width: 30 },
        { header: "客服备注", key: "customer_service_note", width: 30 },
        { header: "退回物流单号", key: "return_logistics_no", width: 22 },
        { header: "到仓日期", key: "arrival_date", width: 15 },
        { header: "型号", key: "model", width: 15 },
        { header: "SN码", key: "sn_code", width: 20 },
        { header: "副品", key: "defective", width: 10 },
        { header: "退款状态", key: "refund_status", width: 12 },
        { header: "录入员", key: "recorder", width: 12 },
      ];
      returnOrders.forEach((item) => {
        sheet.addRow({
          date: item.date || "",
          platform: item.platform || "",
          order_no: item.order_no || "",
          customer_name: item.customer_name || "",
          phone: item.phone || "",
          address: item.address || "",
          refund_amount: item.refund_amount || "",
          after_sales_type: item.after_sales_type || "退货",
          return_reason: item.return_reason || "",
          special_note: item.special_note || "",
          customer_service_note: item.customer_service_note || "",
          return_logistics_no: item.return_logistics_no || "",
          arrival_date: item.arrival_date || "",
          model: item.model || "",
          sn_code: item.sn_code || "",
          defective: item.defective || "",
          refund_status: item.refund_status || "",
          recorder: item.recorder || "",
        });
      });
    }

    // 4. 导出补发订单
    const { data: replaceOrders } = await supabase
      .from("replace_orders")
      .select("*", { count: "exact" })
      .range(0, 100000)
      .order("created_at", { ascending: false });

    if (replaceOrders && replaceOrders.length > 0) {
      const sheet = workbook.addWorksheet("补发订单");
      // 列顺序与页面导出汇总保持一致
      sheet.columns = [
        { header: "平台", key: "platform", width: 15 },
        { header: "订单编号", key: "order_no", width: 25 },
        { header: "姓名", key: "customer_name", width: 15 },
        { header: "电话", key: "phone", width: 15 },
        { header: "地址", key: "address", width: 40 },
        { header: "型号", key: "model", width: 15 },
        { header: "副品", key: "defective", width: 10 },
        { header: "售后类型", key: "after_sales_type", width: 12 },
        { header: "售后原因", key: "replace_reason", width: 25 },
        { header: "寄出快递单号", key: "new_logistics_no", width: 22 },
        { header: "出库日期", key: "delivery_date", width: 15 },
        { header: "特殊备注", key: "special_note", width: 30 },
        { header: "录入员", key: "recorder", width: 12 },
        { header: "退回单号", key: "old_logistics_no", width: 22 },
      ];
      replaceOrders.forEach((item) => {
        sheet.addRow({
          platform: item.platform || "",
          order_no: item.order_no || "",
          customer_name: item.customer_name || "",
          phone: item.phone || "",
          address: item.address || "",
          model: item.model || "",
          defective: item.defective || "",
          after_sales_type: item.after_sales_type || "",
          replace_reason: item.replace_reason || "",
          new_logistics_no: item.new_logistics_no || "",
          delivery_date: item.delivery_date || "",
          special_note: item.special_note || "",
          recorder: item.recorder || "",
          old_logistics_no: item.old_logistics_no || "",
        });
      });
    }

    // 5. 导出返现订单
    const { data: cashbackOrders } = await supabase
      .from("cashback_orders")
      .select("*")
      .range(0, 100000)
      .order("created_at", { ascending: false });

    if (cashbackOrders && cashbackOrders.length > 0) {
      const sheet = workbook.addWorksheet("返现订单");
      // 列顺序与页面导出汇总保持一致
      sheet.columns = [
        { header: "登记日期", key: "date", width: 15 },
        { header: "平台", key: "platform", width: 15 },
        { header: "订单号", key: "order_no", width: 25 },
        { header: "姓名", key: "customer_name", width: 15 },
        { header: "订单价格", key: "price", width: 12 },
        { header: "返现原因", key: "cashback_reason", width: 30 },
        { header: "返现金额", key: "cashback_amount", width: 12 },
        { header: "返现账号", key: "cashback_account", width: 25 },
        { header: "返现日期", key: "cashback_date", width: 15 },
        { header: "账套", key: "account_set", width: 15 },
        { header: "聊天凭证", key: "chat_screenshot", width: 20 },
        { header: "录入员", key: "recorder", width: 12 },
      ];
      cashbackOrders.forEach((item) => {
        sheet.addRow({
          date: item.date || "",
          platform: item.platform || "",
          order_no: item.order_no || "",
          customer_name: item.customer_name || "",
          price: item.price || "",
          cashback_reason: item.cashback_reason || "",
          cashback_amount: item.cashback_amount || "",
          cashback_account: item.cashback_account || "",
          cashback_date: item.cashback_date || "",
          account_set: item.account_set || "",
          chat_screenshot: item.chat_screenshot ? "【图片】" : "",
          recorder: item.recorder || "",
        });
      });
    }

    // 6. 导出发票订单
    const { data: invoiceOrders } = await supabase
      .from("invoice_orders")
      .select("*")
      .range(0, 100000)
      .order("date", { ascending: false });

    if (invoiceOrders && invoiceOrders.length > 0) {
      const sheet = workbook.addWorksheet("发票订单");
      sheet.columns = [
        { header: "登记日期", key: "date", width: 15 },
        { header: "平台", key: "platform", width: 15 },
        { header: "订单号", key: "order_no", width: 25 },
        { header: "型号", key: "model", width: 15 },
        { header: "开票金额", key: "invoice_amount", width: 12 },
        { header: "发票抬头", key: "invoice_info", width: 30 },
        { header: "邮箱号", key: "email", width: 25 },
        { header: "开票日期", key: "invoice_date", width: 15 },
        { header: "客服备注", key: "customer_service_note", width: 30 },
        { header: "录入员", key: "recorder", width: 12 },
      ];
      invoiceOrders.forEach((item) => {
        sheet.addRow({
          date: item.date || "",
          platform: item.platform || "",
          order_no: item.order_no || "",
          model: item.model || "",
          invoice_amount: item.invoice_amount || "",
          invoice_info: item.invoice_info || "",
          email: item.email || "",
          invoice_date: item.invoice_date || "",
          customer_service_note: item.customer_service_note || "",
          recorder: item.recorder || "",
        });
      });
    }

    // 生成Excel buffer
    const buffer = await workbook.xlsx.writeBuffer();

    // 上传到对象存储
    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    const fileName = `backups/orders_backup_${dateStr}.xlsx`;

    const fileKey = await storage.uploadFile({
      fileContent: Buffer.from(buffer),
      fileName: fileName,
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    // 生成下载链接（7天有效期）
    const downloadUrl = await storage.generatePresignedUrl({
      key: fileKey,
      expireTime: 604800,
    });

    // 统计各表数据量
    const stats = {
      salesStats: salesStats?.length || 0,
      afterSales: afterSales?.length || 0,
      returnOrders: returnOrders?.length || 0,
      replaceOrders: replaceOrders?.length || 0,
      cashbackOrders: cashbackOrders?.length || 0,
      invoiceOrders: invoiceOrders?.length || 0,
    };

    // 保存备份历史到数据库
    const url = new URL(request.url);
    const backupType = url.searchParams.get('backupType') || 'manual';
    const historyFileName = backupType === 'scheduled' 
      ? `auto_backup_${dateStr}_${Date.now()}.xlsx`
      : `manual_backup_${dateStr}_${Date.now()}.xlsx`;
    
    try {
      await supabase.from("backup_history").insert({
        file_name: historyFileName,
        file_path: fileKey,
        file_size: buffer.byteLength,
        backup_type: backupType,
        download_url: downloadUrl,
      });
      console.log(`[Backup] 已保存备份历史: ${historyFileName}`);
    } catch (historyError) {
      console.error("[Backup] 保存历史记录失败:", historyError);
    }

    return NextResponse.json({
      success: true,
      message: `备份成功，共 ${stats.salesStats + stats.afterSales + stats.returnOrders + stats.replaceOrders + stats.cashbackOrders + stats.invoiceOrders} 条数据`,
      stats,
      downloadUrl,
      backupTime: new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }),
    });
  } catch (error: unknown) {
    console.error("[Backup] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "备份失败" },
      { status: 500 }
    );
  }
}
