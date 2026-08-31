import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils, Message, ContentPart } from "coze-coding-dev-sdk";

const SYSTEM_PROMPT = `你是一个专业的售后订单信息提取助手。请从提供的文本或图片中提取售后订单的相关信息。

当前年份是2026年，如果图片或文本中的日期没有年份，请默认使用2026年。

需要提取的字段（15个）：
1. 日期 (date) - 订单日期，格式 YYYY-MM-DD，年份默认使用2026年
2. 平台 (platform) - 客户购买商品的平台，如天猫、京东、抖音等
3. 订单编号 (orderNo) - 原购物订单的编号
4. 客户姓名 (customerName) - 客户名称
5. 电话 (phone) - 客户联系电话，支持手机号、座机、虚拟号等各种格式，不要限制位数
6. 地址 (address) - 客户收货地址
7. 退款金额 (price) - 订单金额
8. 售后类型 (afterSalesType) - 售后类型：退货/换货/维修/召回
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

// 将URL或Data URL转换为base64 Data URL
async function convertToBase64DataUrl(url: string): Promise<string> {
  console.log("Converting URL to base64:", url.substring(0, 100));
  
  // 如果已经是data URL，直接返回
  if (url.startsWith("data:")) {
    console.log("URL is already data URL");
    return url;
  }
  
  // 否则下载图片并转换为base64
  try {
    console.log("Fetching image from URL...");
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'image/*',
      },
    });
    console.log("Fetch response status:", response.status, "ok:", response.ok);
    
    if (!response.ok) {
      console.error("Fetch failed with status:", response.status);
      throw new Error(`Failed to fetch image: ${response.status}`);
    }
    
    const contentType = response.headers.get("content-type") || "image/png";
    console.log("Content-Type:", contentType);
    
    const arrayBuffer = await response.arrayBuffer();
    console.log("ArrayBuffer size:", arrayBuffer.byteLength);
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString("base64");
    const dataUrl = `data:${contentType};base64,${base64}`;
    console.log("Generated data URL length:", dataUrl.length);
    return dataUrl;
  } catch (error) {
    console.error("Failed to convert image to base64:", error);
    throw error;
  }
}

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
      // 将图片URL转换为base64 Data URL
      let dataUrl = imageUrl;
      try {
        dataUrl = await convertToBase64DataUrl(imageUrl);
        console.log("Converted data URL (first 100 chars):", dataUrl.substring(0, 100));
      } catch (error) {
        return NextResponse.json(
          { success: false, error: "图片加载失败，请检查图片链接是否有效" },
          { status: 400 }
        );
      }
      
      contentParts.push({
        type: "image_url",
        image_url: {
          url: dataUrl,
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
        model: "doubao-seed-2-0-mini-260215",
        temperature: 0.3,
      }
    );

    // Parse the response
    let extractedData;
    const rawContent = response.content.trim();
    console.log("LLM raw response:", rawContent);
    
    try {
      // Try to extract JSON from the response
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        extractedData = JSON.parse(jsonMatch[0]);
      } else {
        // Try to parse the whole content as JSON
        extractedData = JSON.parse(rawContent);
      }
    } catch {
      // If JSON parsing fails, return raw text
      console.log("JSON parse failed, returning raw text");
      return NextResponse.json({
        success: true,
        data: rawContent,
        rawText: true,
      });
    }
    
    console.log("Parsed data:", extractedData);
    
    // 检查是否为空对象
    const isEmptyObject = extractedData && typeof extractedData === 'object' && Object.keys(extractedData).length === 0;
    
    // 如果是空对象且有图片，说明图片可能无法被识别
    if (isEmptyObject && imageUrl) {
      return NextResponse.json({
        success: false,
        error: "无法从图片中识别到订单信息，请确保图片清晰且包含订单相关内容",
      }, { status: 400 });
    }
    
    // 如果是空对象且有文本，返回友好提示
    if (isEmptyObject && text) {
      return NextResponse.json({
        success: false,
        error: "无法从文本中识别到订单信息，请检查文本格式是否正确",
      }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: extractedData,
    });
  } catch (error: any) {
    console.error("Smart input error:", error);
    
    // 检测特定错误类型
    const errorMessage = error?.message || '';
    
    if (errorMessage.includes('Image dimensions are too small')) {
      return NextResponse.json(
        { success: false, error: "图片尺寸太小，请使用尺寸大于14x14像素的图片" },
        { status: 400 }
      );
    }
    
    if (errorMessage.includes('Invalid base64')) {
      return NextResponse.json(
        { success: false, error: "图片格式无效，请确保图片清晰且可正常加载" },
        { status: 400 }
      );
    }
    
    return NextResponse.json(
      { success: false, error: "智能识别失败，请重试" },
      { status: 500 }
    );
  }
}
