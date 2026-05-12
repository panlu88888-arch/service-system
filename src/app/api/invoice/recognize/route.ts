import { NextRequest, NextResponse } from "next/server";

// 发票识别接口
export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    
    let imageBase64: string | null = null;
    let textContent: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      imageBase64 = formData.get("image") as string | null;
      textContent = formData.get("text") as string | null;
    } else {
      const body = await request.json();
      imageBase64 = body.image || null;
      textContent = body.text || null;
    }

    // 至少需要图片或文本之一
    if (!imageBase64 && !textContent) {
      return NextResponse.json({ success: false, error: "请上传发票图片或输入发票信息文本" }, { status: 400 });
    }

    // 调用 AI 模型识别发票信息
    const apiKey = process.env.DOUBAO_API_KEY;
    const model = process.env.DOUBAO_MODEL || "doubao-seed-1-5-25rc-250615";

    if (!apiKey) {
      // 如果没有 API Key，返回模拟数据用于演示
      const mockData = {
        date: new Date().toISOString().split("T")[0],
        platform: "天猫",
        orderNo: "TB" + Date.now().toString().slice(-10),
        model: "双键盘",
        invoiceAmount: "1999.00",
        invoiceInfo: "公司名称：北京视感科技有限公司\n税号：91110108MA01XXXXX",
        email: "customer@example.com",
        invoiceDate: new Date().toISOString().split("T")[0],
        customerServiceNote: "",
      };

      return NextResponse.json({
        success: true,
        data: mockData,
        note: "使用演示模式，请配置 Doubao API Key 以启用真实识别",
      });
    }

    // 构建提示词
    const prompt = `请从以下发票信息中提取以下字段，并以JSON格式返回：
{
  "date": "登记日期，格式YYYY-MM-DD",
  "platform": "购货平台（如天猫、京东、抖音等）",
  "orderNo": "订单号",
  "model": "产品型号",
  "invoiceAmount": "开票金额（数字）",
  "invoiceInfo": "开票信息（公司名称、税号等）",
  "email": "邮箱号",
  "invoiceDate": "开票日期，格式YYYY-MM-DD",
  "customerServiceNote": "客服备注（如有）"
}

请只返回JSON，不要包含其他文字。如果某个字段无法识别，请返回空字符串。注意：只识别发票相关的信息，不要编造数据。`;

    // 构建消息内容
    let messages: any[] = [];
    
    if (imageBase64 && textContent) {
      // 两者都有
      messages = [{
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: {
              url: imageBase64.startsWith("data:") ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`,
            },
          },
          {
            type: "text",
            text: `图片和文本信息：\n${textContent}\n\n${prompt}`,
          },
        ],
      }];
    } else if (imageBase64) {
      // 只有图片
      messages = [{
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: {
              url: imageBase64.startsWith("data:") ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`,
            },
          },
          {
            type: "text",
            text: prompt,
          },
        ],
      }];
    } else {
      // 只有文本
      messages = [{
        role: "user",
        content: `${textContent}\n\n${prompt}`,
      }];
    }

    // 调用豆包模型
    const response = await fetch(`https://ark.cn-beijing.volces.com/api/v3/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
        max_tokens: 1000,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Doubao API error:", errorText);
      return NextResponse.json({ success: false, error: "发票识别失败，请重试" }, { status: 500 });
    }

    const result = await response.json();
    const content = result.choices?.[0]?.message?.content || "";

    // 解析 JSON 响应
    try {
      // 尝试提取 JSON 部分
      let jsonStr = content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }

      const parsedData = JSON.parse(jsonStr);

      return NextResponse.json({
        success: true,
        data: {
          date: parsedData.date || "",
          platform: parsedData.platform || "",
          orderNo: parsedData.orderNo || "",
          model: parsedData.model || "",
          invoiceAmount: parsedData.invoiceAmount || "",
          invoiceInfo: parsedData.invoiceInfo || "",
          email: parsedData.email || "",
          invoiceDate: parsedData.invoiceDate || "",
          customerServiceNote: parsedData.customerServiceNote || "",
        },
      });
    } catch (parseError) {
      console.error("Parse error:", parseError, content);
      return NextResponse.json({ success: false, error: "发票识别解析失败" }, { status: 500 });
    }
  } catch (error) {
    console.error("Invoice recognition error:", error);
    return NextResponse.json({ success: false, error: "发票识别失败" }, { status: 500 });
  }
}
