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

    // 构建提示词 - 针对电商开票申请列表优化
    const prompt = `你是一个发票信息提取助手。请从提供的订单截图或文本中提取发票相关信息。

重点关注以下字段（请严格按照图片或文本中实际存在的信息提取，不要编造）：

1. date (登记日期): 从订单申请日期列提取，格式YYYY-MM-DD
2. platform (平台): 从订单来源提取，如天猫、京东、抖音等
3. orderNo (订单号): 提取订单编号，可能是数字或TB开头等格式
4. model (型号): 产品型号，如双键盘、耳机等
5. invoiceAmount (开票金额): 只取数字，如499、1999等
6. invoiceInfo (开票信息): 公司名称和税号
7. email (邮箱): 接收发票的邮箱
8. invoiceDate (开票日期): 开票日期，格式YYYY-MM-DD
9. customerServiceNote (客服备注): 其他备注信息

重要规则：
- 必须严格按照图片或文本中实际存在的信息提取
- 如果某个字段在图片或文本中找不到，填入空字符串 ""
- 金额只要数字，不要元、¥等符号
- 只返回标准JSON格式，不要包含任何其他文字说明
- JSON的key必须使用英文

返回格式：
{"date":"","platform":"","orderNo":"","model":"","invoiceAmount":"","invoiceInfo":"","email":"","invoiceDate":"","customerServiceNote":""}`;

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
