import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import * as XLSX from "xlsx";

// 解析日期格式
function parseDate(dateStr: string | number): string {
  if (!dateStr) return "";
  
  // 如果是数字（Excel 日期序列号）
  if (typeof dateStr === "number" || !isNaN(Number(dateStr))) {
    const num = typeof dateStr === "number" ? dateStr : Number(dateStr);
    // Excel 日期序列号从 1900-01-01 开始（实际是 1899-12-30）
    const date = new Date((num - 25569) * 86400 * 1000);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split("T")[0];
    }
  }
  
  const str = String(dateStr);
  
  // 已经是标准格式
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  
  // 斜杠分隔：25/12/29 或 2025/12/29
  let match = str.match(/^(\d{2,4})\/(\d{1,2})\/(\d{1,2})$/);
  if (match) {
    const [, year, month, day] = match;
    const fullYear = year.length === 2 ? `20${year}` : year;
    return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  // 短横线分隔：25-12-29 或 2025-12-29
  match = str.match(/^(\d{2,4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const [, year, month, day] = match;
    const fullYear = year.length === 2 ? `20${year}` : year;
    return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  // 中文格式：25年12月29日 或 2025年12月29日
  match = str.match(/^(\d{2,4})年(\d{1,2})月(\d{1,2})日$/);
  if (match) {
    const [, year, month, day] = match;
    const fullYear = year.length === 2 ? `20${year}` : year;
    return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  return str;
}

// 根据平台获取默认账套
function getDefaultAccountSet(platform: string): string {
  if (["抖音", "得物格势", "视频号格势店", "京东自营"].includes(platform)) {
    return "常州格势";
  }
  if (["拼多多旗舰店", "有品"].includes(platform)) {
    return "深圳视感";
  }
  return "常州视感";
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    
    if (!file) {
      return NextResponse.json({ error: "请选择文件" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    
    // 解析 Excel 文件
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    if (jsonData.length < 2) {
      return NextResponse.json({ error: "文件数据为空" }, { status: 400 });
    }

    // 表头行
    const headers = jsonData[0].map(h => String(h).trim());
    
    // 查找列索引
    const headerMap: Record<string, number> = {};
    headers.forEach((h, i) => {
      headerMap[h] = i;
    });

    // 验证必要字段
    if (headerMap["订单号"] === undefined) {
      return NextResponse.json({ error: "缺少订单号列" }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    const now = new Date().toISOString();
    let successCount = 0;
    let errorCount = 0;
    // 结构化错误信息
    const errors: { row: number; order_no: string; reason: string }[] = [];

    // 处理数据行
    for (let i = 1; i < jsonData.length; i++) {
      const row = jsonData[i];
      if (!row || row.length === 0) continue;

      const getValue = (colName: string): string => {
        const idx = headerMap[colName];
        if (idx === undefined) return "";
        const val = row[idx];
        if (val === undefined || val === null) return "";
        if (typeof val === "number") return String(val);
        if (typeof val === "string") return val.trim();
        return String(val).trim();
      };

      const orderNo = getValue("订单号");
      // 更严格的订单号验证：确保不为空且不只是空白字符
      if (!orderNo || orderNo.length === 0) {
        errorCount++;
        // 返回结构化错误信息，方便前端解析
        errors.push({
          row: i + 1,
          order_no: "",
          reason: "订单号为空"
        });
        continue;
      }

      const platform = getValue("平台") || "";
      const accountSet = getValue("账套") || getDefaultAccountSet(platform);

      const newOrder = {
        id: uuidv4(),
        date: parseDate(getValue("登记日期")),
        platform,
        order_no: orderNo,
        customer_name: getValue("姓名"),
        price: getValue("订单价格"),
        cashback_reason: getValue("返现原因"),
        cashback_amount: getValue("返现金额"),
        cashback_account: getValue("返现账号"),
        cashback_date: parseDate(getValue("返现日期")),
        account_set: accountSet,
        chat_screenshot: getValue("聊天凭证") || "",
        recorder: getValue("录入员") || "",
        user_id: "",
        created_at: now,
        updated_at: now,
      };

      if (supabase) {
        const { error } = await supabase.from("cashback_orders").insert(newOrder);
        if (error) {
          errorCount++;
          errors.push({
            row: i + 1,
            order_no: orderNo,
            reason: error.message
          });
        } else {
          successCount++;
        }
      } else {
        cashbackOrders.set(newOrder.id, newOrder);
        successCount++;
      }
    }

    return NextResponse.json({
      success: true,
      total: jsonData.length - 1,
      successCount,
      errorCount,
      errors: errors.slice(0, 10), // 最多返回10条错误
    });
  } catch (error: any) {
    console.error("[CashbackOrders Import] Error:", error);
    return NextResponse.json({ error: error.message || "导入失败" }, { status: 500 });
  }
}

// 内存存储（备用）
const cashbackOrders = new Map();
