import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/storage/database/supabase-client";
import { salesStatsStore } from "@/storage/database/memory-store";
import ExcelJS from "exceljs";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const platform = searchParams.get("platform");
    const model = searchParams.get("model");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const search = searchParams.get("search");

    // Get data from Supabase
    let query = supabaseAdmin
      .from("sales_stats")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false });

    if (startDate) query = query.gte("date", startDate);
    if (endDate) query = query.lte("date", endDate);
    if (platform) query = query.eq("platform", platform);
    if (model) query = query.eq("model", model);

    const { data: supabaseData, error } = await query;

    if (error) {
      console.error("Export query error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Get data from memory store
    const memoryData = salesStatsStore.getAll();

    // Merge and deduplicate
    const allData = [...(supabaseData || []), ...memoryData];
    const uniqueData = allData.filter(
      (item, index, self) =>
        index === self.findIndex((t) => t.id === item.id)
    );

    // Apply filters
    let filteredData = uniqueData;
    if (search) {
      filteredData = filteredData.filter(
        (item) =>
          item.platform?.toLowerCase().includes(search.toLowerCase()) ||
          item.model?.toLowerCase().includes(search.toLowerCase()) ||
          item.warehouse?.toLowerCase().includes(search.toLowerCase()) ||
          item.remark?.toLowerCase().includes(search.toLowerCase())
      );
    }

    // Group by date and platform for summary
    const grouped: Map<string, {
      date: string;
      platform: string;
      records: typeof filteredData;
      totalQuantity: number;
      totalAmount: number;
      avgPrice: number;
    }> = new Map();

    for (const record of filteredData) {
      const key = `${record.date}|${record.platform}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          date: record.date,
          platform: record.platform,
          records: [],
          totalQuantity: 0,
          totalAmount: 0,
          avgPrice: 0,
        });
      }
      const group = grouped.get(key)!;
      group.records.push(record);
      group.totalQuantity += record.quantity || 0;
      group.totalAmount += record.total_price || 0;
    }

    // Calculate average price for each group
    for (const group of grouped.values()) {
      group.avgPrice = group.totalQuantity > 0 ? group.totalAmount / group.totalQuantity : 0;
    }

    // Create workbook and worksheet
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("销售订单汇总", {
      properties: { tabColor: { argb: "FF4CAF50" } },
    });

    // Set column widths
    worksheet.columns = [
      { header: "日期", key: "date", width: 15 },
      { header: "平台", key: "platform", width: 20 },
      { header: "型号", key: "model", width: 25 },
      { header: "数量", key: "quantity", width: 10 },
      { header: "均价", key: "avg_price", width: 12 },
      { header: "总价", key: "total_price", width: 15 },
      { header: "仓库", key: "warehouse", width: 15 },
      { header: "客服备注", key: "remark", width: 30 },
      { header: "核对状态", key: "verified", width: 12 },
    ];

    // Style header row
    const headerRow = worksheet.getRow(1);
    headerRow.height = 25;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, size: 12 };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4472C4" },
      };
      cell.font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });

    // Add data rows grouped by date and platform
    let rowNum = 2;
    const sortedGroups = Array.from(grouped.values()).sort((a, b) => {
      const dateCompare = b.date.localeCompare(a.date);
      return dateCompare !== 0 ? dateCompare : b.platform.localeCompare(a.platform);
    });

    for (const group of sortedGroups) {
      // Add group header with summary
      for (const record of group.records) {
        const row = worksheet.addRow({
          date: record.date,
          platform: record.platform,
          model: record.model || "-",
          quantity: record.quantity || 0,
          avg_price: record.avg_price || 0,
          total_price: record.total_price || 0,
          warehouse: record.warehouse || "-",
          remark: record.remark || "-",
          verified: "-",
        });

        row.height = 22;
        row.eachCell((cell) => {
          cell.alignment = { vertical: "middle", horizontal: "center" };
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };
          // Format price columns (D=quantity, E=avg_price, F=total_price)
          const colLetter = cell.col?.toString();
          if (colLetter === "E" || colLetter === "F") {
            cell.numFmt = '#,##0.00"元"';
          }
          if (colLetter === "D") {
            cell.numFmt = '#,##0"台"';
          }
        });
        rowNum++;
      }

      // Add group summary row
      const summaryRow = worksheet.addRow({
        date: "小计",
        platform: group.platform,
        model: `${group.records.length}条记录`,
        quantity: group.totalQuantity,
        avg_price: group.avgPrice,
        total_price: group.totalAmount,
        warehouse: "-",
        remark: "-",
        verified: "-",
      });

      summaryRow.height = 25;
      summaryRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE2EFDA" },
        };
        cell.font = { bold: true };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = {
          top: { style: "medium" },
          left: { style: "thin" },
          bottom: { style: "medium" },
          right: { style: "thin" },
        };
const col = cell.col?.toString();
        if (col === "E" || col === "F") {
          cell.numFmt = '#,##0.00"元"';
        }
        if (col === "D") {
          cell.numFmt = '#,##0"台"';
        }
      });
      rowNum++;
    }

    // Calculate overall summary
    const totalQuantity = filteredData.reduce((sum, item) => sum + (item.quantity || 0), 0);
    const totalAmount = filteredData.reduce((sum, item) => sum + (item.total_price || 0), 0);
    const overallAvgPrice = totalQuantity > 0 ? totalAmount / totalQuantity : 0;

    // Add empty row
    worksheet.addRow([]);
    rowNum++;

    // Add overall summary row
    const overallSummaryRow = worksheet.addRow({
      date: "合计",
      platform: `共${grouped.size}个分组`,
      model: `共${filteredData.length}条明细`,
      quantity: totalQuantity,
      avg_price: overallAvgPrice,
      total_price: totalAmount,
      warehouse: "-",
      remark: "-",
      verified: "-",
    });

    overallSummaryRow.height = 30;
    overallSummaryRow.eachCell((cell) => {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4472C4" },
      };
      cell.font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      cell.border = {
        top: { style: "medium" },
        left: { style: "medium" },
        bottom: { style: "medium" },
        right: { style: "medium" },
      };
      if (cell.col === "E" || cell.col === "F") {
        cell.numFmt = '#,##0.00"元"';
      }
      if (cell.col === "D") {
        cell.numFmt = '#,##0"台"';
      }
    });

    // Generate buffer
    const buffer = await workbook.xlsx.writeBuffer();
    const uint8Array = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

    // Return file with Chinese filename
    const filename = `sales_summary_${new Date().toISOString().split("T")[0]}.xlsx`;

    return new NextResponse(uint8Array, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Export error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export failed" },
      { status: 500 }
    );
  }
}
