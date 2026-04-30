import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils, Message, ContentPart } from "coze-coding-dev-sdk";

const SYSTEM_PROMPT = `你是一个专业的售后订单信息提取助手。请从提供的文本或图片中提取售后订单的相关信息。

需要提取的字段（15个）：
1. 日期 (date) - 订单日期，格式 YYYY-MM-DD
2. 平台 (platform) - 客户购买商品的平台，如天猫、京东、抖音等
3. 订单编号 (orderNo) - 原购物订单的编号
4. 客户姓名 (customerName) - 客户名称
5. 电话 (phone) - 客户联系电话，支持手机号、座机、虚拟号等各种格式，不要限制位数
6. 地址 (address) - 客户收货地址
7. 退款金额 (price) - 订单金额
8. 售后类型 (afterSalesType) - 售后类型：退货/换货/维修/拒收退回
9. 售后原因 (afterSalesReason) - 申请售后的具体原因
10. 备注 (note) - 订单备注信息
11. 退回物流单号 (returnLogisticsNo) - 退回商品的物流单号
12. 到仓日期 (warehouseDate) - 商品到达仓库的日期，格式 YYYY-MM-DD
13. 型号 (model) - 商品型号
14. 副品 (defective) - 是否副品：是/否
15. SN码 (snCode) - 产品序列号

请以JSON格式返回提取的信息，只返回JSON，不要有其他文字。
如果某个字段无法确定，请使用空字符串""。
如果包含图片，请仔细分析图片内容，识别其中的文字和数字。`;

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

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // Build content parts
    const contentParts: ContentPart[] = [];

    if (text) {
      contentParts.push({
        type: "text",
        text: `${text}\n\n请提取上述内容中的售后订单信息，返回JSON格式。`,
      });
    }

    if (imageUrl) {
      contentParts.push({
        type: "image_url",
        image_url: {
          url: imageUrl,
          detail: "high",
        },
      });
    }

    const messages: Message[] = [
      { role: "user", content: contentParts },
    ];

    // Call LLM for extraction
    const response = await client.invoke(
      [
        { role: "system", content: SYSTEM_PROMPT },
        ...messages,
      ],
      {
        model: "doubao-seed-1-8-251228",
        temperature: 0.3,
      }
    );

    // Parse the response
    let extractedData;
    try {
      const content = response.content.trim();
      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        extractedData = JSON.parse(jsonMatch[0]);
      } else {
        // Try to parse the whole content as JSON
        extractedData = JSON.parse(content);
      }
    } catch {
      // If JSON parsing fails, return raw text
      return NextResponse.json({
        success: true,
        data: response.content,
        rawText: true,
      });
    }

    return NextResponse.json({
      success: true,
      data: extractedData,
    });
  } catch (error) {
    console.error("Smart input error:", error);
    return NextResponse.json(
      { success: false, error: "智能识别失败，请重试" },
      { status: 500 }
    );
  }
}
