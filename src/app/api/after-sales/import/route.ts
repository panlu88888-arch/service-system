import { NextRequest, NextResponse } from "next/server";
import { insertRecord } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

const MAX_IMPORT_COUNT = 5000;

// CSV 解析
function parseCSV(text: string): Record<string, string>[] {
  const lines = text.split("\n").filter((line) => line.trim());
  
  if (lines.length < 2) {
    return [];
  }

  // 解析表头
  const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));
  
  // 解析数据行
  const records: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    // 处理带引号的CSV字段
    const values = lines[i].match(/(".*?"|[^",\n]+)(?=\s*,|\s*$)/g) || [];
    const cleanedValues = values.map(v => v.trim().replace(/^"|"$/g, ""));
    
    if (cleanedValues.length >= headers.length) {
      const record: Record<string, string> = {};
      headers.forEach((header, index) => {
        record[header] = cleanedValues[index] || "";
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
    const records = parseCSV(text);
    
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
      // 验证必填字段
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

// 导出模板
export async function GET() {
  const template = `日期,购货平台,订单编号,客户姓名,电话,地址,价格,售后类型,售后原因,退回物流单号,特殊备注,型号,录入员
2024-01-15,天猫,ORD001,张三,13800138000,北京市朝阳区XX路1号,299.00,退款,商品破损,SF123456789,客户要求,Model-X,管理员
2024-01-15,京东POP,ORD002,李四,13900139000,上海市浦东新区XX路2号,399.00,换货,尺寸不对,,需要换大码,Model-Y,管理员
2024-01-16,抖音,ORD003,王五,13700137000,广州市天河区XX路3号,199.00,维修,功能异常,YTO987654321,,Model-Z,管理员
2024-01-16,拼多多视感店,ORD004,赵六,13600136000,深圳市南山区XX路4号,499.00,拒收退回,7天无理由,,已拆封,Model-W,管理员`;

  return new NextResponse(template, {
    headers: {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": "attachment; filename=售后订单导入模板.csv",
    },
  });
}
