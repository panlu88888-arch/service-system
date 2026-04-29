import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";

interface ReplaceOrder {
  id: string;
  date: string | null;
  platform: string | null;
  order_no: string | null;
  customer_name: string | null;
  phone: string | null;
  address: string | null;
  price: string | null;
  model: string | null;
  after_sales_type: string | null;
  after_sales_reason: string | null;
  delivery_no: string | null;
  delivery_date: string | null;
  special_note: string | null;
  recorder: string | null;
  created_at: string;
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
    return XLSX.utils.sheet_to_json<Record<string, string>>(worksheet, { defval: "", raw: false });
  } catch (error) {
    console.error("Excel parse error:", error);
    return [];
  }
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

    const now = new Date().toISOString();
    let imported = 0;

    for (const record of records) {
      // 验证必填字段
      if (!record["订单编号"]) continue;

      const order: Record<string, unknown> = {
        id: uuidv4(),
        date: record["日期"] || now.split("T")[0],
        platform: record["购货平台"] || "",
        order_no: record["订单编号"] || "",
        customer_name: record["客户姓名"] || "",
        phone: record["电话"] || "",
        address: record["地址"] || "",
        price: record["价格"] || "",
        model: record["型号"] || "",
        after_sales_type: record["售后类型"] || "换货",
        after_sales_reason: record["售后原因"] || "",
        delivery_no: record["寄出快递单号"] || "",
        delivery_date: record["出库日期"] || null,
        special_note: record["特殊备注"] || "",
        recorder: record["录入员"] || "",
        created_at: now,
        updated_at: now,
      };

      const { error } = await supabase.from("replace_orders").insert(order);
      if (!error) imported++;
    }

    return NextResponse.json({ success: true, imported });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ success: false, error: "导入失败" }, { status: 500 });
  }
}

export async function GET() {
  // 返回导入模板
  const template = "日期,购货平台,订单编号,客户姓名,电话,地址,型号,售后类型,售后原因,寄出快递单号,出库日期,特殊备注,录入员\n" +
    `${new Date().toISOString().split("T")[0]},天猫,EXAMPLE001,张三,13800138000,北京市朝阳区XX路XX号,X1型号,换货,产品损坏,,,备注说明,管理员`;

  return new NextResponse(template, {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": "attachment; filename=补寄换货订单导入模板.csv",
    },
  });
}
