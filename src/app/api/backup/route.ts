import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";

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

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { success: false, message: "数据库未配置" },
        { status: 500 }
      );
    }

    const workbook = new ExcelJS.Workbook();
    const stats: Record<string, number> = {};

    // 1. 导出销售订单管理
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

    // 2. 导出售后订单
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

    // 3. 导出退货订单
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

    // 4. 导出补发订单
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

    // 5. 导出返现订单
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

    // 6. 导出发票订单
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

    // 生成 Excel 文件
    const buffer = await workbook.xlsx.writeBuffer();
    const fileName = `系统备份_${new Date().toISOString().split("T")[0]}.xlsx`;

    // 返回 Excel 文件流供浏览器下载
    return new NextResponse(buffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "X-Backup-Stats": JSON.stringify(stats),
      },
    });
  } catch (error) {
    console.error("备份导出失败:", error);
    return NextResponse.json(
      { success: false, message: "备份导出失败" },
      { status: 500 }
    );
  }
}
