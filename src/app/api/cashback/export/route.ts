import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";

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

    // 解析图片数据（支持URL和base64格式）
    function parseImageData(data: string): { buffer: Buffer | null; extension: string } | null {
      if (!data) return null;
      
      // base64格式: data:image/jpeg;base64,xxxxx
      if (data.startsWith('data:image/')) {
        try {
          const matches = data.match(/^data:image\/(\w+);base64,(.+)$/);
          if (matches) {
            const extension = matches[1] === 'jpeg' ? 'jpeg' : matches[1];
            const buffer = Buffer.from(matches[2], 'base64') as Buffer;
            return { buffer, extension };
          }
        } catch (e) {
          console.error('解析base64图片失败:', e);
        }
        return null;
      }
      
      // URL格式
      return null; // URL格式需要异步处理
    }

    // 下载图片并转为buffer
    async function fetchImageAsBuffer(url: string): Promise<{ buffer: Buffer | null; extension: string }> {
      if (!url) return { buffer: null, extension: 'png' };
      
      // 先尝试解析base64格式
      const parsed = parseImageData(url);
      if (parsed && parsed.buffer) {
        return parsed;
      }
      
      // URL格式，尝试下载
      try {
        const response = await fetch(url);
        if (!response.ok) return { buffer: null, extension: 'png' };
        
        // 尝试从Content-Type获取图片格式
        const contentType = response.headers.get('content-type') || '';
        let extension = 'png';
        if (contentType.includes('jpeg') || contentType.includes('jpg')) {
          extension = 'jpeg';
        } else if (contentType.includes('png')) {
          extension = 'png';
        } else if (contentType.includes('gif')) {
          extension = 'gif';
        } else if (contentType.includes('webp')) {
          extension = 'webp';
        }
        
        const arrayBuffer = await response.arrayBuffer();
        return { buffer: Buffer.from(arrayBuffer) as Buffer, extension };
      } catch {
        return { buffer: null, extension: 'png' };
      }
    }

    // 创建工作簿
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "视感科技客服数据中心";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("返现订单");

    // 定义表头
    const headers = [
      "登记日期", "平台", "订单号", "姓名", "订单价格", 
      "返现原因", "返现金额", "返现账号", "返现日期", 
      "账套", "聊天凭证", "录入员"
    ];

    // 添加表头行
    const headerRow = worksheet.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" }
      };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
    });

    // 存储图片数据 {行号: base64字符串}
    const imageDataMap = new Map<number, string>();
    
    // 添加数据行
    orders.forEach((order, index) => {
      const rowIndex = index + 2; // 数据行从第2行开始（1是表头）
      
      const row = worksheet.addRow([
        order.date || "",
        order.platform || "",
        order.order_no || "",
        order.customer_name || "",
        order.price || "",
        order.cashback_reason || "",
        order.cashback_amount || "",
        order.cashback_account || "",
        order.cashback_date || "",
        order.account_set || "",
        order.chat_screenshot ? "【图片】" : "", // 占位符
        order.recorder || "",
      ]);

      // 设置行高（为图片预留空间）
      row.height = 60;

      // 存储需要嵌入图片的行和URL
      if (order.chat_screenshot) {
        imageDataMap.set(rowIndex, order.chat_screenshot);
      }

      // 设置单元格样式
      row.eachCell((cell) => {
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" }
        };
        cell.alignment = { vertical: "middle" };
      });
    });

    // 添加合计行
    const totalAmount = orders.reduce((sum, o) => sum + (parseFloat(o.cashback_amount) || 0), 0);
    const totalRow = worksheet.addRow([
      "", "", "", "", "",
      "合计", totalAmount.toFixed(2), "", "", "", "", ""
    ]);
    totalRow.font = { bold: true };
    totalRow.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" }
      };
    });

    // 嵌入图片
    for (const [rowIndex, imageUrl] of imageDataMap.entries()) {
      try {
        const { buffer, extension } = await fetchImageAsBuffer(imageUrl);
        if (buffer) {
          const base64 = buffer.toString("base64");
          // ExcelJS 只支持 png, jpeg, gif 格式
          const ext = extension === 'webp' ? 'png' : extension as 'png' | 'jpeg' | 'gif';
          const imageId = workbook.addImage({
            base64: base64,
            extension: ext
          });
          
          // 聊天凭证在第11列（索引10）
          // 图片嵌入到单元格内，使用固定尺寸
          worksheet.addImage(imageId, {
            tl: { col: 10, row: rowIndex - 1 },
            ext: { width: 80, height: 60 },
            editAs: "one-cell"
          });
        }
      } catch (err) {
        console.error(`嵌入图片失败，行${rowIndex}:`, err);
      }
    }

    // 设置列宽
    worksheet.columns = [
      { width: 12 },  // 登记日期
      { width: 12 },  // 平台
      { width: 20 },  // 订单号
      { width: 10 },  // 姓名
      { width: 12 },  // 订单价格
      { width: 15 },  // 返现原因
      { width: 12 },  // 返现金额
      { width: 20 },  // 返现账号
      { width: 12 },  // 返现日期
      { width: 12 },  // 账套
      { width: 15 },  // 聊天凭证
      { width: 10 },  // 录入员
    ];

    // 写入buffer
    const buffer = await workbook.xlsx.writeBuffer();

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
