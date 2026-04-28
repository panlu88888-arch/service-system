import { NextRequest, NextResponse } from "next/server";

// POST /api/return/smart-input - 智能提取退货订单信息
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { text, imageUrl } = body;

    if (!text && !imageUrl) {
      return NextResponse.json(
        { success: false, error: "请提供文本内容或图片URL" },
        { status: 400 }
      );
    }

    // 简单文本提取逻辑
    const extracted: Record<string, string> = {};
    
    if (text) {
      // 提取日期
      const dateMatch = text.match(/(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}[日]?)/);
      if (dateMatch) {
        extracted.date = dateMatch[1].replace(/[年月日]/g, "-").replace(/-$/, "");
      }

      // 提取价格
      const priceMatch = text.match(/(?:¥|价格|金额|￥)[:：]?\s*([\d.]+)/i);
      if (priceMatch) {
        extracted.price = priceMatch[1];
        extracted.refundAmount = priceMatch[1];
      }

      // 提取电话
      const phoneMatch = text.match(/(?:电话|手机|Tel|Phone)[:：]?\s*([\d-]+)/i);
      if (phoneMatch) {
        extracted.phone = phoneMatch[1];
      } else {
        // 通用电话提取
        const generalPhone = text.match(/1[3-9]\d{9}/);
        if (generalPhone) {
          extracted.phone = generalPhone[0];
        }
      }

      // 提取订单编号
      const orderMatch = text.match(/(?:订单|单号|Order)[:：]?\s*([A-Za-z0-9\-]+)/i);
      if (orderMatch) {
        extracted.orderNo = orderMatch[1];
      }

      // 提取客户姓名
      const nameMatch = text.match(/(?:姓名|客户|名字|Name)[:：]?\s*([^\s,，]+)/i);
      if (nameMatch) {
        extracted.customerName = nameMatch[1];
      }

      // 提取平台
      const platforms = ["天猫", "京东", "抖音", "拼多多", "小红书", "快手", "得物", "微信", "B站"];
      for (const p of platforms) {
        if (text.includes(p)) {
          extracted.platform = p;
          break;
        }
      }

      // 提取退货原因
      const reasonMatch = text.match(/(?:原因|理由|退货原因)[:：]?\s*(.+?)(?:\n|$)/i);
      if (reasonMatch) {
        extracted.returnReason = reasonMatch[1].trim();
      }

      // 提取物流单号
      const logisticsMatch = text.match(/(?:物流|快递|单号)[:：]?\s*([A-Za-z0-9]+)/i);
      if (logisticsMatch) {
        extracted.returnLogisticsNo = logisticsMatch[1];
      }

      // 提取地址
      const addressMatch = text.match(/(?:地址|收货地址)[:：]?\s*(.+?)(?:\n|$)/i);
      if (addressMatch) {
        extracted.address = addressMatch[1].trim();
      }

      // 提取特殊备注
      const noteMatch = text.match(/(?:备注|说明)[:：]?\s*(.+?)(?:\n|$)/i);
      if (noteMatch) {
        extracted.specialNote = noteMatch[1].trim();
      }
    }

    // 如果有图片URL，返回提示信息
    if (imageUrl) {
      extracted._note = "图片识别功能暂不可用，请手动填写信息";
    }

    return NextResponse.json({
      success: true,
      data: extracted,
      message: "文本信息已提取，请检查并补充图片中的内容",
    });
  } catch (error) {
    console.error("Smart input error:", error);
    return NextResponse.json(
      { success: false, error: "处理失败" },
      { status: 500 }
    );
  }
}

// GET /api/return/smart-input - 健康检查
export async function GET() {
  return NextResponse.json({ success: true, message: "Return Smart Input API" });
}
