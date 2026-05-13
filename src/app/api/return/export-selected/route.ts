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
      .from("return_orders")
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
      "退款日期": order.refund_date || "",
      "购货平台": order.platform || "",
      "订单号": order.order_no || "",
      "客户姓名": order.customer_name || "",
      "电话": order.phone || "",
      "地址": order.address || "",
      "退款金额": order.refund_amount || "",
      "售后类型": order.after_sales_type || "",
      "售后原因": order.return_reason || "",
      "备注": order.note || "",
      "退回物流单号": order.return_logistics_no || "",
      "到仓日期": order.arrival_date || "",
      "型号": order.model || "",
      "SN码": order.sn_code || "",
      "副品": order.defective || "",
      "退款状态": order.refund_status || "",
    }));

    // 创建工作簿
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportData);

    // 设置列宽
    ws["!cols"] = [
      { wch: 12 }, // 退款日期
      { wch: 12 }, // 购货平台
      { wch: 18 }, // 订单号
      { wch: 10 }, // 客户姓名
      { wch: 14 }, // 电话
      { wch: 30 }, // 地址
      { wch: 10 }, // 退款金额
      { wch: 10 }, // 售后类型
      { wch: 15 }, // 售后原因
      { wch: 20 }, // 备注
      { wch: 18 }, // 退回物流单号
      { wch: 12 }, // 到仓日期
      { wch: 15 }, // 型号
      { wch: 15 }, // SN码
      { wch: 8 },  // 副品
      { wch: 10 }, // 退款状态
    ];

    XLSX.utils.book_append_sheet(wb, ws, "退货订单");

    // 生成 buffer
    const buffer = XLSX.write(wb, { type: "base64", bookType: "xlsx" });

    return NextResponse.json({
      success: true,
      data: buffer,
      filename: `退货订单选中_${new Date().toISOString().split("T")[0]}.xlsx`,
    });
  } catch (error) {
    console.error("Export selected error:", error);
    return NextResponse.json({ success: false, error: "导出失败" }, { status: 500 });
  }
}
