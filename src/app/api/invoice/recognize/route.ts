import { NextRequest, NextResponse } from "next/server";

// 获取火山引擎 Access Token
async function getVolcAccessToken(): Promise<string | null> {
  // 优先使用 COZE_WORKLOAD_API_TOKEN (沙箱环境)
  const cozeToken = process.env.COZE_WORKLOAD_API_TOKEN;
  if (cozeToken) {
    return cozeToken;
  }
  return null;
}

// 调用火山引擎 Vision API 进行图像识别
async function recognizeWithVision(imageBase64: string, text: string): Promise<any> {
  const token = await getVolcAccessToken();
  if (!token) {
    throw new Error("未配置 API Token");
  }

  // 使用火山引擎方舟 API
  const response = await fetch("https://ark.cn-beijing.volces.com/api/v3/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify({
      model: "doubao-seed-1.5-thinking-pro",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `你是一个专业的发票信息识别助手。请从以下文本或图片中提取发票申请信息。

请提取以下字段（找不到的值填空字符串 ""）：
- platform: 购货平台（如天猫、京东、抖音等）
- orderNo: 订单编号
- invoiceAmount: 发票金额（数字）
- invoiceDate: 开票日期（YYYY-MM-DD格式）
- invoiceTitle: 发票抬头（公司或个人姓名）
- remark: 备注

只返回 JSON 格式，不要其他内容。`
            },
            ...(imageBase64 ? [{
              type: "image_url" as const,
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`
              }
            }] : []),
            ...(text ? [{
              type: "text" as const,
              text: `\n用户输入的文本：\n${text}`
            }] : [])
          ]
        }
      ],
      max_tokens: 1000,
      stream: false
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API 请求失败: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  console.log("[Invoice Recognize] API response:", JSON.stringify(data).substring(0, 500));

  // 解析返回内容
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("API 返回内容为空");
  }

  // 尝试解析 JSON
  try {
    // 移除可能的 markdown 代码块标记
    let jsonStr = content;
    if (content.includes("```json")) {
      jsonStr = content.replace(/```json\n?/g, "").replace(/```\n?/g, "");
    } else if (content.includes("```")) {
      jsonStr = content.replace(/```\n?/g, "");
    }
    
    // 尝试提取 JSON 对象
    const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return JSON.parse(jsonStr);
  } catch (e) {
    console.error("[Invoice Recognize] JSON parse error:", e);
    throw new Error("无法解析识别结果: " + content.substring(0, 100));
  }
}

// 纯文本识别
function recognizeFromText(text: string): any {
  const result: any = {
    platform: "",
    orderNo: "",
    invoiceAmount: "",
    invoiceDate: "",
    invoiceTitle: "",
    remark: ""
  };

  if (!text) return result;

  // 提取订单号（多种模式）
  const orderPatterns = [
    /订单[号#：:]\s*([A-Za-z0-9]{10,30})/i,
    /订单编号[：:]\s*([A-Za-z0-9]{10,30})/i,
    /Order[_\s]?[Nn]o[.：:]\s*([A-Za-z0-9]{10,30})/i,
    /([0-9]{15,25})/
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
    /发票?金额[：:]\s*[¥￥]?\s*([\d,]+\.?\d*)/,
    /金额[：:]\s*[¥￥]?\s*([\d,]+\.?\d*)/,
    /([\d,]+\.?\d*)\s*[元]/
  ];
  for (const pattern of amountPatterns) {
    const match = text.match(pattern);
    if (match) {
      result.invoiceAmount = match[1].replace(/,/g, "");
      break;
    }
  }

  // 提取日期
  const datePatterns = [
    /(\d{4}[-/年]\d{1,2}[-/月]\d{1,2}[日]?)/,
    /(\d{4})\s*[-/年]\s*(\d{1,2})\s*[-/月]\s*(\d{1,2})/
  ];
  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      result.invoiceDate = match[0].replace(/[年月]/g, "-").replace(/日/g, "").replace(/--/g, "-");
      break;
    }
  }

  // 提取平台
  const platforms = ["天猫", "京东", "抖音", "拼多多", "小红书", "快手", "得物", "淘宝"];
  for (const p of platforms) {
    if (text.includes(p)) {
      result.platform = p;
      break;
    }
  }

  // 提取发票抬头
  const titlePatterns = [
    /发票?抬头[：:]\s*([^\n\r,，,]{2,30})/,
    /公司名称[：:]\s*([^\n\r,，,]{2,30})/,
    /([\u4e00-\u9fa5]{2,10})(?:发票|$)/
  ];
  for (const pattern of titlePatterns) {
    const match = text.match(pattern);
    if (match) {
      result.invoiceTitle = match[1].trim();
      break;
    }
  }

  return result;
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") || "";
    
    let text = "";
    let imageBase64 = "";
    
    // 支持 multipart/form-data (File对象) 和 application/json (base64字符串)
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      text = formData.get("text") as string || "";
      const image = formData.get("image");
      
      if (image) {
        // 检查是否是 File 类型（有 arrayBuffer 方法）
        if (typeof (image as any).arrayBuffer === 'function') {
          const bytes = await (image as File).arrayBuffer();
          imageBase64 = Buffer.from(bytes).toString("base64");
        } else {
          // 已经是 base64 字符串，移除 data:image/...;base64, 前缀
          const base64Str = image as string;
          imageBase64 = base64Str.replace(/^data:image\/\w+;base64,/, "");
        }
      }
    } else {
      // JSON 格式
      const body = await request.json();
      text = body.text || "";
      imageBase64 = body.image || "";
    }

    console.log("[Invoice Recognize] Request received, has text:", !!text, "has image:", !!imageBase64);

    // 如果有图片，进行图像识别
    if (imageBase64) {
      try {
        const result = await recognizeWithVision(imageBase64, text);
        console.log("[Invoice Recognize] Vision result:", JSON.stringify(result));
        
        return NextResponse.json({
          success: true,
          data: {
            platform: result.platform || "",
            orderNo: result.orderNo || result.order_no || "",
            invoiceAmount: result.invoiceAmount || result.invoice_amount || "",
            invoiceDate: result.invoiceDate || result.invoice_date || "",
            invoiceTitle: result.invoiceTitle || result.invoice_title || "",
            remark: result.remark || ""
          }
        });
      } catch (visionError: any) {
        console.error("[Invoice Recognize] Vision error:", visionError);
        // 如果图像识别失败，回退到纯文本识别
        if (text) {
          const textResult = recognizeFromText(text);
          return NextResponse.json({
            success: true,
            data: textResult,
            fallback: true
          });
        }
        return NextResponse.json({
          success: false,
          error: "图像识别失败: " + visionError.message
        }, { status: 500 });
      }
    }

    // 纯文本识别
    if (text) {
      const result = recognizeFromText(text);
      return NextResponse.json({
        success: true,
        data: result
      });
    }

    return NextResponse.json({
      success: false,
      error: "请提供图片或文本内容"
    }, { status: 400 });

  } catch (error: any) {
    console.error("[Invoice Recognize] Error:", error);
    return NextResponse.json({
      success: false,
      error: error.message || "识别失败"
    }, { status: 500 });
  }
}
