import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const platform = searchParams.get("platform") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    const supabase = getSupabaseClient();
    let orders: any[] = [];

    if (supabase) {
      let query = supabase
        .from("invoice_orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (search) {
        query = query.or(`order_no.ilike.%${search}%,invoice_info.ilike.%${search}%,email.ilike.%${search}%`);
      }
      if (platform) {
        query = query.eq("platform", platform);
      }
      if (startDate) {
        query = query.gte("date", startDate);
      }
      if (endDate) {
        query = query.lte("date", endDate);
      }

      const { data, error } = await query;
      if (error) throw error;
      orders = data || [];
    }

    // 创建工作簿
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "视感科技客服数据中心";
    workbook.created = new Date();

    // 定义表头
    const headers = [
      "登记日期", "平台", "订单号", "型号", "开票金额", 
      "邮箱号", "开票日期", "发票抬头", "客服备注", "录入员"
    ];

    // 设置列宽
    const columnWidths = [
      { width: 12 },  // 登记日期
      { width: 12 },  // 平台
      { width: 20 },  // 订单号
      { width: 15 },  // 型号
      { width: 12 },  // 开票金额
      { width: 25 },  // 邮箱号
      { width: 12 },  // 开票日期
      { width: 40 },  // 发票抬头
      { width: 30 },  // 客服备注
      { width: 10 },  // 录入员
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
          order.model || "",
          order.invoice_amount || "",
          order.email || "",
          order.invoice_date || "",
          order.invoice_info || "",
          order.customer_service_note || "",
          order.recorder || "",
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
      const totalAmount = sheetOrders.reduce((sum, o) => sum + (parseFloat(o.invoice_amount) || 0), 0);
      const totalRow = worksheet.addRow([
        "", "", "", "合计", totalAmount.toFixed(2), "", "", "", "", ""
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
    summarySheet.columns = [
      { width: 15 },  // 平台
      { width: 12 },  // 订单数
      { width: 15 },  // 开票金额合计
    ];

    const summaryHeaderRow = summarySheet.addRow(["平台", "订单数", "开票金额合计"]);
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

    let grandTotal = 0;
    const platformNames = Object.keys(platformGroups).sort();
    
    platformNames.forEach((platformName) => {
      const platformOrders = platformGroups[platformName];
      const platformTotal = platformOrders.reduce((sum, o) => sum + (parseFloat(o.invoice_amount) || 0), 0);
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

    // 添加未分类平台的数据
    if (noPlatformOrders.length > 0) {
      const noPlatformTotal = noPlatformOrders.reduce((sum, o) => sum + (parseFloat(o.invoice_amount) || 0), 0);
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

    // 添加合计行
    const totalRow = summarySheet.addRow(["总计", orders.length, grandTotal.toFixed(2)]);
    totalRow.font = { bold: true };
    totalRow.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
    });

    // 为每个平台创建单独的sheet
    platformNames.forEach((platformName) => {
      const sheetName = platformName.replace(/[\\/*?:[\]]/g, '_').substring(0, 31); // Excel sheet名称限制
      createSheet(sheetName, platformGroups[platformName]);
    });

    // 添加未分类订单的sheet
    if (noPlatformOrders.length > 0) {
      createSheet("未分类", noPlatformOrders);
    }

    // 生成 Excel 文件
    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="invoice_export_${new Date().toISOString().split('T')[0].replace(/-/g, '')}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json({ error: "导出失败" }, { status: 500 });
  }
}
