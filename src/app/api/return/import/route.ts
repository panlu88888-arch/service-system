import { NextRequest, NextResponse } from "next/server";
import { insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";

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
        date: record["退款日期"] || now.split("T")[0],
        refundDate: record["退款日期"] || null,
        platform: record["购货平台"] || "",
        orderNo: record["订单编号"] || "",
        customerName: record["客户姓名"] || "",
        phone: record["电话"] || "",
        address: record["地址"] || "",
        price: record["价格"] || "",
        refundAmount: record["退款金额"] || "",
        model: record["型号"] || "",
        snCode: record["SN码"] || null,
        afterSalesType: record["售后类型"] || "",
        returnReason: record["售后原因"] || "",
        remark: record["备注"] || null,
        returnLogisticsNo: record["退回物流单号"] || "",
        arrivalDate: record["到仓日期"] || null,
        specialNote: record["特殊备注"] || "",
        defective: record["不良"] || null,
        refundStatus: "待处理",
        recorder: "",
        created_at: now,
        updated_at: now,
      };

      const { error } = await insertRecord("return_orders", order);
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
  const template = "退款日期,购货平台,订单编号,客户姓名,电话,地址,退款金额,售后类型,售后原因,备注,退回物流单号,到仓日期,特殊备注,型号,SN码\n" +
    `${new Date().toISOString().split("T")[0]},天猫,EXAMPLE001,张三,13800138000,北京市朝阳区XX路XX号,199.00,退货,七天无理由,,,备注说明,X1型号,SN123456`;

  return new NextResponse(template, {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": "attachment; filename=退货订单导入模板.csv",
    },
  });
}
