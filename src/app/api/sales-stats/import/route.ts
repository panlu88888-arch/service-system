import * as XLSX from "xlsx";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";

// 解析日期格式
function parseDate(value: any): string {
  if (!value) return "";
  const str = String(value).trim();
  
  // 如果是数字（Excel日期序列号），转换为日期
  // Excel 日期序列号：1900-01-01 = 1
  if (/^\d+$/.test(str)) {
    const excelDate = Number(str);
    // Excel 的 1900 年 bug：认为 1900 年是闰年，所以 60 以后要减 1
    const excelEpoch = new Date(Date.UTC(1899, 11, 30)); // 1899-12-30
    const date = new Date(excelEpoch.getTime() + excelDate * 24 * 60 * 60 * 1000);
    if (!isNaN(date.getTime())) {
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, "0");
      const day = String(date.getUTCDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    }
  }
  
  // 标准格式：2025-12-29 或 2025/12/29
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(str)) {
    return str.replace(/\//g, "-");
  }
  
  // 中文格式：2025年12月29日 或 25年12月29日
  const chineseMatch = str.match(/(\d{2,4})年(\d{1,2})月(\d{1,2})日/);
  if (chineseMatch) {
    let year = chineseMatch[1];
    if (year.length === 2) {
      year = "20" + year;
    }
    const month = chineseMatch[2].padStart(2, "0");
    const day = chineseMatch[3].padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  
  // 短格式：25-12-29 或 25/12/29
  const shortMatch = str.match(/^(\d{2})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (shortMatch) {
    return `20${shortMatch[1]}-${shortMatch[2].padStart(2, "0")}-${shortMatch[3].padStart(2, "0")}`;
  }
  
  return str;
}

// 转换为数字
function parseNumber(value: any): string {
  if (value === null || value === undefined || value === "") return "";
  const num = Number(value);
  return isNaN(num) ? "" : String(num);
}

// 计算总价
function calculateTotal(quantity: string, avgPrice: string): string {
  if (!quantity || !avgPrice) return "";
  const q = Number(quantity);
  const p = Number(avgPrice);
  if (isNaN(q) || isNaN(p)) return "";
  return String((q * p).toFixed(2));
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;
    
    if (!file) {
      return NextResponse.json({ error: "未上传文件" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    
    // 解析 Excel/CSV
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
    
    if (data.length < 2) {
      return NextResponse.json({ error: "文件内容为空或格式不正确" }, { status: 400 });
    }

    // 获取表头（第一行）
    const headers = data[0].map((h: any) => String(h || "").trim());
    
    // 查找列索引
    const dateIdx = headers.findIndex((h: string) => h.includes("日期") || h.includes("date"));
    const platformIdx = headers.findIndex((h: string) => h.includes("平台") || h.includes("platform"));
    const modelIdx = headers.findIndex((h: string) => h.includes("型号") || h.includes("model") || h.includes("产品"));
    const quantityIdx = headers.findIndex((h: string) => h.includes("数量") || h.includes("quantity"));
    const avgPriceIdx = headers.findIndex((h: string) => h.includes("均价") || h.includes("单价") || h.includes("avg") || h.includes("price"));
    const totalPriceIdx = headers.findIndex((h: string) => h.includes("总价") || h.includes("总金额") || h.includes("total"));
    const warehouseIdx = headers.findIndex((h: string) => h.includes("仓库") || h.includes("warehouse"));
    const noteIdx = headers.findIndex((h: string) => h.includes("备注") || h.includes("note"));
    const recorderIdx = headers.findIndex((h: string) => h.includes("录入员") || h.includes("recorder"));

    // 验证必需列
    if (dateIdx === -1) {
      return NextResponse.json({ error: "缺少'日期'列" }, { status: 400 });
    }
    if (platformIdx === -1) {
      return NextResponse.json({ error: "缺少'平台'列" }, { status: 400 });
    }
    if (modelIdx === -1) {
      return NextResponse.json({ error: "缺少'型号'列" }, { status: 400 });
    }

    // 解析数据行（跳过表头）
    const stats: any[] = [];
    const errors: string[] = [];
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;
      
      const date = parseDate(row[dateIdx]);
      const platform = String(row[platformIdx] || "").trim();
      const model = String(row[modelIdx] || "").trim();
      
      // 验证必填字段
      if (!date || !platform || !model) {
        errors.push(`第 ${i + 1} 行：日期、平台、型号为必填字段`);
        continue;
      }
      
      let quantity = parseNumber(row[quantityIdx] || "") || 0;
      let avgPrice = parseNumber(row[avgPriceIdx] || "") || "";
      let totalPrice = parseNumber(row[totalPriceIdx] || "") || "";
      
      // 自动计算
      if (!totalPrice && quantity && avgPrice) {
        totalPrice = calculateTotal(String(quantity), String(avgPrice));
      } else if (!avgPrice && quantity && totalPrice) {
        avgPrice = (Number(totalPrice) / Number(quantity)).toFixed(4);
      } else if (!totalPrice && !avgPrice) {
        // 均价和总价都为0时，默认填0
        totalPrice = "0";
        avgPrice = "0.0000";
      }
      
      // 确保均价保留4位小数
      if (avgPrice && !avgPrice.toString().includes(".")) {
        avgPrice = Number(avgPrice).toFixed(4);
      }
      
      stats.push({
        date,
        platform,
        model,
        quantity: String(quantity),
        avg_price: String(avgPrice),
        total_price: String(totalPrice),
        warehouse: String(row[warehouseIdx] || "").trim(),
        customer_service_note: String(row[noteIdx] || "").trim(),
        recorder: String(row[recorderIdx] || "").trim(),
      });
    }

    // 保存到 Supabase 数据库
    const supabase = getSupabaseClient();
    let successCount = 0;
    
    if (supabase) {
      for (const stat of stats) {
        try {
          const { error } = await supabase.from("sales_stats").insert(stat);
          if (!error) {
            successCount++;
          } else {
            console.error("Failed to insert:", error);
          }
        } catch (e) {
          console.error("Failed to add stat:", e);
        }
      }
    }

    return NextResponse.json({
      success: true,
      imported: successCount,
      total: stats.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ error: "导入失败：" + String(error) }, { status: 500 });
  }
}
