import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || "";
const supabase = createClient(supabaseUrl, supabaseKey);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "未上传文件" }, { status: 400 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // 读取文件内容
    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = file.name.toLowerCase();

    let records: Array<{ erp_code: string; name: string; short_name: string }> = [];

    if (fileName.endsWith(".csv")) {
      // 解析CSV
      const text = buffer.toString("utf-8");
      const lines = text.split("\n").filter((l) => l.trim());
      
      // 跳过表头
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
        if (cols.length >= 3 && cols[0]) {
          records.push({
            erp_code: cols[0],
            name: cols[1] || "",
            short_name: cols[2] || cols[0],
          });
        }
      }
    } else if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
      // 使用exceljs解析Excel
      const ExcelJS = require("exceljs");
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);
      const worksheet = workbook.worksheets[0];

      if (!worksheet) {
        return NextResponse.json({ error: "Excel文件为空" }, { status: 400 });
      }

      // 跳过表头行
      worksheet.eachRow((row: any, rowNumber: number) => {
        if (rowNumber > 1) {
          const values = row.values;
          if (values && values[1]) {
            records.push({
              erp_code: String(values[1] || "").trim(),
              name: String(values[2] || "").trim(),
              short_name: String(values[3] || values[1] || "").trim(),
            });
          }
        }
      });
    } else {
      return NextResponse.json({ error: "不支持的文件格式" }, { status: 400 });
    }

    if (records.length === 0) {
      return NextResponse.json({ error: "未找到有效数据" }, { status: 400 });
    }

    // 批量插入或更新
    const { data, error } = await supabase
      .from("erp_codes")
      .upsert(
        records.map((r) => ({
          erp_code: r.erp_code,
          name: r.name,
          short_name: r.short_name,
        })),
        { onConflict: "erp_code" }
      )
      .select();

    if (error) {
      console.error("Import error:", error);
      return NextResponse.json({ error: "导入失败: " + error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      count: data?.length || 0,
    });
  } catch (error: any) {
    console.error("Import error:", error);
    return NextResponse.json({ error: "导入失败: " + error.message }, { status: 500 });
  }
}
