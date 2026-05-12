import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";

interface ReturnOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  refund_amount: string | null;
  return_reason: string | null;
  return_logistics_no: string | null;
  model: string | null;
  price: string | null;
  special_note: string | null;
  refund_status: string | null;
  recorder: string | null;
  after_sales_reason: string | null;
  after_sales_type: string | null;
  remark: string | null;
  arrival_date: string | null;
  defective: string | null;
  sn_code: string | null;
  customer_service_note: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const searchParams = request.nextUrl.searchParams;

    const search = searchParams.get("search") || "";
    const platform = searchParams.get("platform") || "";
    const refundStatus = searchParams.get("refundStatus") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    if (!supabase) {
      return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
    }

    const { data: orders, error } = await supabase
      .from("return_orders")
      .select("*");

    if (error) {
      console.error("Query error:", error);
      return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
    }

    let orderList: ReturnOrder[] = (orders || []) as ReturnOrder[];

    // Apply filters
    if (search) {
      const lowerSearch = search.toLowerCase();
      orderList = orderList.filter(
        (o) =>
          o.order_no?.toLowerCase().includes(lowerSearch) ||
          o.customer_name?.toLowerCase().includes(lowerSearch) ||
          o.phone?.includes(search) ||
          o.return_logistics_no?.toLowerCase().includes(lowerSearch)
      );
    }

    if (platform) {
      orderList = orderList.filter((o) => o.platform === platform);
    }

    if (refundStatus) {
      orderList = orderList.filter((o) => o.refund_status === refundStatus);
    }

    if (startDate) {
      orderList = orderList.filter((o) => o.arrival_date && o.arrival_date >= startDate);
    }

    if (endDate) {
      orderList = orderList.filter((o) => o.arrival_date && o.arrival_date <= endDate);
    }

    if (orderList.length === 0) {
      return NextResponse.json({ success: false, error: "没有数据可导出" });
    }

    // 按平台分组
    const platformGroups: Record<string, ReturnOrder[]> = {};
    orderList.forEach((order) => {
      const platformName = order.platform || "未分类";
      if (!platformGroups[platformName]) {
        platformGroups[platformName] = [];
      }
      platformGroups[platformName].push(order);
    });

    // 创建工作簿
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "视感科技订单管理系统";
    workbook.created = new Date();

    // 创建汇总 sheet
    const summarySheet = workbook.addWorksheet("汇总");
    summarySheet.columns = [
      { header: "平台", key: "platform", width: 20 },
      { header: "订单数", key: "count", width: 12 },
      { header: "退款金额合计", key: "totalAmount", width: 15 },
    ];

    // 设置表头样式
    summarySheet.getRow(1).font = { bold: true };
    summarySheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    };

    let totalCount = 0;
    let totalAmount = 0;

    // 添加各平台汇总数据
    Object.entries(platformGroups).forEach(([platformName, orders]) => {
      const platformTotal = orders.reduce(
        (sum, o) => sum + (parseFloat(o.refund_amount || "0") || 0),
        0
      );
      summarySheet.addRow({
        platform: platformName,
        count: orders.length,
        totalAmount: platformTotal.toFixed(2),
      });
      totalCount += orders.length;
      totalAmount += platformTotal;
    });

    // 添加合计行
    summarySheet.addRow({
      platform: "合计",
      count: totalCount,
      totalAmount: totalAmount.toFixed(2),
    });
    summarySheet.getRow(summarySheet.rowCount).font = { bold: true };

    // 为每个平台创建 sheet
    Object.entries(platformGroups).forEach(([platformName, orders]) => {
      const sheet = workbook.addWorksheet(platformName.substring(0, 31)); // Excel sheet 名称最多31个字符
      
      // 设置列
      sheet.columns = [
        { header: "退款日期", key: "date", width: 12 },
        { header: "购货平台", key: "platform", width: 15 },
        { header: "订单号", key: "order_no", width: 20 },
        { header: "客户姓名", key: "customer_name", width: 12 },
        { header: "电话", key: "phone", width: 15 },
        { header: "地址", key: "address", width: 30 },
        { header: "价格", key: "price", width: 12 },
        { header: "退款金额", key: "refund_amount", width: 12 },
        { header: "售后类型", key: "after_sales_type", width: 12 },
        { header: "售后原因", key: "after_sales_reason", width: 20 },
        { header: "退货原因", key: "return_reason", width: 20 },
        { header: "备注", key: "remark", width: 20 },
        { header: "特殊备注", key: "special_note", width: 20 },
        { header: "客服备注", key: "customer_service_note", width: 20 },
        { header: "退回物流单号", key: "return_logistics_no", width: 20 },
        { header: "到仓日期", key: "arrival_date", width: 12 },
        { header: "型号", key: "model", width: 15 },
        { header: "SN码", key: "sn_code", width: 20 },
        { header: "副品", key: "defective", width: 8 },
        { header: "退款状态", key: "refund_status", width: 10 },
        { header: "录入员", key: "recorder", width: 10 },
      ];

      // 设置表头样式
      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      // 添加数据
      orders.forEach((order) => {
        sheet.addRow({
          date: order.date || "",
          platform: order.platform || "",
          order_no: order.order_no || "",
          customer_name: order.customer_name || "",
          phone: order.phone || "",
          address: order.address || "",
          price: order.price || "",
          refund_amount: order.refund_amount || "",
          after_sales_type: order.after_sales_type || "",
          after_sales_reason: order.after_sales_reason || "",
          return_reason: order.return_reason || "",
          remark: order.remark || "",
          special_note: order.special_note || "",
          customer_service_note: order.customer_service_note || "",
          return_logistics_no: order.return_logistics_no || "",
          arrival_date: order.arrival_date || "",
          model: order.model || "",
          sn_code: order.sn_code || "",
          defective: order.defective || "",
          refund_status: order.refund_status || "",
          recorder: order.recorder || "",
        });
      });

      // 添加合计行
      const platformTotal = orders.reduce(
        (sum, o) => sum + (parseFloat(o.refund_amount || "0") || 0),
        0
      );
      sheet.addRow({
        order_no: "合计",
        refund_amount: platformTotal.toFixed(2),
      });
      sheet.getRow(sheet.rowCount).font = { bold: true };
    });

    // 生成文件
    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `return_orders_export_${new Date().toISOString().split("T")[0].replace(/-/g, "")}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ success: false, error: "导出失败" });
  }
}
