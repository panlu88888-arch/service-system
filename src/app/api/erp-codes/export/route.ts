import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "";
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data, error } = await supabase
      .from("erp_codes")
      .select("*")
      .order("erp_code", { ascending: true });

    if (error) {
      console.error("Export error:", error);
      return NextResponse.json({ error: "导出失败" }, { status: 500 });
    }

    // 创建Excel工作簿
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("ERP编码");

    // 设置表头
    worksheet.columns = [
      { header: "ERP编码", key: "erp_code", width: 20 },
      { header: "名称", key: "name", width: 30 },
      { header: "简称", key: "short_name", width: 20 },
    ];

    // 设置表头样式
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE0E0E0" },
    };

    // 添加数据
    data?.forEach((row: any) => {
      worksheet.addRow({
        erp_code: row.erp_code,
        name: row.name,
        short_name: row.short_name,
      });
    });

    // 生成Excel文件
    const buffer = await workbook.xlsx.writeBuffer();

    // 返回文件
    const headers = new Headers();
    headers.set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    headers.set("Content-Disposition", "attachment; filename*=UTF-8''ERP%E7%BC%96%E7%A0%81.xlsx");

    return new NextResponse(buffer, { headers });
  } catch (error: any) {
    console.error("Export error:", error);
    return NextResponse.json({ error: "导出失败: " + error.message }, { status: 500 });
  }
}
