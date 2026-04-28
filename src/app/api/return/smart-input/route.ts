import { NextRequest, NextResponse } from "next/server";
import { loadSkill } from "coze-js-sdk";

const SYSTEM_PROMPT = `你是一个专业的退货订单信息提取助手。请从提供的文本或图片中提取退货订单的相关信息。

需要提取的字段（14个）：
1. 日期 (date) - 退货日期，格式 YYYY-MM-DD
2. 购货平台 (platform) - 客户购买商品的平台，如天猫、京东、抖音等
3. 订单编号 (orderNo) - 原购物订单的编号
4. 客户姓名 (customerName) - 客户名称
5. 电话 (phone) - 客户联系电话，支持手机号、座机、虚拟号等各种格式，不要限制位数
6. 地址 (address) - 客户收货地址
7. 价格 (price) - 订单金额
8. 退货原因 (returnReason) - 退货的具体原因
9. 退回物流单号 (returnLogisticsNo) - 退回商品的物流单号
10. 退款金额 (refundAmount) - 需要退款的金额
11. 退款状态 (refundStatus) - 退款状态：待处理/退款中/已退款/已拒绝
12. 特殊备注 (specialNote) - 订单的特殊说明信息
13. 型号 (model) - 商品型号
14. 副品 (defective) - 是否副品：是/否

请以JSON格式返回提取的信息，只返回JSON，不要有其他文字。
如果某个字段无法确定，请使用空字符串""。
如果包含图片，请仔细分析图片内容，识别其中的文字和数字。`;

// GET /api/return/smart-input - 健康检查
export async function GET() {
  return NextResponse.json({ success: true, message: "Return Smart Input API" });
}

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

    // 构建用户消息
    let userMessage = "请提取以下退货订单的信息：\n\n";
    
    if (text) {
      userMessage += `文本内容：\n${text}`;
    }
    
    if (imageUrl) {
      userMessage += `\n\n图片URL：${imageUrl}`;
    }

    console.log("[Return Smart Input] Request:", { text: text?.substring(0, 100), imageUrl });

    try {
      // 使用 coze-js-sdk 调用大模型
      const coze = loadSkill("llm");
      const response = await coze.chat({
        model: "doubao-seed",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        stream: false,
      });

      let content = "";
      
      if (response && typeof response === 'object') {
        // 处理流式响应的结果
        const responseObj = response as { choices?: Array<{ message?: { content?: string } }> };
        if (responseObj.choices && responseObj.choices.length > 0) {
          content = responseObj.choices[0].message?.content || "";
        }
      }

      console.log("[Return Smart Input] LLM Response:", content?.substring(0, 200));

      // 尝试解析 JSON
      try {
        // 清理响应内容，提取 JSON
        let jsonStr = content;
        
        // 移除 markdown 代码块
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          jsonStr = jsonMatch[1];
        }
        
        // 尝试找到 JSON 对象
        const objMatch = jsonStr.match(/\{[\s\S]*\}/);
        if (objMatch) {
          jsonStr = objMatch[0];
        }

        const data = JSON.parse(jsonStr);
        
        // 映射字段名（下划线转驼峰）
        const mappedData: Record<string, string> = {};
        for (const [key, value] of Object.entries(data)) {
          // 转换下划线命名到驼峰
          const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
          mappedData[camelKey] = String(value || "");
        }

        console.log("[Return Smart Input] Parsed data:", mappedData);
        
        return NextResponse.json({ success: true, data: mappedData });
      } catch (parseError) {
        console.error("[Return Smart Input] Parse error:", parseError);
        console.log("[Return Smart Input] Raw content:", content);
        
        // 如果无法解析为 JSON，返回原始文本
        return NextResponse.json({
          success: true,
          data: {},
          rawText: content,
        });
      }
    } catch (llmError) {
      console.error("[Return Smart Input] LLM Error:", llmError);
      
      // 如果 LLM 调用失败，尝试从文本中提取基本信息
      if (text) {
        const basicData: Record<string, string> = {};
        
        // 提取日期
        const dateMatch = text.match(/(\d{4}[-/]\d{1,2}[-/]\d{1,2})/);
        if (dateMatch) {
          basicData.date = dateMatch[1].replace(/\//g, "-");
        }
        
        // 提取订单号
        const orderMatch = text.match(/订单[号:#]?\s*([A-Z0-9]{6,})/i);
        if (orderMatch) {
          basicData.orderNo = orderMatch[1];
        }
        
        // 提取电话号码
        const phoneMatch = text.match(/(?:电话|手机|联系方式)[:：]?\s*(\d+)/);
        if (phoneMatch) {
          basicData.phone = phoneMatch[1];
        }
        
        // 提取姓名
        const nameMatch = text.match(/(?:姓名|客户)[:：]?\s*([^\s\n]{2,5})/);
        if (nameMatch) {
          basicData.customerName = nameMatch[1];
        }
        
        if (Object.keys(basicData).length > 0) {
          return NextResponse.json({ success: true, data: basicData });
        }
      }
      
      return NextResponse.json(
        { success: false, error: "智能识别失败，请手动输入" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("[Return Smart Input] Error:", error);
    return NextResponse.json(
      { success: false, error: "处理失败" },
      { status: 500 }
    );
  }
}
