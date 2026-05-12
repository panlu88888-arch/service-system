import { NextRequest, NextResponse } from "next/server";
import { queryTable } from "@/storage/database/memory-store";
import ExcelJS from "exceljs";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const platform = searchParams.get("platform") || "";
    const refundStatus = searchParams.get("refundStatus") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    // 使用 memory-store 获取数据
    let orders: any[] = await queryTable("return_orders") || [];

    // 按到仓时间降序排序
    orders.sort((a: any, b: any) => {
      const dateA = a.arrival_date || "";
      const dateB = b.arrival_date || "";
      if (dateA && dateB) {
        return dateB.localeCompare(dateA);
      }
      if (dateA) return -1;
      if (dateB) return 1;
      return 0;
    });

    // Apply filters
    if (search) {
      const lowerSearch = search.toLowerCase();
      orders = orders.filter(
        (o: any) =>
          o.order_no?.toLowerCase().includes(lowerSearch) ||
          o.customer_name?.toLowerCase().includes(lowerSearch) ||
          o.phone?.includes(search) ||
          o.return_logistics_no?.toLowerCase().includes(lowerSearch)
      );
    }
    if (platform) {
      orders = orders.filter((o: any) => o.platform === platform);
    }
    if (refundStatus) {
      orders = orders.filter((o: any) => o.refund_status === refundStatus);
    }
    if (startDate) {
      orders = orders.filter((o: any) => o.date && o.date >= startDate);
    }
    if (endDate) {
      orders = orders.filter((o: any) => o.date && o.date <= endDate);
    }

    // 创建工作簿
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "视感科技客服数据中心";
    workbook.created = new Date();

    // 定义表头
    const headers = [
      "退款日期", "购货平台", "订单号", "客户姓名", "电话", "地址",
      "退款金额", "售后类型", "售后原因", "备注", "退回物流单号",
      "到仓日期", "型号", "SN码", "副品", "退款状态"
    ];

    // 设置列宽
    const columnWidths = [
      { width: 12 },  // 退款日期
      { width: 12 },  // 购货平台
      { width: 20 },  // 订单号
      { width: 10 },  // 客户姓名
      { width: 15 },  // 电话
      { width: 30 },  // 地址
      { width: 10 },  // 退款金额
      { width: 10 },  // 售后类型
      { width: 15 },  // 售后原因
      { width: 20 },  // 备注
      { width: 18 },  // 退回物流单号
      { width: 12 },  // 到仓日期
      { width: 15 },  // 型号
      { width: 20 },  // SN码
      { width: 8 },   // 副品
      { width: 10 },  // 退款状态
    ];

    // 创建添加工作表的通用函数
    function createSheet(sheetName: string, sheetOrders: any[]) {
      const worksheet = workbook.addWorksheet(sheetName);

      // 添加表头行
      const headerRow = worksheet.addRow(headers);
      headerRow.eachCell((cell) => {
        cell.font = { bold: true };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE0E0E0" }
        };
        cell.alignment = { horizontal: "center", vertical: "middle" };
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" }
        };
      });

      // 设置列宽
      worksheet.columns = columnWidths;

      // 添加数据行
      sheetOrders.forEach((order) => {
        const row = worksheet.addRow([
          order.date || "",
          order.platform || "",
          order.order_no || "",
          order.customer_name || "",
          order.phone || "",
          order.address || "",
          order.refund_amount || "",
          order.after_sales_type || "",
          order.after_sales_reason || "",
          order.remark || "",
          order.return_logistics_no || "",
          order.arrival_date || "",
          order.model || "",
          order.sn_code || "",
          order.defective || "",
          order.refund_status || "",
        ]);

        // 设置单元格样式
        row.eachCell((cell) => {
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" }
          };
          cell.alignment = { vertical: "middle" };
        });
      });

      // 添加合计行
      const totalAmount = sheetOrders.reduce((sum, o) => sum + (parseFloat(o.refund_amount) || 0), 0);
      const totalRow = worksheet.addRow([
        "", "", "", "", "", "合计", totalAmount.toFixed(2), "", "", "", "", "", "", "", "", ""
      ]);
      totalRow.font = { bold: true };
      totalRow.eachCell((cell) => {
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" }
        };
      });

      return totalAmount;
    }

    // 按平台分组
    const platformGroups: Record<string, any[]> = {};
    const noPlatformOrders: any[] = [];

    orders.forEach((order) => {
      if (order.platform) {
        if (!platformGroups[order.platform]) {
          platformGroups[order.platform] = [];
        }
        platformGroups[order.platform].push(order);
      } else {
        noPlatformOrders.push(order);
      }
    });

    // 创建汇总sheet（第一个sheet）
    const summarySheet = workbook.addWorksheet("汇总");
    const summaryHeaders = ["平台", "订单数", "退款金额合计"];
    const summaryHeaderRow = summarySheet.addRow(summaryHeaders);
    summaryHeaderRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" }
      };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
    });

    summarySheet.columns = [
      { width: 15 },  // 平台
      { width: 10 },  // 订单数
      { width: 15 },  // 退款金额合计
    ];

    let grandTotal = 0;

    // 添加各平台汇总数据
    Object.keys(platformGroups).sort().forEach((platformName) => {
      const platformOrders = platformGroups[platformName];
      const platformTotal = platformOrders.reduce((sum, o) => sum + (parseFloat(o.refund_amount) || 0), 0);
      grandTotal += platformTotal;

      const row = summarySheet.addRow([platformName, platformOrders.length, platformTotal.toFixed(2)]);
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" }
        };
      });
    });

    // 添加未分类汇总
    if (noPlatformOrders.length > 0) {
      const noPlatformTotal = noPlatformOrders.reduce((sum, o) => sum + (parseFloat(o.refund_amount) || 0), 0);
      grandTotal += noPlatformTotal;

      const row = summarySheet.addRow(["未分类", noPlatformOrders.length, noPlatformTotal.toFixed(2)]);
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" }
        };
      });
    }

    // 添加总计行
    const totalRow = summarySheet.addRow(["总计", orders.length, grandTotal.toFixed(2)]);
    totalRow.font = { bold: true };
    totalRow.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFF0E0" }
      };
    });

    // 为每个平台创建独立的sheet
    Object.keys(platformGroups).sort().forEach((platformName) => {
      // Excel sheet名称最多31个字符，且不能包含特殊字符
      let sheetName = platformName.replace(/[\\/*?:[\]]/g, "").substring(0, 31);
      if (!sheetName) sheetName = "未知平台";
      createSheet(sheetName, platformGroups[platformName]);
    });

    // 创建未分类sheet
    if (noPlatformOrders.length > 0) {
      createSheet("未分类", noPlatformOrders);
    }

    // 生成Excel文件
    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="退货订单汇总_${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ success: false, error: "导出失败" }, { status: 500 });
  }
}
