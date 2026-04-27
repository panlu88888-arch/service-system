import { NextRequest, NextResponse } from "next/server";
import { insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";

const MAX_IMPORT_COUNT = 5000;

// 字段映射（支持多种列名格式）
const fieldMapping: Record<string, string> = {
  "日期": "date",
  "平台": "platform",
  "购货平台": "platform",
  "订单编号": "order_no",
  "订单号": "order_no",
  "客户姓名": "customer_name",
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
  "录入员": "recorder",
  "操作员": "recorder",
};

// 解析文件
function parseFile(buffer: Buffer, fileName: string): Record<string, string>[] {
  const ext = fileName.toLowerCase().split(".").pop();
  
  let workbook: XLSX.WorkBook;
  
  if (ext === "xls" || ext === "xlsx") {
    // Excel 文件
    workbook = XLSX.read(buffer, { type: "buffer" });
  } else {
    // CSV 文件
    workbook = XLSX.read(buffer, { type: "buffer" });
  }
  
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const data = XLSX.utils.sheet_to_json<Record<string, string>>(worksheet, { defval: "" });
  
  return data;
}

// 映射字段
function mapFields(record: Record<string, string>): Record<string, string> {
  const mapped: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(record)) {
    // 尝试直接匹配
    const mappedKey = fieldMapping[key];
    if (mappedKey) {
      mapped[mappedKey] = value;
    }
  }
  
  return mapped;
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ success: false, error: "请选择文件" }, { status: 400 });
    }

    // 检查文件类型
    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith(".csv") && !fileName.endsWith(".xls") && !fileName.endsWith(".xlsx")) {
      return NextResponse.json({ success: false, error: "只支持 CSV、XLS、XLSX 格式" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const records = parseFile(buffer, fileName);
    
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

    for (const rawRecord of records) {
      // 映射字段
      const record = mapFields(rawRecord);
      
      // 验证必填字段：售后类型和售后原因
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
      total: records.length,
      message: skipped > 0 ? `成功导入${imported}条，跳过${skipped}条（缺少必填字段或数据格式错误）` : `成功导入${imported}条`
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ success: false, error: "导入失败，请检查文件格式" }, { status: 500 });
  }
}
