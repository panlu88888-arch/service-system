import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import * as XLSX from "xlsx";

export async function POST(request: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ success: false, error: "请选择要导出的订单" }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
    }

    // 获取选中的订单
    const { data: orders, error } = await supabase
      .from("replace_orders")
      .select("*")
      .in("id", ids);

    if (error) {
      console.error("Query error:", error);
      return NextResponse.json({ success: false, error: "查询失败" }, { status: 500 });
    }

    if (!orders || orders.length === 0) {
      return NextResponse.json({ success: false, error: "未找到订单" }, { status: 404 });
    }

    // 转换数据为导出格式
    const exportData = orders.map((order) => ({
      "平台": order.platform || "",
      "订单编号": order.order_no || "",
      "姓名": order.customer_name || "",
      "电话": order.phone || "",
      "地址": order.address || "",
      "型号": order.model || "",
      "副品": order.defective || "",
      "售后类型": order.after_sales_type || "",
      "售后原因": order.replace_reason || "",
      "寄出快递单号": order.new_logistics_no || "",
      "出库日期": order.delivery_date || "",
      "特殊备注": order.special_note || "",
      "录入员": order.recorder || "",
      "退回单号": order.old_logistics_no || "",
    }));

    // 创建工作簿
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportData);

    // 设置列宽
    ws["!cols"] = [
      { wch: 12 }, // 平台
      { wch: 18 }, // 订单编号
      { wch: 10 }, // 姓名
      { wch: 14 }, // 电话
      { wch: 30 }, // 地址
      { wch: 15 }, // 型号
      { wch: 8 },  // 副品
      { wch: 10 }, // 售后类型
      { wch: 15 }, // 售后原因
      { wch: 18 }, // 寄出快递单号
      { wch: 12 }, // 出库日期
      { wch: 20 }, // 特殊备注
      { wch: 10 }, // 录入员
      { wch: 18 }, // 退回单号
    ];

    XLSX.utils.book_append_sheet(wb, ws, "补发订单");

    // 生成 buffer
    const buffer = XLSX.write(wb, { type: "base64", bookType: "xlsx" });

    return NextResponse.json({
      success: true,
      data: buffer,
      filename: `补发订单选中_${new Date().toISOString().split("T")[0]}.xlsx`,
    });
  } catch (error) {
    console.error("Export selected error:", error);
    return NextResponse.json({ success: false, error: "导出失败" }, { status: 500 });
  }
}
