import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";

const MAX_IMPORT_COUNT = 5000;

// 标准化日期格式（支持 Excel 序列号、多种日期格式）
function normalizeDate(value: string | number | undefined): string {
  if (!value) return new Date().toISOString().split("T")[0];
  
  const str = String(value).trim();
  
  // 如果是纯数字（Excel 日期序列号）
  if (/^\d+$/.test(str)) {
    const num = parseInt(str, 10);
    // Excel 日期序列号：2020年约44000，2025年约46000，2030年约48000
    // 支持范围：2000年(36526) 到 2050年(54787)
    if (num > 36526 && num < 55000) {
      // 转换为 JavaScript 日期（Excel 序列号从 1900-01-01 开始，但Excel有个bug把1900年当闰年）
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      const date = new Date(excelEpoch.getTime() + num * 24 * 60 * 60 * 1000);
      return date.toISOString().split("T")[0];
    }
  }
  
  // 尝试解析标准日期格式
  const date = new Date(str);
  if (!isNaN(date.getTime())) {
    return date.toISOString().split("T")[0];
  }
  
  // 处理 Excel 自动转换后的日期格式：5/8/26 或 5/8/2026（月/日/年）
  const usDateMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (usDateMatch) {
    let year = parseInt(usDateMatch[3], 10);
    if (year < 100) year += 2000;
    const month = String(parseInt(usDateMatch[1], 10)).padStart(2, "0");
    const day = String(parseInt(usDateMatch[2], 10)).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  
  // 处理中文日期格式：2026年5月8日, 26年5月8日
  const chineseMatch = str.match(/(\d{2,4})年(\d{1,2})月(\d{1,2})日/);
  if (chineseMatch) {
    let year = parseInt(chineseMatch[1], 10);
    if (year < 100) year += 2000;
    const month = String(parseInt(chineseMatch[2], 10)).padStart(2, "0");
    const day = String(parseInt(chineseMatch[3], 10)).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  
  // 处理斜杠格式：26/5/8, 2026/5/8
  const slashMatch = str.match(/^(\d{1,4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (slashMatch) {
    let year = parseInt(slashMatch[1], 10);
    if (year < 100) year += 2000;
    return `${year}-${slashMatch[2].padStart(2, "0")}-${slashMatch[3].padStart(2, "0")}`;
  }
  
  // 默认返回当前日期
  return new Date().toISOString().split("T")[0];
}

// 字段映射（支持多种列名格式）
const fieldMapping: Record<string, string> = {
  "日期": "date",
  "登记日期": "date",
  "创建日期": "date",
  "录入日期": "date",
  "下单日期": "date",
  "平台": "platform",
  "订单编号": "order_no",
  "订单号": "order_no",
  "姓名": "customer_name",
  "电话": "phone",
  "手机": "phone",
  "地址": "address",
  "价格": "price",
  "金额": "price",
  "订单金额": "price",
  "售后类型": "after_sales_type",
  "类型": "after_sales_type",
  "售后原因": "after_sales_reason",
  "原因": "after_sales_reason",
  "退回物流单号": "return_logistics_no",
  "物流单号": "return_logistics_no",
  "退回物流": "return_logistics_no",
  "退回单号": "return_logistics_no",
  "特殊备注": "special_note",
  "备注": "special_note",
  "型号": "model",
  "副品": "defective",
  "录入员": "recorder",
  "操作员": "recorder",
  "客服备注": "customer_service_note",
};

// 解析文件
function parseFile(buffer: Buffer, fileName: string): Record<string, string>[] {
  const ext = fileName.toLowerCase().split(".").pop();
  let data: Record<string, string>[] = [];

  try {
    if (ext === "csv") {
      // CSV 解析
      let text = buffer.toString("utf-8");
      // 去除 BOM 字符
      text = text.replace(/^\uFEFF/, '');
      const lines = text.split("\n").filter((line) => line.trim());
      if (lines.length < 2) return [];

      const delimiter = lines[0].includes("\t") ? "\t" : ",";
      const headers = lines[0].split(delimiter).map((h) => h.trim().replace(/"/g, ""));

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(delimiter).map((v) => v.trim().replace(/"/g, ""));
        if (values.length >= headers.length) {
          const record: Record<string, string> = {};
          headers.forEach((header, index) => {
            record[header] = values[index] || "";
          });
          data.push(record);
        }
      }
    } else {
      // Excel 解析 - 使用 XLSX.read 处理 ArrayBuffer
      const uint8Array = new Uint8Array(buffer);
      const workbook = XLSX.read(uint8Array, { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      // 使用 raw: false 让 XLSX 自动将日期序列号转换为日期字符串
      data = XLSX.utils.sheet_to_json<Record<string, string>>(worksheet, { defval: "", raw: false });
    }
  } catch (error) {
    console.error("Parse error:", error);
    return [];
  }

  return data;
}

// 映射字段
function mapFields(record: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const [key, value] of Object.entries(record)) {
    const mappedKey = fieldMapping[key];
    if (mappedKey) {
      // 日期字段需要额外处理（可能是 Excel 序列号）
      if (mappedKey === "date") {
        mapped[mappedKey] = normalizeDate(value);
      } else {
        mapped[mappedKey] = String(value || "");
      }
    }
  }
  return mapped;
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  let imported = 0;
  let skipped = 0;
  let total = 0;

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ success: false, error: "请选择文件" }, { status: 400 });
    }

    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith(".csv") && !fileName.endsWith(".xls") && !fileName.endsWith(".xlsx")) {
      return NextResponse.json({ success: false, error: "只支持 CSV、XLS、XLSX 格式" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const records = parseFile(buffer, fileName);
    total = records.length;

    console.log(`[Import] Parsed ${total} records from ${fileName}`);

    if (total === 0) {
      return NextResponse.json({ success: false, error: "文件为空或格式错误" }, { status: 400 });
    }

    if (total > MAX_IMPORT_COUNT) {
      return NextResponse.json({ 
        success: false, 
        error: `导入数量不能超过${MAX_IMPORT_COUNT}条，当前文件有${total}条` 
      }, { status: 400 });
    }

    const now = new Date().toISOString();

    for (let i = 0; i < records.length; i++) {
      const rawRecord = records[i];
      const record = mapFields(rawRecord);
      
      // 验证必填字段
      if (!record.after_sales_type || !record.after_sales_reason) {
        skipped++;
        continue;
      }

      const order = {
        id: uuidv4(),
        date: normalizeDate(record.date),
        platform: record.platform || "",
        order_no: record.order_no || "",
        customer_name: record.customer_name || "",
        phone: record.phone || "",
        address: record.address || "",
        price: record.price || "",
        after_sales_type: record.after_sales_type || "",
        after_sales_reason: record.after_sales_reason || "",
        return_logistics_no: record.return_logistics_no || "",
        special_note: record.special_note || "",
        model: record.model || "",
        recorder: record.recorder || "",
        customer_service_note: record.customer_service_note || "",
        defective: record.defective || "",
        user_id: null,
        created_at: now,
        updated_at: now,
      };

      const { error } = await supabase.from("after_sales_orders").insert(order);
      
      if (error) {
        console.error(`[Import] Error inserting record ${i}:`, error);
        skipped++;
      } else {
        imported++;
      }
    }

    console.log(`[Import] Complete: ${imported} imported, ${skipped} skipped out of ${total}`);

    return NextResponse.json({ 
      success: true, 
      imported,
      skipped,
      total,
      message: skipped > 0 ? `成功导入${imported}条，跳过${skipped}条（格式错误或缺少必填字段）` : `成功导入${imported}条`
    });
  } catch (error) {
    console.error("[Import] Error:", error);
    return NextResponse.json({ success: false, error: "导入失败，请检查文件格式" }, { status: 500 });
  }
}
