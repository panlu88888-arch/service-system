import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import * as XLSX from "xlsx";

// 辅助函数：解析日期（支持 Excel 日期序列号）
function parseDate(value: unknown): string {
  if (!value) return "";
  
  // 如果是数字（Excel 日期序列号）
  if (typeof value === "number") {
    // Excel 日期从 1900 年 1 月 1 日开始，序列号 1 = 1900-01-01
    // 但有个 bug：Excel 错误地认为 1900 年是闰年，所以要减 25569 天
    const date = new Date((value - 25569) * 86400 * 1000);
    if (!isNaN(date.getTime())) {
      return date.toISOString().split("T")[0];
    }
  }
  
  const str = String(value).trim();
  
  // 标准格式 YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  
  // 斜杠分隔 YYYY/MM/DD 或 YY/MM/DD
  const slashMatch = str.match(/^(\d{2,4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (slashMatch) {
    const [, year, month, day] = slashMatch;
    const fullYear = year.length === 2 ? `20${year}` : year;
    return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  // 中文格式 2025年12月29日
  const cnMatch = str.match(/^(\d{2,4})年(\d{1,2})月(\d{1,2})日$/);
  if (cnMatch) {
    const [, year, month, day] = cnMatch;
    const fullYear = year.length === 2 ? `20${year}` : year;
    return `${fullYear}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  
  return str;
}

// 辅助函数：规范化电话号码
function normalizePhone(phone: string | number | null | undefined): string {
  if (!phone) return "";
  return String(phone).replace(/[\s\-()（）、]/g, "");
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
      return NextResponse.json({ success: false, error: "请上传文件" }, { status: 400 });
    }

    // 支持 .xlsx, .xls, .csv
    const fileName = file.name.toLowerCase();
    const isCSV = fileName.endsWith(".csv");
    
    let rows: Record<string, string | number>[] = [];
    
    if (isCSV) {
      // CSV 解析
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter(line => line.trim());
      
      if (lines.length < 2) {
        return NextResponse.json({ success: false, error: "文件内容为空或格式不正确" }, { status: 400 });
      }
      
      // 解析表头
      const headers = lines[0].split(",").map(h => h.trim().replace(/^["']|["']$/g, ""));
      
      // 解析数据行
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(",").map(v => v.trim().replace(/^["']|["']$/g, ""));
        const row: Record<string, string | number> = {};
        headers.forEach((header, idx) => {
          if (header) {
            row[header] = values[idx] || "";
          }
        });
        rows.push(row);
      }
    } else {
      // Excel 解析 (xlsx/xls)
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      
      // 动态导入 xlsx
      const XLSX = await import("xlsx");
      const workbook = XLSX.read(buffer, { type: "buffer" });
      
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      rows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
    }

    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: "文件内容为空" }, { status: 400 });
    }

    // 验证必要字段
    const firstRow = rows[0];
    const hasOrderNo = "订单编号" in firstRow || "订单号" in firstRow;
    
    if (!hasOrderNo) {
      return NextResponse.json({ success: false, error: "模板中缺少「订单编号」列，请使用正确的模板" }, { status: 400 });
    }

    // 获取所有现有订单
    const { data: existingOrders, error: queryError } = await supabase
      .from("replace_orders")
      .select("id, order_no");

    if (queryError) {
      console.error("Query error:", queryError);
      return NextResponse.json({ success: false, error: "查询订单失败" }, { status: 500 });
    }

    // 构建订单编号到ID的映射
    const orderMap = new Map<string, string>();
    (existingOrders || []).forEach((order: { id: string; order_no: string | null }) => {
      if (order.order_no) {
        const normalizedOrderNo = normalizePhone(order.order_no);
        orderMap.set(normalizedOrderNo, order.id);
        // 也保留原始格式
        orderMap.set(order.order_no, order.id);
      }
    });

    // 处理导入数据
    const successList: { orderNo: string; message: string }[] = [];
    const errorList: { orderNo: string; message: string }[] = [];
    let updateCount = 0;

    for (const row of rows) {
      const orderNo = String(row["订单编号"] || row["订单号"] || "").trim();
      
      if (!orderNo) {
        continue; // 跳过空订单编号
      }

      // 尝试匹配订单
      const orderId = orderMap.get(orderNo) || orderMap.get(normalizePhone(orderNo));

      if (!orderId) {
        errorList.push({ orderNo, message: "系统中未找到此订单编号" });
        continue;
      }

      // 准备更新数据
      const updateData: Record<string, string | null> = {};
      
      // 寄出快递单号
      const logisticsNo = String(row["寄出快递单号"] || "").trim();
      if (logisticsNo) {
        updateData.new_logistics_no = logisticsNo;
      }
      
      // 出库日期 - 直接传递原始值，让 parseDate 处理数字或字符串
      const rawDeliveryDate = row["出库日期"];
      if (rawDeliveryDate) {
        const parsed = parseDate(rawDeliveryDate);
        if (parsed) {
          updateData.delivery_date = parsed;
        }
      }

      // 如果没有需要更新的字段，跳过
      if (Object.keys(updateData).length === 0) {
        successList.push({ orderNo, message: "无需更新" });
        continue;
      }

      // 更新订单
      const { error: updateError } = await supabase
        .from("replace_orders")
        .update(updateData)
        .eq("id", orderId);

      if (updateError) {
        console.error("Update error:", updateError);
        errorList.push({ orderNo, message: `更新失败: ${updateError.message}` });
      } else {
        updateCount++;
        successList.push({ orderNo, message: "更新成功" });
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        total: rows.length,
        updateCount,
        successCount: successList.filter(s => s.message === "更新成功").length,
        skipCount: successList.filter(s => s.message === "无需更新").length,
        successList,
        errorList
      }
    });

  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : "导入失败，请检查文件格式" 
    }, { status: 500 });
  }
}
