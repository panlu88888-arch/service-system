import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { orderStore } from "@/lib/store";
import { Order } from "@/types/order";

const COLUMNS = [
  { header: "序号", key: "index", width: 8 },
  { header: "日期", key: "date", width: 12 },
  { header: "购货平台", key: "platform", width: 12 },
  { header: "订单编号", key: "orderNo", width: 20 },
  { header: "客户姓名", key: "customerName", width: 12 },
  { header: "电话", key: "phone", width: 15 },
  { header: "地址", key: "address", width: 30 },
  { header: "价格", key: "price", width: 10 },
  { header: "售后类型", key: "afterSalesType", width: 10 },
  { header: "售后原因", key: "afterSalesReason", width: 20 },
  { header: "退回物流单号", key: "returnLogisticsNo", width: 20 },
  { header: "特殊备注", key: "specialNote", width: 20 },
  { header: "平台", key: "platform2", width: 12 },
  { header: "型号", key: "model", width: 15 },
  { header: "发货时间", key: "deliveryTime", width: 15 },
  { header: "录入员", key: "recorder", width: 10 },
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { orderIds } = body;

    let orders: Order[];
    if (orderIds && orderIds.length > 0) {
      orders = orderIds
        .map((id: string) => orderStore.getById(id))
        .filter(Boolean) as Order[];
    } else {
      orders = orderStore.getAll();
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
        fgColor: { argb: "FF1E3A5F" }, // Dark blue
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
    orders.forEach((order, index) => {
      const row = worksheet.addRow([
        index + 1,
        order.date,
        order.platform,
        order.orderNo,
        order.customerName,
        order.phone,
        order.address,
        order.price,
        order.afterSalesType,
        order.afterSalesReason,
        order.returnLogisticsNo,
        order.specialNote,
        order.platform2,
        order.model,
        order.deliveryTime,
        order.recorder,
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

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="售后订单_${new Date().toISOString().split("T")[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { success: false, error: "导出失败" },
      { status: 500 }
    );
  }
}
