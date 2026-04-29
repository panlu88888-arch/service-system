import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";

// 日期标准化函数 - 处理多种日期格式
function normalizeDate(value: string): string {
  if (!value) return "";
  
  const str = String(value).trim();
  
  // 已经是标准格式 YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  
  // 解析各种格式
  const patterns = [
    // 25/1/15, 2025/1/15, 2025/01/15
    { regex: /^(\d{2,4})\/(\d{1,2})\/(\d{1,2})$/, handler: (m: RegExpMatchArray) => {
      let year = parseInt(m[1]);
      const month = parseInt(m[2]);
      const day = parseInt(m[3]);
      
      // 如果是2位数年份，补全为4位
      if (year < 100) {
        year = year > 50 ? 1900 + year : 2000 + year;
      }
      
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }},
    // 25-1-15, 2025-1-15, 2025-01-15
    { regex: /^(\d{2,4})-(\d{1,2})-(\d{1,2})$/, handler: (m: RegExpMatchArray) => {
      let year = parseInt(m[1]);
      const month = parseInt(m[2]);
      const day = parseInt(m[3]);
      
      if (year < 100) {
        year = year > 50 ? 1900 + year : 2000 + year;
      }
      
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }},
    // 25年1月15日, 2025年1月15日
    { regex: /^(\d{2,4})年(\d{1,2})月(\d{1,2})日$/, handler: (m: RegExpMatchArray) => {
      let year = parseInt(m[1]);
      const month = parseInt(m[2]);
      const day = parseInt(m[3]);
      
      if (year < 100) {
        year = year > 50 ? 1900 + year : 2000 + year;
      }
      
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }},
  ];
  
  for (const pattern of patterns) {
    const match = str.match(pattern.regex);
    if (match) {
      return pattern.handler(match);
    }
  }
  
  // 尝试用Date解析
  try {
    const date = new Date(str);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0];
    }
  } catch {}
  
  // 无法解析，返回原值
  return str;
}

// CSV 解析函数
function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split("\n");
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map(h => h.trim().replace(/"/g, ""));
  const records: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || [];
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = (values[index] || "").trim().replace(/^"|"$/g, "");
    });
    records.push(record);
  }

  return records;
}

// Excel 解析函数
function parseExcel(buffer: Buffer): Record<string, string>[] {
  try {
    const uint8Array = new Uint8Array(buffer);
    const workbook = XLSX.read(uint8Array, { type: "array" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // 使用 raw: false 让 XLSX 自动将日期序列号转换为日期字符串
    const data = XLSX.utils.sheet_to_json<Record<string, string>>(worksheet, { defval: "", raw: false });
    
    return data;
  } catch (error) {
    console.error("Excel parse error:", error);
    return [];
  }
}

// 兼容多种表头格式
function normalizeRecord(record: Record<string, string>): Record<string, string> {
  const normalized: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(record)) {
    const k = key.trim();
    const v = (value || "").toString().trim();
    
    // 退款日期
    if (k === "退款" || k === "日期" || k === "退款日期" || k === "申请日期") {
      normalized["退款日期"] = v;
    }
    // 购货平台
    if (k === "购货平台" || k === "平台") {
      normalized["购货平台"] = v;
    }
    // 订单号
    if (k === "订单号" || k === "订单编号") {
      normalized["订单编号"] = v;
    }
    // 客户姓名
    if (k === "客户姓名" || k === "姓名") {
      normalized["客户姓名"] = v;
    }
    // 电话
    if (k === "电话" || k === "手机" || k === "手机号") {
      normalized["电话"] = v;
    }
    // 地址
    if (k === "地址" || k === "收货地址") {
      normalized["地址"] = v;
    }
    // 退款金额
    if (k === "退款金额" || k === "金额" || k === "价格") {
      normalized["退款金额"] = v;
    }
    // 售后类型
    if (k === "售后类型" || k === "类型") {
      normalized["售后类型"] = v;
    }
    // 售后原因
    if (k === "售后原因" || k === "退货原因" || k === "原因") {
      normalized["售后原因"] = v;
    }
    // 备注
    if (k === "备注") {
      normalized["备注"] = v;
    }
    // 退回物流单号
    if (k === "退回物流单号" || k === "物流单号" || k === "快递单号") {
      normalized["退回物流单号"] = v;
    }
    // 到仓日期
    if (k === "到仓日期" || k === "到仓时间") {
      normalized["到仓日期"] = v;
    }
    // 型号
    if (k === "型号" || k === "产品型号") {
      normalized["型号"] = v;
    }
    // SN码
    if (k === "SN码" || k === "SN" || k === "序列号") {
      normalized["SN码"] = v;
    }
    // 退款状态
    if (k === "退款状态" || k === "状态") {
      normalized["退款状态"] = v;
    }
    // 副品
    if (k === "副品") {
      normalized["副品"] = v;
    }
  }
  
  return normalized;
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();

  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
  
    if (!file) {
      return NextResponse.json({ success: false, error: "未上传文件" }, { status: 400 });
    }

    const fileName = file.name.toLowerCase();
    let records: Record<string, string>[] = [];

    if (fileName.endsWith(".csv")) {
      const text = await file.text();
      records = parseCSV(text);
    } else if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
      const buffer = Buffer.from(await file.arrayBuffer());
      records = parseExcel(buffer);
    } else {
      return NextResponse.json({ success: false, error: "只支持 CSV、XLS、XLSX 格式" }, { status: 400 });
    }

    if (records.length === 0) {
      return NextResponse.json({ success: false, error: "文件内容为空或格式错误" }, { status: 400 });
    }

    // 规范化所有记录
    const normalizedRecords = records.map(normalizeRecord);

    const now = new Date().toISOString();
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < normalizedRecords.length; i++) {
      const record = normalizedRecords[i];
      
      // 验证必填字段
      if (!record["订单编号"]) {
        skipped++;
        continue;
      }

      try {
        // 标准化日期
        const refundDate = normalizeDate(record["退款日期"] || "");
        const arrivalDate = normalizeDate(record["到仓日期"] || "");
        
        const order: Record<string, unknown> = {
          id: uuidv4(),
          date: refundDate || now.split("T")[0],
          refund_date: refundDate || null,
          platform: record["购货平台"] || "",
          order_no: record["订单编号"] || "",
          customer_name: record["客户姓名"] || "",
          phone: record["电话"] || "",
          address: record["地址"] || "",
          price: record["退款金额"] || "",
          refund_amount: record["退款金额"] || "",
          model: record["型号"] || "",
          sn_code: record["SN码"] || null,
          after_sales_type: record["售后类型"] || "退货",
          return_reason: record["售后原因"] || "",
          remark: record["备注"] || null,
          return_logistics_no: record["退回物流单号"] || "",
          arrival_date: arrivalDate || null,
          special_note: "",
          refund_status: record["退款状态"] || "待处理",
          defective: record["副品"] || null,
          recorder: "",
          created_at: now,
          updated_at: now,
        };

        const { error } = await supabase.from("return_orders").insert(order);
        if (error) {
          if (errors.length < 5) {
            errors.push(`第${i + 2}行: ${error.message}`);
          }
        } else {
          imported++;
        }
      } catch (err) {
        if (errors.length < 5) {
          errors.push(`第${i + 2}行: ${err instanceof Error ? err.message : "未知错误"}`);
        }
      }
    }

    return NextResponse.json({ 
      success: true, 
      imported,
      skipped: skipped > 0 ? skipped : undefined,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ success: false, error: "导入失败" }, { status: 500 });
  }
}
