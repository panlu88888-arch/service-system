import { NextRequest, NextResponse } from "next/server";
import { LLMClient, Config, HeaderUtils, Message, ContentPart } from "coze-coding-dev-sdk";

// 将URL或Data URL或base64字符串转换为base64 Data URL
async function convertToBase64DataUrl(input: string): Promise<string> {
  console.log("[Invoice] Converting to data URL, input starts with:", input.substring(0, 50));
  
  // 如果已经是 data URL，直接返回
  if (input.startsWith("data:")) {
    console.log("[Invoice] Already a data URL");
    return input;
  }
  
  // 如果是纯 base64 字符串（不含前缀），添加 JPEG 前缀
  if (/^[A-Za-z0-9+/=]{20,}$/.test(input)) {
    console.log("[Invoice] Detected raw base64 string, adding prefix");
    return `data:image/jpeg;base64,${input}`;
  }
  
  // 否则作为 URL 下载
  try {
    console.log("[Invoice] Fetching image from URL...");
    const response = await fetch(input, {
      method: 'GET',
      headers: {
        'Accept': 'image/*',
      },
    });
    console.log("[Invoice] Fetch response status:", response.status, "ok:", response.ok);
    
    if (!response.ok) {
      console.error("[Invoice] Fetch failed with status:", response.status);
      throw new Error(`Failed to fetch image: ${response.status}`);
    }
    
    const contentType = response.headers.get("content-type") || "image/png";
    console.log("[Invoice] Content-Type:", contentType);
    
    const arrayBuffer = await response.arrayBuffer();
    console.log("[Invoice] ArrayBuffer size:", arrayBuffer.byteLength);
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString("base64");
    const dataUrl = `data:${contentType};base64,${base64}`;
    console.log("[Invoice] Generated data URL length:", dataUrl.length);
    return dataUrl;
  } catch (error) {
    console.error("[Invoice] Failed to convert image to base64:", error);
    throw error;
  }
}

// 从纯文本中识别发票信息（备用方案）
function recognizeFromText(text: string): any {
  const result: any = {
    platform: "",
    orderNo: "",
    invoiceAmount: "",
    invoiceDate: "",
    invoiceTitle: "",
    remark: ""
  };
  
  // 提取订单号
  const orderPatterns = [
    /订单号[：:]\s*([A-Z0-9]{10,30})/i,
    /订单[：:]\s*([A-Z0-9]{10,30})/i,
    /(\d{15,25})/,
  ];
  for (const pattern of orderPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.orderNo = match[1];
      break;
    }
  }
  
  // 提取金额
  const amountPatterns = [
    /金额[：:]\s*([¥￥]?\s*[\d,]+\.?\d*)/,
    /(?:总价|合计)[：:]\s*([¥￥]?\s*[\d,]+\.?\d*)/,
    /([¥￥][\d,]+\.?\d{0,2})/,
  ];
  for (const pattern of amountPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.invoiceAmount = match[1].replace(/[¥￥,\s]/g, "");
      break;
    }
  }
  
  // 提取日期
  const datePatterns = [
    /(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}[日]?)/,
    /(\d{4})\.(\d{1,2})\.(\d{1,2})/,
  ];
  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      result.invoiceDate = match[0].replace(/年|月|日/g, "-").replace(/^\-|\-$/g, "").replace(/\.{2,}/g, "-");
      break;
    }
  }
  
  // 提取平台
  const platformPatterns = [
    /(天猫|淘宝|京东|抖音|拼多多|小红书|快手|得物|有品|微信|小红书)/,
  ];
  for (const pattern of platformPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.platform = match[1];
      break;
    }
  }
  
  // 提取发票抬头（抬头名称 + 纳税人识别号）
  let titleName = "";
  let taxId = "";
  
  // 提取抬头名称
  const titleNamePatterns = [
    /抬头名称[：:（\(]\s*[^）)]*[）)]?\s*[：:]?\s*([^\n\r,，,]{2,50})/,
    /购买方名称[：:]\s*([^\n\r,，,]{2,50})/,
    /发票抬头[：:]\s*([^\n\r,，,]{2,50})/,
    /公司名称[：:]\s*([^\n\r,，,]{2,50})/,
  ];
  for (const pattern of titleNamePatterns) {
    const match = text.match(pattern);
    if (match) {
      titleName = match[1].trim();
      break;
    }
  }
  
  // 提取纳税人识别号
  const taxIdPatterns = [
    /纳税人识别号[：:]\s*([A-Z0-9]{15,20})/i,
    /税号[：:]\s*([A-Z0-9]{15,20})/i,
    /识别号[：:]\s*([A-Z0-9]{15,20})/i,
  ];
  for (const pattern of taxIdPatterns) {
    const match = text.match(pattern);
    if (match) {
      taxId = match[1];
      break;
    }
  }
  
  // 合并发票抬头
  if (titleName && taxId) {
    result.invoiceTitle = `${titleName} ${taxId}`;
  } else if (titleName) {
    result.invoiceTitle = titleName;
  } else if (taxId) {
    result.invoiceTitle = taxId;
  } else {
    // 尝试匹配个人姓名
    const personalPatterns = [
      /(刘\S{1,10}|王\S{1,10}|张\S{1,10}|李\S{1,10})发票/,
      /名称[：:]\s*([^\n\r,，,]{2,10})/,
    ];
    for (const pattern of personalPatterns) {
      const match = text.match(pattern);
      if (match) {
        result.invoiceTitle = match[1];
        break;
      }
    }
  }
  
  return result;
}

export async function POST(request: NextRequest) {
  try {
    // 支持 multipart/form-data 和 application/json
    const contentType = request.headers.get("content-type") || "";
    
    let text = "";
    let imageUrl = "";
    
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      text = formData.get("text") as string || "";
      imageUrl = formData.get("image") as string || "";
    } else {
      const body = await request.json();
      text = body.text || "";
      imageUrl = body.imageUrl || body.image || "";
    }

    console.log("[Invoice Recognize] Request received, has text:", !!text, "has imageUrl:", !!imageUrl);

    if (!text && !imageUrl) {
      return NextResponse.json(
        { success: false, error: "请提供文本内容或图片URL" },
        { status: 400 }
      );
    }

    // 使用 SDK 的 LLMClient（与 smart-input 相同的方式）
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // Build content parts
    const contentParts: ContentPart[] = [];

    if (text) {
      contentParts.push({
        type: "text",
        text: `${text}\n\n请提取上述内容中的发票信息，返回JSON格式。`,
      });
    }

    if (imageUrl) {
      // 将图片URL转换为base64 Data URL
      try {
        imageUrl = await convertToBase64DataUrl(imageUrl);
        console.log("[Invoice] Converted image URL (first 100 chars):", imageUrl.substring(0, 100));
      } catch (error) {
        return NextResponse.json(
          { success: false, error: "图片加载失败，请检查图片链接是否有效" },
          { status: 400 }
        );
      }
      
      contentParts.push({
        type: "image_url",
        image_url: {
          url: imageUrl,
          detail: "high",
        },
      });
    }

    const systemPrompt = `你是一个专业的发票信息识别助手。请从以下文本或图片中提取发票申请信息。

需要提取的字段：
- platform: 购货平台（如天猫、京东、抖音等）
- orderNo: 订单编号
- invoiceAmount: 发票金额（数字，如 499.00）
- invoiceDate: 开票日期（YYYY-MM-DD格式，如果图片中没有年份，默认使用当前年份${new Date().getFullYear()}）
- invoiceTitle: 发票抬头，格式为"抬头名称 纳税人识别号"（如"山西东方古堡文创有限公司 91140502MA0MTPMC11"）
  - 抬头名称：购买方名称，如"山西东方古堡文创有限公司"
  - 纳税人识别号：如"91140502MA0MTPMC11"，通常是15-20位的字母数字组合
  - 如果只有抬头名称没有纳税人识别号，只返回抬头名称
  - 如果抬头名称和纳税人识别号都有，用空格分隔返回
- remark: 备注

请以JSON格式返回，只返回JSON，不要有其他文字。
如果某个字段无法确定，请使用空字符串""。`;

    const messages: Message[] = [
      { role: "user", content: contentParts },
    ];

    // Call LLM for extraction
    const response = await client.invoke(
      [
        { role: "system", content: systemPrompt },
        ...messages,
      ],
      {
        model: "doubao-seed-2-0-lite-260215",
        temperature: 0.3,
      }
    );

    // Parse the response
    let extractedData;
    const rawContent = response.content.trim();
    console.log("[Invoice] LLM raw response:", rawContent);
    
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
      // 如果 JSON 解析失败，回退到纯文本识别
      console.log("[Invoice] JSON parse failed, using text recognition");
      if (text) {
        extractedData = recognizeFromText(text);
      } else {
        return NextResponse.json({
          success: false,
          error: "无法从图片中识别发票信息，请尝试输入文本描述",
        }, { status: 400 });
      }
    }
    
    console.log("[Invoice] Parsed data:", extractedData);

    // 标准化字段名
    return NextResponse.json({
      success: true,
      data: {
        platform: extractedData.platform || "",
        orderNo: extractedData.orderNo || "",
        invoiceAmount: extractedData.invoiceAmount || extractedData.amount || "",
        invoiceDate: extractedData.invoiceDate || extractedData.date || "",
        invoiceTitle: extractedData.invoiceTitle || extractedData.title || "",
        remark: extractedData.remark || ""
      }
    });
  } catch (error: any) {
    console.error("[Invoice] Smart input error:", error);
    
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
