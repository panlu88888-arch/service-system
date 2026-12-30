import { NextRequest, NextResponse } from "next/server";

function recognizeFromText(text: string) {
  const result = {
    platform: "",
    orderNo: "",
    invoiceAmount: "",
    invoiceDate: "",
    invoiceTitle: "",
    email: text.match(/[\w.%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0] || "",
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
      result.invoiceDate = match[0].split(/\D+/).filter(Boolean).map(part => part.padStart(2, "0")).join("-");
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
    /抬头名称(?:[（(][^）)]*[）)])?[：:]\s*([^\n\r,，]{2,50})/,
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
  const body = await request.json().catch(() => null);
  if (body?.image || body?.imageUrl) {
    return NextResponse.json({ success: false, error: "请粘贴发票申请文字" }, { status: 400 });
  }
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 10_000) {
    return NextResponse.json({ success: false, error: "请输入 1 至 10000 字的发票申请文字" }, { status: 400 });
  }
  const data = recognizeFromText(text);
  if (!Object.values(data).some(Boolean)) {
    return NextResponse.json({ success: false, error: "未识别到发票信息，请检查订单号、金额或发票抬头" }, { status: 400 });
  }
  return NextResponse.json({ success: true, data });
}
