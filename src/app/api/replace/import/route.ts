import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import * as XLSX from "xlsx";

export const runtime = "nodejs";

const supabase = getSupabaseClient();

interface ReplaceOrderRow {
  订单编号?: string;
  平台?: string;
  客户姓名?: string | number;
  电话?: string | number;
  地址?: string | number;
  型号?: string | number;
  副品?: string | number;
  售后类型?: string | number;
  售后原因?: string | number;
  寄出快递单号?: string | number;
  出库日期?: string | number;
  特殊备注?: string | number;
  录入员?: string | number;
  退回单号?: string | number;
}

// 解析日期
function parseDate(value: unknown): string {
  if (!value) return new Date().toISOString().split("T")[0];

  const str = String(value).trim();

  // 已经符合 YYYY-MM-DD 格式
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }

  // 尝试解析 xlsx 序列日期
  const num = Number(str);
  if (!isNaN(num) && num > 40000 && num < 60000) {
    const date = new Date((num - 25569) * 86400 * 1000);
    return date.toISOString().split("T")[0];
  }

  // 中文日期: 2025年12月29日
  const chineseMatch = str.match(/(\d{4})[年/](\d{1,2})[月/](\d{1,2})/);
  if (chineseMatch) {
    const [, year, month, day] = chineseMatch;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  // 斜杠分隔: 2025/12/29 或 25/12/29
  const slashMatch = str.match(/(\d{1,4})[\/](\d{1,2})[\/](\d{1,2})/);
  if (slashMatch) {
    let [, y, m, d] = slashMatch;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  // 横杠分隔: 25-12-29
  const dashMatch = str.match(/(\d{1,4})-(\d{1,2})-(\d{1,2})/);
  if (dashMatch) {
    let [, y, m, d] = dashMatch;
    const year = y.length === 2 ? `20${y}` : y;
    return `${year}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }

  // 尝试直接解析
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split("T")[0];
  }

  return new Date().toISOString().split("T")[0];
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "未上传文件" }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<ReplaceOrderRow>(worksheet, { defval: "" });

    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: "文件为空" }, { status: 400 });
    }

    const orders = rows
      .map((row) => {
        const orderNo = String(row.订单编号 || "").trim();
        if (!orderNo) return null;

        return {
          platform: String(row.平台 || "").trim(),
          order_no: orderNo,
          customer_name: String(row.客户姓名 || "").trim(),
          phone: String(row.电话 || "").trim(),
          address: String(row.地址 || "").trim(),
          model: String(row.型号 || "").trim(),
          is_sub_product: String(row.副品 || "").trim() === "是",
          after_sales_type: String(row.售后类型 || "换货").trim(),
          after_sales_reason: String(row.售后原因 || "").trim(),
          shipping_no: String(row.寄出快递单号 || "").trim(),
          outbound_date: parseDate(row.出库日期),
          special_note: String(row.特殊备注 || "").trim(),
          recorder: String(row.录入员 || "").trim(),
          return_no: String(row.退回单号 || "").trim(),
        };
      })
      .filter((o) => o !== null);

    if (orders.length === 0) {
      return NextResponse.json({ success: false, error: "没有有效的订单数据（订单编号必填）" }, { status: 400 });
    }

    // 批量插入
    const { error } = await supabase.from("replace_orders").insert(orders);

    if (error) {
      console.error("批量导入失败:", error);
      return NextResponse.json({ success: false, error: "数据库错误" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `成功导入 ${orders.length} 条订单`,
      imported: orders.length,
    });
  } catch (error) {
    console.error("批量导入错误:", error);
    return NextResponse.json({ success: false, error: "导入失败" }, { status: 500 });
  }
}
