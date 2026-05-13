import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import * as XLSX from "xlsx";

export const runtime = "nodejs";

const supabase = getSupabaseClient();

// 字段映射表（支持多种列名格式）
const fieldMapping: Record<string, string> = {
  // 日期
  "日期": "date",
  "登记日期": "date",
  "创建日期": "date",
  
  // 平台
  "平台": "platform",
  "购货平台": "platform",
  
  // 订单编号
  "订单编号": "order_no",
  "订单号": "order_no",
  "编号": "order_no",
  
  // 客户姓名
  "姓名": "customer_name",
  "客户姓名": "customer_name",
  "客户": "customer_name",
  "收件人": "customer_name",
  
  // 电话
  "电话": "phone",
  "手机": "phone",
  "手机号": "phone",
  "联系电话": "phone",
  
  // 地址
  "地址": "address",
  "收货地址": "address",
  
  // 价格
  "价格": "price",
  "金额": "price",
  "订单金额": "price",
  
  // 型号
  "型号": "model",
  "产品型号": "model",
  
  // 原产品型号
  "原产品型号": "original_model",
  "原型号": "original_model",
  "旧型号": "original_model",
  
  // 换货产品型号
  "换货产品型号": "replace_model",
  "换货型号": "replace_model",
  "新型号": "replace_model",
  
  // 换货数量
  "换货数量": "replace_quantity",
  "数量": "replace_quantity",
  
  // 换货原因/售后原因
  "换货原因": "replace_reason",
  "售后原因": "replace_reason",
  "原因": "replace_reason",
  
  // 售后类型
  "售后类型": "after_sales_type",
  "类型": "after_sales_type",
  
  // 寄出快递单号
  "寄出快递单号": "new_logistics_no",
  "寄出单号": "new_logistics_no",
  "快递单号": "new_logistics_no",
  "发货单号": "new_logistics_no",
  "新物流单号": "new_logistics_no",
  
  // 退回单号
  "退回单号": "old_logistics_no",
  "退回物流": "old_logistics_no",
  "退回物流单号": "old_logistics_no",
  "原物流单号": "old_logistics_no",
  
  // 出库日期
  "出库日期": "delivery_date",
  "发货日期": "delivery_date",
  "发货时间": "delivery_date",
  
  // 特殊备注
  "特殊备注": "special_note",
  "备注": "special_note",
  
  // 录入员
  "录入员": "recorder",
  "操作员": "recorder",
  
  // 副品
  "副品": "defective",
  
  // 客服备注
  "客服备注": "customer_service_note",
};

// 解析日期
function parseDate(value: unknown): string | null {
  if (!value) return null;

  const str = String(value).trim();
  
  if (!str) return null;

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
  const chineseMatch = str.match(/(\d{4})[年/-](\d{1,2})[月/-](\d{1,2})/);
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

  return null;
}

// 根据列名映射获取字段值
function getFieldValue(row: Record<string, unknown>, possibleNames: string[]): string {
  for (const name of possibleNames) {
    const value = row[name];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return String(value).trim();
    }
  }
  return "";
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ success: false, error: "未上传文件" }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(buffer);
    
    // 检测文件类型：xlsx/zip 格式还是 CSV 格式
    // xlsx/zip 文件以 PK 开头 (0x50 0x4B)
    const isXlsx = uint8Array[0] === 0x50 && uint8Array[1] === 0x4B;
    
    let rows: Record<string, unknown>[];
    
    if (isXlsx) {
      // Excel xlsx 格式 - 直接用 buffer 读取
      const workbook = XLSX.read(buffer, { type: "array", cellDates: true, raw: false });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "" });
    } else {
      // CSV 格式 - 需要处理编码
      let content: string;
      
      // 检测是否是 GBK 编码（有中文）
      const firstBytes = Array.from(uint8Array.slice(0, 50));
      const hasHighBytes = firstBytes.some(b => b > 127);
      
      if (hasHighBytes) {
        // 尝试 GBK/GB2312
        content = new TextDecoder("gbk").decode(uint8Array);
      } else {
        // UTF-8
        content = new TextDecoder("utf-8").decode(uint8Array);
      }
      
      // 去除 BOM 字符（\uFEFF）
      content = content.replace(/^\uFEFF/, '');
      
      const workbook = XLSX.read(content, { type: "string", cellDates: true, raw: false });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "" });
    }
    
    // 调试：输出第一行数据和表头
    if (rows.length > 0) {
      console.log("[补发订单导入] 第一行数据:", JSON.stringify(rows[0]));
      console.log("[补发订单导入] 表头列名:", Object.keys(rows[0]));
    }

    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: "文件为空" }, { status: 400 });
    }

    // 生成唯一 ID
    const generateId = () => `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 反向映射：从数据库字段到可能的列名
    const reverseMapping: Record<string, string[]> = {};
    for (const [colName, fieldName] of Object.entries(fieldMapping)) {
      if (!reverseMapping[fieldName]) {
        reverseMapping[fieldName] = [];
      }
      reverseMapping[fieldName].push(colName);
    }

    const orders = rows.map((row) => {
      // 处理日期字段
      const dateValue = parseDate(getFieldValue(row, reverseMapping["date"] || ["日期"]));
      
      return {
        id: generateId(),
        date: dateValue || new Date().toISOString().split("T")[0],
        platform: getFieldValue(row, reverseMapping["platform"] || ["平台"]),
        order_no: getFieldValue(row, reverseMapping["order_no"] || ["订单编号"]) || generateId(),
        customer_name: getFieldValue(row, reverseMapping["customer_name"] || ["姓名"]),
        phone: getFieldValue(row, reverseMapping["phone"] || ["电话"]),
        address: getFieldValue(row, reverseMapping["address"] || ["地址"]),
        price: getFieldValue(row, reverseMapping["price"] || ["价格"]) || null,
        model: getFieldValue(row, reverseMapping["model"] || ["型号"]),
        original_model: getFieldValue(row, reverseMapping["original_model"] || ["原产品型号"]) || null,
        replace_model: getFieldValue(row, reverseMapping["replace_model"] || ["换货产品型号"]) || null,
        replace_quantity: getFieldValue(row, reverseMapping["replace_quantity"] || ["换货数量"]) || null,
        replace_reason: getFieldValue(row, reverseMapping["replace_reason"] || ["换货原因"]),
        after_sales_type: getFieldValue(row, reverseMapping["after_sales_type"] || ["售后类型"]) || "换货",
        new_logistics_no: getFieldValue(row, reverseMapping["new_logistics_no"] || ["寄出快递单号"]) || null,
        old_logistics_no: getFieldValue(row, reverseMapping["old_logistics_no"] || ["退回单号"]) || null,
        delivery_date: parseDate(getFieldValue(row, reverseMapping["delivery_date"] || ["出库日期"])) || null,
        special_note: getFieldValue(row, reverseMapping["special_note"] || ["特殊备注"]) || null,
        recorder: getFieldValue(row, reverseMapping["recorder"] || ["录入员"]) || null,
        defective: getFieldValue(row, reverseMapping["defective"] || ["副品"]) || null,
        customer_service_note: getFieldValue(row, reverseMapping["customer_service_note"] || ["客服备注"]) || null,
        replace_status: "待处理",
      };
    });

    if (orders.length === 0) {
      return NextResponse.json({ success: false, error: "文件为空" }, { status: 400 });
    }

    // 批量插入
    const { error } = await supabase.from("replace_orders").insert(orders);

    if (error) {
      console.error("批量导入失败:", error);
      return NextResponse.json({ success: false, error: "数据库错误: " + error.message }, { status: 500 });
    }

    // 返回调试信息和成功结果
    return NextResponse.json({
      success: true,
      message: `成功导入 ${orders.length} 条订单`,
      imported: orders.length,
      debug: rows.length > 0 ? {
        headers: Object.keys(rows[0]),
        rawFirstRow: rows[0],
        processedFirstOrder: orders[0]
      } : null
    });
  } catch (error) {
    console.error("批量导入错误:", error);
    return NextResponse.json({ success: false, error: "导入失败: " + String(error) }, { status: 500 });
  }
}
