import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import * as XLSX from "xlsx";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const platform = searchParams.get("platform") || "";
    const startDate = searchParams.get("startDate") || "";
    const endDate = searchParams.get("endDate") || "";

    const supabase = getSupabaseClient();
    let orders: any[] = [];

    if (supabase) {
      let query = supabase
        .from("cashback_orders")
        .select("*")
        .order("created_at", { ascending: false });

      if (search) {
        query = query.or(`order_no.ilike.%${search}%,customer_name.ilike.%${search}%,cashback_account.ilike.%${search}%,cashback_reason.ilike.%${search}%`);
      }
      if (platform) {
        query = query.eq("platform", platform);
      }
      if (startDate) {
        query = query.gte("date", startDate);
      }
      if (endDate) {
        query = query.lte("date", endDate);
      }

      const { data, error } = await query;
      if (error) throw error;
      orders = data || [];
    }

    // 转换为Excel数据
    const exportData = orders.map(order => ({
      "登记日期": order.date || "",
      "平台": order.platform || "",
      "订单号": order.order_no || "",
      "姓名": order.customer_name || "",
      "订单价格": order.price || "",
      "返现原因": order.cashback_reason || "",
      "返现金额": order.cashback_amount || "",
      "返现账号": order.cashback_account || "",
      "返现日期": order.cashback_date || "",
      "账套": order.account_set || "",
      "聊天凭证": order.chat_screenshot ? String(order.chat_screenshot).substring(0, 1000) : "", // 截断超长文本
      "录入员": order.recorder || "",
      "创建时间": order.created_at ? new Date(order.created_at).toLocaleString("zh-CN") : "",
    }));

    // 添加合计行
    const totalAmount = orders.reduce((sum, o) => sum + (parseFloat(o.cashback_amount) || 0), 0);
    exportData.push({
      "登记日期": "",
      "平台": "",
      "订单号": "",
      "姓名": "",
      "订单价格": "",
      "返现原因": "合计",
      "返现金额": totalAmount.toFixed(2),
      "返现账号": "",
      "返现日期": "",
      "账套": "",
      "聊天凭证": "",
      "录入员": "",
      "创建时间": "",
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    
    // 设置列宽
    ws['!cols'] = [
      { wch: 12 }, // 登记日期
      { wch: 12 }, // 平台
      { wch: 18 }, // 订单号
      { wch: 10 }, // 姓名
      { wch: 12 }, // 订单价格
      { wch: 12 }, // 返现原因
      { wch: 12 }, // 返现金额
      { wch: 18 }, // 返现账号
      { wch: 12 }, // 返现日期
      { wch: 12 }, // 账套
      { wch: 15 }, // 聊天凭证
      { wch: 10 }, // 录入员
      { wch: 20 }, // 创建时间
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "返现订单");

    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "buffer" });

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`返现订单汇总_${new Date().toISOString().split("T")[0]}.xlsx`)}`,
      },
    });
  } catch (error: any) {
    console.error("[CashbackOrders Export] Error:", error);
    return NextResponse.json({ error: error.message || "导出失败" }, { status: 500 });
  }
}
