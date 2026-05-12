import { NextRequest, NextResponse } from "next/server";

// 增强的发票信息提取提示词
const INVOICE_PROMPT = `你是发票信息提取助手。请从订单截图或文本中提取发票相关信息。

【重要规则】
1. 必须严格按照图片或文本中实际存在的信息提取，不要编造
2. 如果某个字段在图片或文本中找不到，填入空字符串 ""
3. 金额只要数字，不要元、¥等符号
4. 日期格式统一为 YYYY-MM-DD（如 2026-05-12）
5. 只返回标准JSON格式，不要包含任何其他文字说明
6. JSON的key必须使用英文

【需要提取的字段】
- date: 登记日期/申请日期，从日期列提取
- platform: 平台/订单来源，如天猫、京东、抖音等
- orderNo: 订单号，可能是长数字或TB开头等格式
- model: 产品型号，如双键盘、耳机等
- invoiceAmount: 开票金额，只取数字，如 499、1999
- invoiceInfo: 开票信息，公司名称和税号
- email: 接收发票的邮箱
- invoiceDate: 开票日期
- customerServiceNote: 客服备注，其他备注信息

【返回格式】
{"date":"","platform":"","orderNo":"","model":"","invoiceAmount":"","invoiceInfo":"","email":"","invoiceDate":"","customerServiceNote":""}`;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const imageBase64 = formData.get("image") as string;
    const textContent = formData.get("text") as string;

    if (!imageBase64 && !textContent) {
      return NextResponse.json(
        { success: false, error: "请提供图片或文本内容" },
        { status: 400 }
      );
    }

    // 获取 Coze API Token
    const apiToken = process.env.COZE_WORKLOAD_API_TOKEN;
    if (!apiToken) {
      return NextResponse.json(
        { success: false, error: "未配置 API Token" },
        { status: 500 }
      );
    }

    // 构建消息内容
    let content: any[] = [];

    if (imageBase64) {
      content.push({
        type: "image_url",
        image_url: {
          url: imageBase64.startsWith("data:")
            ? imageBase64
            : `data:image/jpeg;base64,${imageBase64}`,
        },
      });
    }

    if (textContent) {
      content.push({
        type: "text",
        text: `订单信息：\n${textContent}\n\n${INVOICE_PROMPT}`,
      });
    } else {
      content.push({
        type: "text",
        text: INVOICE_PROMPT,
      });
    }

    // 调用 Coze API
    const response = await fetch(
      "https://api.coze.cn/v3/chat",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          bot_id: process.env.COZE_BOT_ID || "",
          user_id: "invoice_user",
          stream: false,
          messages: [
            {
              role: "user",
              content,
            },
          ],
          extra: {
            thinking_type: 1,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Coze API error:", response.status, errorText);
      return NextResponse.json(
        { success: false, error: `API 调用失败: ${response.status}` },
        { status: 500 }
      );
    }

    const result = await response.json();

    // 提取 AI 回复内容
    let aiContent = "";
    if (result.data && result.data.messages) {
      const assistantMsg = result.data.messages.find(
        (m: any) => m.role === "assistant"
      );
      if (assistantMsg) {
        aiContent = assistantMsg.content || "";
      }
    }

    // 解析 JSON
    let invoiceData: any = {};
    try {
      // 尝试从回复中提取 JSON
      const jsonMatch =
        aiContent.match(/\{[\s\S]*\}/) ||
        aiContent.match(/```json\n([\s\S]*?)\n```/);
      if (jsonMatch) {
        const jsonStr = jsonMatch[1] || jsonMatch[0];
        invoiceData = JSON.parse(jsonStr);
      } else {
        // 尝试直接解析整个回复
        invoiceData = JSON.parse(aiContent);
      }
    } catch (parseError) {
      console.error("JSON parse error:", parseError, "Content:", aiContent);
      return NextResponse.json({
        success: true,
        data: {
          date: "",
          platform: "",
          orderNo: "",
          model: "",
          invoiceAmount: "",
          invoiceInfo: "",
          email: "",
          invoiceDate: "",
          customerServiceNote: "",
        },
        note: "识别结果解析失败，请手动填写",
      });
    }

    return NextResponse.json({
      success: true,
      data: invoiceData,
    });
  } catch (error: any) {
    console.error("Invoice recognize error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "识别失败" },
      { status: 500 }
    );
  }
}
