import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { queryTable } from "@/storage/database/supabase-client";

const COLUMNS = [
  { header: "序号", key: "index", width: 8 },
  { header: "日期", key: "date", width: 12 },
  { header: "平台", key: "platform", width: 12 },
  { header: "订单编号", key: "orderNo", width: 22 },
  { header: "姓名", key: "customerName", width: 12 },
  { header: "电话", key: "phone", width: 18 },
  { header: "地址", key: "address", width: 40 },
  { header: "价格", key: "price", width: 12 },
  { header: "售后类型", key: "afterSalesType", width: 10 },
  { header: "售后原因", key: "afterSalesReason", width: 25 },
  { header: "退回物流单号", key: "returnLogisticsNo", width: 22 },
  { header: "特殊备注", key: "specialNote", width: 25 },
  { header: "型号", key: "model", width: 15 },
  { header: "副品", key: "defective", width: 12 },
  { header: "客服备注", key: "customerServiceNote", width: 25 },
  { header: "发货时间", key: "deliveryTime", width: 15 },
  { header: "录入员", key: "recorder", width: 10 },
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { orderIds } = body;

    let orders: any[];
    if (orderIds && orderIds.length > 0) {
      // Get selected orders
      orders = [];
      for (const id of orderIds) {
        const result = await queryTable("after_sales_orders", { id });
        if (result && result.length > 0) {
          orders.push(result[0]);
        }
      }
    } else {
      // Get all orders
      orders = await queryTable("after_sales_orders");
    }

    // Create workbook
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("售后订单");

    // Set header style
    const headerRow = worksheet.addRow(COLUMNS.map((c) => c.header));
    headerRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1E3A5F" },
      };
      cell.font = {
        color: { argb: "FFFFFFFF" },
        bold: true,
        size: 11,
      };
      cell.alignment = {
        horizontal: "center",
        vertical: "middle",
      };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    // Add data rows
    orders.forEach((order: any, index: number) => {
      const row = worksheet.addRow([
        index + 1,
        order.date || "",
        order.platform || "",
        order.orderNo || order.order_no || "",
        order.customerName || order.customer_name || "",
        order.phone || "",
        order.address || "",
        order.price || "",
        order.afterSalesType || order.after_sales_type || "",
        order.afterSalesReason || order.after_sales_reason || "",
        order.returnLogisticsNo || order.return_logistics_no || "",
        order.specialNote || order.special_note || "",
        order.model || "",
        order.defective || "",
        order.customerServiceNote || order.customer_service_note || "",
        order.deliveryTime || order.delivery_time || "",
        order.recorder || "",
      ]);

      row.eachCell((cell) => {
        cell.alignment = {
          horizontal: "left",
          vertical: "middle",
        };
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };
        // Alternate row colors
        if (index % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF5F5F5" },
          };
        }
      });
    });

    // Set column widths
    COLUMNS.forEach((col, index) => {
      worksheet.getColumn(index + 1).width = col.width;
    });

    // Generate buffer - use Node.js Buffer for Next.js API routes
    const buffer = await workbook.xlsx.writeBuffer() as ArrayBuffer;
    
    // Convert to base64 for safe transport
    const base64 = Buffer.from(buffer).toString("base64");

    return NextResponse.json({
      success: true,
      data: base64,
      filename: `售后订单_${new Date().toISOString().split("T")[0]}.xlsx`,
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { success: false, error: "导出失败" },
      { status: 500 }
    );
  }
}
