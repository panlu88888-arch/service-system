import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";

// 日期解析函数
function parseDate(str: string | number | undefined): string {
  if (!str) return "";
  
  // 如果是数字（Excel日期序列号）
  if (typeof str === "number") {
    // Excel日期从1900年1月1日开始，但有个bug要处理
    const date = new Date((str - 25569) * 86400 * 1000);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0];
    }
  }

  const s = str.toString().trim();
  if (!s) return "";

  // 如果是纯数字字符串（Excel日期序列号），尝试转换
  if (/^\d{4,6}$/.test(s)) {
    const numValue = parseInt(s, 10);
    if (numValue > 30000 && numValue < 60000) { // Excel日期序列号范围
      const timestamp = (numValue - 25569) * 86400 * 1000;
      const date = new Date(timestamp);
      if (!isNaN(date.getTime())) {
        return date.toISOString().split('T')[0];
      }
    }
  }

  // 多种日期格式解析
  const patterns = [
    // 完整日期 2025-01-15
    { regex: /^(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/, handler: (m: RegExpMatchArray) => `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` },
    // 两位年份 25-01-15 或 25/01/15
    { regex: /^(\d{2})[-/年](\d{1,2})[-/月](\d{1,2})/, handler: (m: RegExpMatchArray) => `${(parseInt(m[1]) > 50 ? '19' : '20') + m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` },
    // 中文日期 25年01月15日 或 2025年01月15日
    { regex: /^(\d{4}|\d{2})年(\d{1,2})月(\d{1,2})日/, handler: (m: RegExpMatchArray) => {
      const year = m[1].length === 2 ? (parseInt(m[1]) > 50 ? '19' : '20') + m[1] : m[1];
      return `${year}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    }},
  ];

  for (const pattern of patterns) {
    const match = s.match(pattern.regex);
    if (match) {
      return pattern.handler(match);
    }
  }
  
  // 尝试用Date解析
  try {
    const date = new Date(s);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split('T')[0];
    }
  } catch {}
  
  // 无法解析，返回原值
  return s;
}

// CSV 解析函数
function parseCSV(text: string): Record<string, string>[] {
  // 去除 BOM 字符
  text = text.replace(/^\uFEFF/, '');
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

// Excel 解析函数 - 使用 header: 1 方式确保读取所有列
function parseExcel(buffer: Buffer): Record<string, string>[] {
  try {
    const uint8Array = new Uint8Array(buffer);
    const workbook = XLSX.read(uint8Array, { type: "array" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // 使用 header: 1 获取原始数组格式，确保读取所有列（包括部分为空的列）
    const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" }) as (string | number | null)[][];
    
    if (rawData.length < 2) return [];
    
    const headers = rawData[0].map(h => String(h || "").trim());
    const records: Record<string, string>[] = [];
    
    for (let i = 1; i < rawData.length; i++) {
      const row = rawData[i];
      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        if (header) {
          const value = row[index];
          record[header] = value === null || value === undefined ? "" : String(value).trim();
        }
      });
      records.push(record);
    }
    
    return records;
  } catch (error) {
    console.error("Excel parse error:", error);
    return [];
  }
}

// 兼容多种表头格式 - 映射到数据库字段名
function normalizeRecord(record: Record<string, unknown>): Record<string, string> {
  const normalized: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(record)) {
    const k = key.trim();
    let v = "";
    
    // 处理日期数字（Excel序列号）- 只有日期相关字段才解析
    const isDateField = k === "退款" || k === "日期" || k === "退款日期" || k === "申请日期" || k === "登记日期" || k === "到仓日期" || k === "到仓时间";
    
    if (typeof value === 'number') {
      if (isDateField) {
        // Excel 日期序列号转换为日期字符串
        // Excel 日期从 1900-01-01 开始（序列号 1），存在闰年 bug
        // 正确公式：Unix 时间戳 = (Excel序列号 - 25569) * 86400 * 1000
        const timestamp = (value - 25569) * 86400 * 1000;
        const date = new Date(timestamp);
        v = date.toISOString().split('T')[0];
      } else {
        // 数字类型的金额等直接转字符串
        v = value.toString();
      }
    } else {
      const strValue = (value as string || "").toString().trim();
      if (isDateField) {
        // 对字符串日期进行格式化
        v = parseDate(strValue);
      } else {
        v = strValue;
      }
    }
    
    // 退款日期 -> date
    if (k === "退款" || k === "日期" || k === "退款日期" || k === "申请日期" || k === "登记日期") {
      normalized["date"] = v;
    }
    // 到仓日期 -> arrival_date
    else if (k === "到仓日期" || k === "到仓时间" || k === "到仓" || k === "入库日期" || k === "入库时间" || k === "签收日期" || k === "签收时间") {
      normalized["arrival_date"] = v;
    }
    // 平台 / 购货平台 -> platform
    else if (k === "平台" || k === "购货平台") {
      normalized["platform"] = v;
    }
    // 订单号 -> order_no
    else if (k === "订单号" || k === "订单编号") {
      normalized["order_no"] = v;
    }
    // 姓名 / 客户姓名 -> customer_name
    else if (k === "姓名" || k === "客户姓名") {
      normalized["customer_name"] = v;
    }
    // 电话 -> phone
    else if (k === "电话" || k === "手机" || k === "手机号") {
      normalized["phone"] = v;
    }
    // 地址 -> address
    else if (k === "地址" || k === "收货地址") {
      normalized["address"] = v;
    }
    // 退款金额 / 金额 / 价格 -> refund_amount
    else if (k === "退款金额" || k === "金额" || k === "价格") {
      normalized["refund_amount"] = v;
    }
    // 售后类型 / 退货类型 -> after_sales_type
    else if (k === "售后类型" || k === "退货类型") {
      normalized["after_sales_type"] = v;
    }
    // 售后原因 / 退货原因 / 原因 -> return_reason
    else if (k === "售后原因" || k === "退货原因" || k === "原因") {
      normalized["return_reason"] = v;
    }
    // 备注 / 特殊备注 -> special_note
    else if (k === "备注" || k === "特殊备注") {
      normalized["special_note"] = v;
    }
    // 退回物流单号 -> return_logistics_no
    else if (k === "退回物流单号" || k === "退回单号" || k === "退货单号") {
      normalized["return_logistics_no"] = v;
    }
    // 型号 / 产品型号 -> model
    else if (k === "型号" || k === "产品型号") {
      normalized["model"] = v;
    }
    // 退款状态 / 状态 -> refund_status
    else if (k === "退款状态" || k === "状态") {
      normalized["refund_status"] = v;
    }
    // 副品 -> defective
    else if (k === "副品") {
      normalized["defective"] = v;
    }
    // SN码 / SN / 序列号 -> sn_code
    else if (k === "SN码" || k === "SN" || k === "序列号" || k === "sn码") {
      normalized["sn_code"] = v;
    }
    // 客服备注 -> customer_service_note
    else if (k === "客服备注" || k === "客服" || k === "客服批注" || k === "备注（客服）" || k === "客服说明" || k === "客服留言") {
      normalized["customer_service_note"] = v;
    }
    // 未识别的字段也记录，便于调试
    else {
      // 保留原始字段名和值，方便调试
      normalized[k] = v;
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
      return NextResponse.json({ success: false, error: "文件中没有数据" }, { status: 400 });
    }

    // 输出识别到的列名，便于调试
    const detectedColumns = Object.keys(records[0] || {});
    console.log("[Import] 检测到的列名:", detectedColumns.join(", "));

    // 标准化所有记录
    const normalizedRecords = records.map(record => normalizeRecord(record));
    
    // 检查到仓日期和客服备注字段的识别情况
    const arrivalDateCount = normalizedRecords.filter(r => r.arrival_date).length;
    const customerServiceNoteCount = normalizedRecords.filter(r => r.customer_service_note).length;
    console.log(`[Import] 识别到到仓日期: ${arrivalDateCount}条, 客服备注: ${customerServiceNoteCount}条`);
    
    // 过滤掉没有订单号的记录
    const validRecords = normalizedRecords.filter(record => record.order_no && record.order_no.trim());
    
    if (validRecords.length === 0) {
      return NextResponse.json({ success: false, error: "没有找到有效的订单数据（订单号不能为空）" }, { status: 400 });
    }

    // 批量插入数据
    const insertData = validRecords.map(record => ({
      id: uuidv4(),
      date: record.date || null,
      platform: record.platform || null,
      order_no: record.order_no || null,
      customer_name: record.customer_name || null,
      phone: record.phone || null,
      address: record.address || null,
      price: record.price || null,
      refund_amount: record.refund_amount || null,
      return_reason: record.return_reason || null,
      return_logistics_no: record.return_logistics_no || null,
      arrival_date: record.arrival_date || null,
      model: record.model || null,
      defective: record.defective || null,
      sn_code: record.sn_code || null,
      refund_status: record.refund_status || "待处理",
      special_note: record.special_note || null,
      customer_service_note: record.customer_service_note || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    const { error } = await supabase
      .from("return_orders")
      .insert(insertData);

    const imported = error ? 0 : validRecords.length;
    
    if (error) {
      console.error("Import error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    
    return NextResponse.json({
      success: true,
      imported,
      total: records.length,
      skipped: records.length - imported
    });

  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ success: false, error: "导入失败" }, { status: 500 });
  }
}
