import { NextRequest } from "next/server";
import { LLMClient, Config, HeaderUtils } from "coze-coding-dev-sdk";
import { supabase } from "@/storage/database/supabase-client";

// 数据查询函数
async function queryOrderData(orderNo: string) {
  const results: {
    afterSales: any[];
    returns: any[];
    replaces: any[];
    cashback: any[];
    invoice: any[];
  } = {
    afterSales: [],
    returns: [],
    replaces: [],
    cashback: [],
    invoice: [],
  };

  // 查询售后订单
  const afterSalesResult = await supabase
    .from("after_sales_orders")
    .select("*")
    .ilike("order_no", orderNo);
  if (afterSalesResult.data && afterSalesResult.data.length > 0) {
    results.afterSales = afterSalesResult.data;
  }

  // 查询退货订单
  const returnsResult = await supabase
    .from("return_orders")
    .select("*")
    .ilike("order_no", orderNo);
  if (returnsResult.data && returnsResult.data.length > 0) {
    results.returns = returnsResult.data;
  }

  // 查询补发订单
  const replacesResult = await supabase
    .from("replace_orders")
    .select("*")
    .ilike("order_no", orderNo);
  if (replacesResult.data && replacesResult.data.length > 0) {
    results.replaces = replacesResult.data;
  }

  // 查询返现订单
  const cashbackResult = await supabase
    .from("cashback_orders")
    .select("*")
    .ilike("order_no", orderNo);
  if (cashbackResult.data && cashbackResult.data.length > 0) {
    results.cashback = cashbackResult.data;
  }

  // 查询发票订单
  const invoiceResult = await supabase
    .from("invoice_orders")
    .select("*")
    .ilike("order_no", orderNo);
  if (invoiceResult.data && invoiceResult.data.length > 0) {
    results.invoice = invoiceResult.data;
  }

  return results;
}

// 查询客户订单（按客户姓名或电话）
async function queryCustomerData(keyword: string) {
  const results: {
    afterSales: any[];
    returns: any[];
    replaces: any[];
    cashback: any[];
  } = {
    afterSales: [],
    returns: [],
    replaces: [],
    cashback: [],
  };

  // 查询售后订单
  const afterSalesResult = await supabase
    .from("after_sales_orders")
    .select("*")
    .or(`customer_name.ilike.%${keyword}%,phone.ilike.%${keyword}%`);
  if (afterSalesResult.data && afterSalesResult.data.length > 0) {
    results.afterSales = afterSalesResult.data;
  }

  // 查询退货订单
  const returnsResult = await supabase
    .from("return_orders")
    .select("*")
    .or(`customer_name.ilike.%${keyword}%,phone.ilike.%${keyword}%`);
  if (returnsResult.data && returnsResult.data.length > 0) {
    results.returns = returnsResult.data;
  }

  // 查询补发订单
  const replacesResult = await supabase
    .from("replace_orders")
    .select("*")
    .or(`customer_name.ilike.%${keyword}%,phone.ilike.%${keyword}%`);
  if (replacesResult.data && replacesResult.data.length > 0) {
    results.replaces = replacesResult.data;
  }

  // 查询返现订单
  const cashbackResult = await supabase
    .from("cashback_orders")
    .select("*")
    .or(`name.ilike.%${keyword}%,order_no.ilike.%${keyword}%`);
  if (cashbackResult.data && cashbackResult.data.length > 0) {
    results.cashback = cashbackResult.data;
  }

  return results;
}

// 查询今日统计数据
async function queryTodayStats() {
  const today = new Date().toISOString().split("T")[0];

  // 查询今日各类型订单数量
  const [
    afterSalesResult,
    returnsResult,
    replacesResult,
    cashbackResult,
    invoiceResult,
  ] = await Promise.all([
    supabase.from("after_sales_orders").select("id").gte("date", today),
    supabase.from("return_orders").select("id").gte("refund_date", today),
    supabase.from("replace_orders").select("id").gte("date", today),
    supabase.from("cashback_orders").select("id").gte("register_date", today),
    supabase.from("invoice_orders").select("id").gte("date", today),
  ]);

  return {
    afterSalesCount: afterSalesResult.data?.length || 0,
    returnsCount: returnsResult.data?.length || 0,
    replacesCount: replacesResult.data?.length || 0,
    cashbackCount: cashbackResult.data?.length || 0,
    invoiceCount: invoiceResult.data?.length || 0,
  };
}

// 系统提示词
const SYSTEM_PROMPT = `你是视感科技的智能客服助手，可以帮助用户查询订单信息和解答售后相关问题。

你的能力：
1. 查询订单信息：当用户提供订单号时，可以查询该订单在售后、退货、补发、返现、发票等模块的记录
2. 查询客户信息：可以根据客户姓名或电话查询相关订单
3. 查询统计数据：可以查询今日或指定日期的订单统计
4. 解答售后问题：可以解答关于退货流程、售后服务等常见问题

数据库结构说明：
- 售后订单表(after_sales_orders)：包含 order_no(订单号)、customer_name(客户姓名)、phone(电话)、after_sales_type(售后类型：退款/换货/维修/拒收退回)、after_sales_reason(售后原因)、date(日期) 等字段
- 退货订单表(return_orders)：包含 order_no(订单号)、customer_name(客户姓名)、refund_amount(退款金额)、refund_status(退款状态：已完成/待处理)、refund_date(退款日期) 等字段
- 补发订单表(replace_orders)：包含 order_no(订单号)、customer_name(客户姓名)、after_sales_type(售后类型：补发/换货)、delivery_no(寄出快递单号)、delivery_date(出库日期) 等字段
- 返现订单表(cashback_orders)：包含 order_no(订单号)、name(客户姓名)、cashback_amount(返现金额)、cashback_reason(返现原因)、cashback_date(返现日期)、cashback_status(返现状态) 等字段
- 发票订单表(invoice_orders)：包含 order_no(订单号)、model(型号)、invoice_amount(发票金额)、invoice_date(发票日期)、email(邮箱) 等字段

回复规则：
1. 当用户询问订单时，优先识别订单号（通常是数字串），然后调用查询函数获取数据
2. 如果查询到数据，清晰地展示订单状态和相关信息
3. 如果没有查询到数据，告知用户没有找到相关记录，可能订单号不正确或该订单尚未录入系统
4. 回复要简洁友好，使用中文
5. 对于复杂问题，可以分步骤回答

注意：你只能查询系统中已有的数据，无法执行创建、修改、删除等操作。`;

export async function POST(request: NextRequest) {
  try {
    const { messages, action, queryParam } = await request.json();

    // 提取请求头
    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);

    // 初始化 LLM 客户端
    const config = new Config();
    const client = new LLMClient(config, customHeaders);

    // 如果有明确的查询动作，先查询数据
    let contextData = "";
    if (action === "query_order" && queryParam) {
      const orderData = await queryOrderData(queryParam);
      contextData = `订单 ${queryParam} 的查询结果：
- 售后订单：${orderData.afterSales.length > 0 ? JSON.stringify(orderData.afterSales.map(o => ({
        类型: o.after_sales_type,
        原因: o.after_sales_reason,
        日期: o.date,
        客户: o.customer_name,
        状态: "已录入"
      }))) : "无记录"}
- 退货订单：${orderData.returns.length > 0 ? JSON.stringify(orderData.returns.map(o => ({
        退款金额: o.refund_amount,
        退款状态: o.refund_status,
        退款日期: o.refund_date,
        客户: o.customer_name
      }))) : "无记录"}
- 补发订单：${orderData.replaces.length > 0 ? JSON.stringify(orderData.replaces.map(o => ({
        类型: o.after_sales_type,
        寄出快递单号: o.delivery_no || "待填写",
        出库日期: o.delivery_date || "待填写",
        客户: o.customer_name
      }))) : "无记录"}
- 返现订单：${orderData.cashback.length > 0 ? JSON.stringify(orderData.cashback.map(o => ({
        返现金额: o.cashback_amount,
        返现原因: o.cashback_reason,
        返现日期: o.cashback_date || "待返现",
        客户: o.name
      }))) : "无记录"}
- 发票订单：${orderData.invoice.length > 0 ? JSON.stringify(orderData.invoice.map(o => ({
        型号: o.model,
        发票金额: o.invoice_amount,
        发票日期: o.invoice_date || "待开票",
        邮箱: o.email
      }))) : "无记录"}`;
    } else if (action === "query_customer" && queryParam) {
      const customerData = await queryCustomerData(queryParam);
      contextData = `客户 "${queryParam}" 的查询结果：
- 售后订单：${customerData.afterSales.length} 条记录
- 退货订单：${customerData.returns.length} 条记录
- 补发订单：${customerData.replaces.length} 条记录
- 返现订单：${customerData.cashback.length} 条记录`;
    } else if (action === "query_stats") {
      const stats = await queryTodayStats();
      contextData = `今日订单统计：
- 售后订单：${stats.afterSalesCount} 条
- 退货订单：${stats.returnsCount} 条
- 补发订单：${stats.replacesCount} 条
- 返现订单：${stats.cashbackCount} 条
- 发票订单：${stats.invoiceCount} 条
总计：${stats.afterSalesCount + stats.returnsCount + stats.replacesCount + stats.cashbackCount + stats.invoiceCount} 条`;
    }

    // 构建对话消息
    const conversationMessages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...messages,
    ];

    // 如果有查询结果，添加到消息中
    if (contextData) {
      conversationMessages.push({
        role: "system",
        content: `查询数据结果：\n${contextData}\n请根据以上数据回答用户的问题。`,
      });
    }

    // 使用流式响应
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const llmStream = client.stream(conversationMessages, {
            model: "doubao-seed-2-0-lite-260215",
            temperature: 0.7,
          });

          for await (const chunk of llmStream) {
            if (chunk.content) {
              const text = chunk.content.toString();
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content: text })}\n\n`));
            }
          }

          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        } catch (error) {
          console.error("Stream error:", error);
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: "生成回复时出错" })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
      },
    });
  } catch (error) {
    console.error("AI chat error:", error);
    return new Response(
      JSON.stringify({ error: "处理请求时出错，请稍后重试" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}