import { NextRequest, NextResponse } from "next/server";
import { insertRecord, queryTable } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

// Parse CSV or Excel file
async function parseFile(file: File): Promise<Record<string, unknown>[]> {
  const text = await file.text();
  const lines = text.split("\n").filter((line) => line.trim());
  
  if (lines.length < 2) {
    return [];
  }

  // Parse header
  const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""));
  
  // Parse data rows
  const records: Record<string, unknown>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",").map((v) => v.trim().replace(/"/g, ""));
    if (values.length === headers.length) {
      const record: Record<string, unknown> = {};
      headers.forEach((header, index) => {
        // Map Chinese headers to English fields
        const fieldMap: Record<string, string> = {
          "日期": "date",
          "订单编号": "orderNo",
          "客户姓名": "customerName",
          "电话": "phone",
          "地址": "address",
          "价格": "price",
          "平台": "platform",
          "售后类型": "afterSalesType",
          "售后原因": "afterSalesReason",
          "退回物流单号": "returnLogisticsNo",
          "特殊备注": "specialNote",
          "型号": "model",
          "发货时间": "deliveryTime",
          "录入员": "recorder",
        };
        const field = fieldMap[header] || header;
        record[field] = values[index];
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

    const records = await parseFile(file);
    
    if (records.length === 0) {
      return NextResponse.json({ success: false, error: "文件为空或格式错误" }, { status: 400 });
    }

    let imported = 0;
    const now = new Date().toISOString();

    for (const record of records) {
      const order = {
        id: uuidv4(),
        date: record.date || now.split("T")[0],
        platform: record.platform || "",
        order_no: record.orderNo || "",
        customer_name: record.customerName || "",
        phone: record.phone || "",
        address: record.address || "",
        price: record.price || "",
        after_sales_type: record.afterSalesType || "",
        after_sales_reason: record.afterSalesReason || "",
        return_logistics_no: record.returnLogisticsNo || "",
        special_note: record.specialNote || "",
        model: record.model || "",
        delivery_time: record.deliveryTime || "",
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

    return NextResponse.json({ success: true, imported });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ success: false, error: "导入失败" }, { status: 500 });
  }
}

// Generate template
export async function GET() {
  const template = [
    "日期,订单编号,客户姓名,电话,地址,价格,平台,售后类型,售后原因,退回物流单号,特殊备注,型号,发货时间,录入员",
    "2026-04-27,ORD001,张三,13800138000,北京市朝阳区,99.00,天猫,退款,质量问题,A001234567,无,ABC-001,2026-04-25,管理员",
    "2026-04-27,ORD002,李四,13900139000,上海市浦东新区,199.00,京东POP,换货,尺寸不对,B001234568,有色差,XYZ-002,2026-04-26,管理员",
  ].join("\n");

  return new NextResponse(template, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": "attachment; filename=order_template.csv",
    },
  });
}
