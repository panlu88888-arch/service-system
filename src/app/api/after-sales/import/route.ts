import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";

const MAX_IMPORT_COUNT = 5000;

// 字段映射（支持多种列名格式）
const fieldMapping: Record<string, string> = {
  "日期": "date",
  "平台": "platform",
  "订单编号": "order_no",
  "订单号": "order_no",
  "姓名": "customer_name",
  "电话": "phone",
  "手机": "phone",
  "地址": "address",
  "价格": "price",
  "金额": "price",
  "售后类型": "after_sales_type",
  "类型": "after_sales_type",
  "售后原因": "after_sales_reason",
  "原因": "after_sales_reason",
  "退回物流单号": "return_logistics_no",
  "物流单号": "return_logistics_no",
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
      const text = buffer.toString("utf-8");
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
      mapped[mappedKey] = String(value || "");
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
        date: record.date || now.split("T")[0],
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
