import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import ExcelJS from "exceljs";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "请选择要导出的订单" }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    let orders: any[] = [];

    if (supabase) {
      const { data, error } = await supabase
        .from("cashback_orders")
        .select("*")
        .in("id", ids)
        .order("created_at", { ascending: false });

      if (error) throw error;
      orders = data || [];
    }

    if (orders.length === 0) {
      return NextResponse.json({ error: "未找到选中的订单" }, { status: 404 });
    }

    // 下载图片并转为buffer
    async function fetchImageAsBuffer(url: string): Promise<{ buffer: Buffer | null; extension: string }> {
      if (!url) return { buffer: null, extension: 'png' };
      
      // base64格式
      if (url.startsWith('data:image/')) {
        try {
          const matches = url.match(/^data:image\/(\w+);base64,(.+)$/);
          if (matches) {
            const extension = matches[1] === 'jpeg' ? 'jpeg' : matches[1];
            const buffer = Buffer.from(matches[2], 'base64') as Buffer;
            return { buffer, extension };
          }
        } catch (e) {
          console.error('解析base64图片失败:', e);
        }
        return { buffer: null, extension: 'png' };
      }
      
      // URL格式，尝试下载
      try {
        const response = await fetch(url);
        if (!response.ok) return { buffer: null, extension: 'png' };
        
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

    // 设置列宽
    worksheet.columns = [
      { width: 12 }, // 登记日期
      { width: 12 }, // 平台
      { width: 18 }, // 订单号
      { width: 10 }, // 姓名
      { width: 10 }, // 订单价格
      { width: 20 }, // 返现原因
      { width: 10 }, // 返现金额
      { width: 20 }, // 返现账号
      { width: 12 }, // 返现日期
      { width: 10 }, // 账套
      { width: 15 }, // 聊天凭证
      { width: 10 }, // 录入员
    ];

    // 存储图片数据 {行号: base64字符串}
    const imageDataMap = new Map<number, string>();
    
    // 添加数据行
    orders.forEach((order, index) => {
      const rowIndex = index + 2;
      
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
        order.chat_screenshot ? "【图片】" : "",
        order.recorder || "",
      ]);

      row.height = 60;

      if (order.chat_screenshot) {
        imageDataMap.set(rowIndex, order.chat_screenshot);
      }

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
          const ext = extension === 'webp' ? 'png' : extension as 'png' | 'jpeg' | 'gif';
          const imageId = workbook.addImage({
            base64: base64,
            extension: ext
          });

          worksheet.addImage(imageId, {
            tl: { col: 10, row: rowIndex - 1 },
            ext: { width: 80, height: 60 }
          });
        }
      } catch (e) {
        console.error(`嵌入图片失败 (行 ${rowIndex}):`, e);
      }
    }

    // 生成文件
    const buffer = await workbook.xlsx.writeBuffer();

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="cashback_selected_${Date.now()}.xlsx"`
      }
    });
  } catch (error) {
    console.error("Export selected error:", error);
    return NextResponse.json({ error: "导出失败" }, { status: 500 });
  }
}
