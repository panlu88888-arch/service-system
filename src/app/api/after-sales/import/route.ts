import { NextRequest, NextResponse } from "next/server";
import { insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

const MAX_IMPORT_COUNT = 5000;

// 简单的Excel/CSV解析（兼容xls格式的CSV导出）
function parseExcelOrCSV(text: string): Record<string, string>[] {
  const lines = text.split("\n").filter((line) => line.trim());
  
  if (lines.length < 2) {
    return [];
  }

  // 解析表头（第一行）
  const headers = lines[0].split("\t").map((h) => h.trim().replace(/"/g, ""));
  
  // 解析数据行
  const records: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split("\t").map((v) => v.trim().replace(/"/g, ""));
    
    if (values.length >= headers.length) {
      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        record[header] = values[index] || "";
      });
      records.push(record);
    }
  }

  return records;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ success: false, error: "请选择文件" }, { status: 400 });
    }

    const text = await file.text();
    const records = parseExcelOrCSV(text);
    
    if (records.length === 0) {
      return NextResponse.json({ success: false, error: "文件为空或格式错误" }, { status: 400 });
    }

    // 检查数量限制
    if (records.length > MAX_IMPORT_COUNT) {
      return NextResponse.json({ 
        success: false, 
        error: `导入数量不能超过${MAX_IMPORT_COUNT}条，当前文件有${records.length}条` 
      }, { status: 400 });
    }

    let imported = 0;
    let skipped = 0;
    const now = new Date().toISOString();

    for (const record of records) {
      // 验证必填字段：售后类型和售后原因
      if (!record["售后类型"] || !record["售后原因"]) {
        skipped++;
        continue;
      }

      const order = {
        id: uuidv4(),
        date: record["日期"] || now.split("T")[0],
        platform: record["购货平台"] || record["平台"] || "",
        order_no: record["订单编号"] || "",
        customer_name: record["客户姓名"] || "",
        phone: record["电话"] || "",
        address: record["地址"] || "",
        price: record["价格"] || "",
        after_sales_type: record["售后类型"] || "",
        after_sales_reason: record["售后原因"] || "",
        return_logistics_no: record["退回物流单号"] || "",
        special_note: record["特殊备注"] || "",
        model: record["型号"] || "",
        recorder: record["录入员"] || "",
        user_id: null,
        created_at: now,
        updated_at: now,
      };

      const { error } = await insertRecord("after_sales_orders", order);
      if (!error) {
        imported++;
      }
    }

    return NextResponse.json({ 
      success: true, 
      imported,
      skipped,
      message: skipped > 0 ? `成功导入${imported}条，跳过${skipped}条（缺少必填字段）` : `成功导入${imported}条`
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ success: false, error: "导入失败，请检查文件格式" }, { status: 500 });
  }
}
