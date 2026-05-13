import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";

interface DbReturnOrder {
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
  refund_date: string | null;
  user_id: string | null;
  created_at: string;
  updated_at: string;
}

// 数据库字段映射到前端字段（与前端页面一致）
function mapToFrontend(record: DbReturnOrder) {
  return {
    refundDate: record.date || record.refund_date || "",  // 退款日期
    platform: record.platform || "",
    orderNo: record.order_no || "",
    customerName: record.customer_name || "",
    phone: record.phone || "",
    address: record.address || "",
    price: record.price || "",
    refundAmount: record.refund_amount || record.price || "",
    afterSalesType: record.after_sales_type || "退货",
    afterSalesReason: record.return_reason || "",  // 售后原因
    remark: record.remark || "",
    returnLogisticsNo: record.return_logistics_no || "",
    arrivalDate: record.arrival_date || "",
    model: record.model || "",
    snCode: record.sn_code || "",
    defective: record.defective || "",
    refundStatus: record.refund_status || "待处理",
    recorder: record.recorder || "",
    specialNote: record.special_note || "",
    customerServiceNote: record.customer_service_note || "",
  };
}

export async function GET(request: NextRequest) {
  try {
    console.log("[Return Export] 开始导出退货订单");
    const supabase = getSupabaseClient();
    const searchParams = request.nextUrl.searchParams;

    const search = searchParams.get("search") || "";
    const platform = searchParams.get("platform") || "";
    const refundStatus = searchParams.get("refundStatus") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    console.log("[Return Export] 筛选参数:", { search, platform, refundStatus, startDate, endDate });

    if (!supabase) {
      console.error("[Return Export] 数据库未初始化");
      return NextResponse.json({ success: false, error: "数据库未初始化" }, { status: 500 });
    }

    const { data: orders, error } = await supabase
      .from("return_orders")
      .select("*");

    if (error) {
      console.error("[Return Export] 查询错误:", error);
      return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
    }

    console.log("[Return Export] 查询到订单数量:", orders?.length || 0);

    let orderList: DbReturnOrder[] = (orders || []) as DbReturnOrder[];

    // Apply filters (与列表API一致)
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
      console.log("[Return Export] 筛选后无数据");
      return NextResponse.json({ success: false, error: "没有数据可导出" }, { status: 400 });
    }

    console.log("[Return Export] 筛选后订单数量:", orderList.length);

    // 映射到前端字段名
    const mappedOrders = orderList.map(mapToFrontend);
    console.log("[Return Export] 映射后数据示例:", mappedOrders[0]);

    // 按平台分组（规范化平台名称，去除前后空格，统一大小写处理）
    const platformGroups: Record<string, typeof mappedOrders> = {};
    const platformNameMap: Record<string, string> = {}; // 用于跟踪已存在的平台名称（不区分大小写）
    
    mappedOrders.forEach((order) => {
      const originalName = (order.platform || "未分类").trim();
      const lowerName = originalName.toLowerCase();
      
      // 检查是否已有相同名称（不区分大小写）
      if (platformNameMap[lowerName]) {
        // 使用已存在的平台名称
        const existingName = platformNameMap[lowerName];
        if (!platformGroups[existingName]) {
          platformGroups[existingName] = [];
        }
        platformGroups[existingName].push(order);
      } else {
        // 新平台名称
        platformNameMap[lowerName] = originalName;
        if (!platformGroups[originalName]) {
          platformGroups[originalName] = [];
        }
        platformGroups[originalName].push(order);
      }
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
        (sum, o) => sum + (parseFloat(o.refundAmount) || 0),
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

    // 为每个平台创建 sheet（确保名称唯一，不区分大小写）
    const usedSheetNames = new Set<string>();
    Object.entries(platformGroups).forEach(([platformName, orders]) => {
      let sheetName = platformName.trim().substring(0, 31);
      // 如果工作表名称已存在（不区分大小写），添加后缀
      let suffix = 1;
      while (usedSheetNames.has(sheetName.toLowerCase())) {
        const baseName = platformName.trim().substring(0, 28);
        sheetName = `${baseName}_${suffix}`;
        suffix++;
      }
      usedSheetNames.add(sheetName.toLowerCase());
      
      const sheet = workbook.addWorksheet(sheetName);
      
      // 设置列（与前端页面显示一致）
      sheet.columns = [
        { header: "退款日期", key: "refundDate", width: 12 },
        { header: "购货平台", key: "platform", width: 15 },
        { header: "订单编号", key: "orderNo", width: 20 },
        { header: "客户姓名", key: "customerName", width: 12 },
        { header: "电话", key: "phone", width: 15 },
        { header: "地址", key: "address", width: 30 },
        { header: "退款金额", key: "refundAmount", width: 12 },
        { header: "售后类型", key: "afterSalesType", width: 12 },
        { header: "售后原因", key: "afterSalesReason", width: 20 },
        { header: "特殊备注", key: "specialNote", width: 20 },
        { header: "客服备注", key: "customerServiceNote", width: 20 },
        { header: "退回物流单号", key: "returnLogisticsNo", width: 20 },
        { header: "到仓日期", key: "arrivalDate", width: 12 },
        { header: "型号", key: "model", width: 15 },
        { header: "SN码", key: "snCode", width: 20 },
        { header: "副品", key: "defective", width: 8 },
        { header: "退款状态", key: "refundStatus", width: 10 },
        { header: "录入员", key: "recorder", width: 10 },
      ];

      // 设置表头样式
      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      // 添加数据（只添加columns中定义的列）
      orders.forEach((order) => {
        sheet.addRow({
          refundDate: order.refundDate,
          platform: order.platform,
          orderNo: order.orderNo,
          customerName: order.customerName,
          phone: order.phone,
          address: order.address,
          refundAmount: order.refundAmount,
          afterSalesType: order.afterSalesType,
          afterSalesReason: order.afterSalesReason,
          specialNote: order.specialNote,
          customerServiceNote: order.customerServiceNote,
          returnLogisticsNo: order.returnLogisticsNo,
          arrivalDate: order.arrivalDate,
          model: order.model,
          snCode: order.snCode,
          defective: order.defective,
          refundStatus: order.refundStatus,
          recorder: order.recorder,
        });
      });

      // 添加合计行
      const platformTotal = orders.reduce(
        (sum, o) => sum + (parseFloat(o.refundAmount) || 0),
        0
      );
      sheet.addRow({
        orderNo: "合计",
        refundAmount: platformTotal.toFixed(2),
      });
      sheet.getRow(sheet.rowCount).font = { bold: true };
    });

    // 生成文件
    console.log("[Return Export] 开始生成Excel文件");
    const buffer = await workbook.xlsx.writeBuffer();
    console.log("[Return Export] Excel文件生成成功, 大小:", buffer.byteLength, "bytes");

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
