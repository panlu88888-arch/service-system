import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orderNo = searchParams.get('orderNo');

    if (!orderNo || orderNo.trim() === '') {
      return NextResponse.json({ 
        success: false, 
        message: '请提供订单编号' 
      }, { status: 400 });
    }

    const trimmedOrderNo = orderNo.trim();
    const result: {
      orderNo: string;
      afterSales: any[];
      returnOrders: any[];
      replaceOrders: any[];
      cashbackOrders: any[];
      invoiceOrders: any[];
      summary: string;
    } = {
      orderNo: trimmedOrderNo,
      afterSales: [],
      returnOrders: [],
      replaceOrders: [],
      cashbackOrders: [],
      invoiceOrders: [],
      summary: ''
    };

    // 查询售后订单
    const { data: afterSalesData, error: afterSalesError } = await supabase
      .from('after_sales_orders')
      .select('*')
      .eq('order_no', trimmedOrderNo)
      .order('created_at', { ascending: false });

    if (!afterSalesError && afterSalesData) {
      result.afterSales = afterSalesData.map(order => ({
        id: order.id,
        date: order.date,
        customerName: order.customer_name,
        phone: order.phone,
        afterSalesType: order.after_sales_type,
        afterSalesReason: order.after_sales_reason,
        platform: order.platform,
        status: order.status || '已处理',
        createdAt: order.created_at
      }));
    }

    // 查询退货订单
    const { data: returnData, error: returnError } = await supabase
      .from('return_orders')
      .select('*')
      .eq('order_no', trimmedOrderNo)
      .order('created_at', { ascending: false });

    if (!returnError && returnData) {
      result.returnOrders = returnData.map(order => ({
        id: order.id,
        refundDate: order.refund_date,
        customerName: order.customer_name,
        phone: order.phone,
        refundAmount: order.refund_amount,
        platform: order.platform,
        refundStatus: order.refund_status,
        afterSalesReason: order.after_sales_reason,
        warehouseDate: order.warehouse_date,
        createdAt: order.created_at
      }));
    }

    // 查询补发订单
    const { data: replaceData, error: replaceError } = await supabase
      .from('replace_orders')
      .select('*')
      .eq('order_no', trimmedOrderNo)
      .order('created_at', { ascending: false });

    if (!replaceError && replaceData) {
      result.replaceOrders = replaceData.map(order => ({
        id: order.id,
        date: order.date,
        customerName: order.customer_name,
        phone: order.phone,
        model: order.model,
        afterSalesType: order.after_sales_type,
        afterSalesReason: order.after_sales_reason,
        platform: order.platform,
        deliveryNo: order.delivery_no,
        deliveryDate: order.delivery_date,
        createdAt: order.created_at
      }));
    }

    // 查询返现订单
    const { data: cashbackData, error: cashbackError } = await supabase
      .from('cashback_orders')
      .select('*')
      .eq('order_no', trimmedOrderNo)
      .order('created_at', { ascending: false });

    if (!cashbackError && cashbackData) {
      result.cashbackOrders = cashbackData.map(order => ({
        id: order.id,
        registerDate: order.register_date,
        customerName: order.customer_name,
        orderPrice: order.order_price,
        cashbackReason: order.cashback_reason,
        cashbackAmount: order.cashback_amount,
        cashbackAccount: order.cashback_account,
        cashbackDate: order.cashback_date,
        platform: order.platform,
        createdAt: order.created_at
      }));
    }

    // 查询发票订单
    const { data: invoiceData, error: invoiceError } = await supabase
      .from('invoice_orders')
      .select('*')
      .eq('order_no', trimmedOrderNo)
      .order('created_at', { ascending: false });

    if (!invoiceError && invoiceData) {
      result.invoiceOrders = invoiceData.map(order => ({
        id: order.id,
        date: order.date,
        model: order.model,
        invoiceAmount: order.invoice_amount,
        invoiceInfo: order.invoice_info,
        email: order.email,
        invoiceDate: order.invoice_date,
        platform: order.platform,
        createdAt: order.created_at
      }));
    }

    // 生成摘要信息
    const summaryParts: string[] = [];
    
    if (result.afterSales.length > 0) {
      const types = result.afterSales.map(o => o.afterSalesType).join('、');
      summaryParts.push(`有售后记录(${types})`);
    }
    
    if (result.returnOrders.length > 0) {
      const hasReturned = result.returnOrders.some(o => o.refundStatus === '已完成');
      const hasPending = result.returnOrders.some(o => o.refundStatus === '待处理');
      if (hasReturned && hasPending) {
        summaryParts.push('有退货记录(部分已完成、部分待处理)');
      } else if (hasReturned) {
        summaryParts.push('有退货记录(已完成退货)');
      } else {
        summaryParts.push('有退货记录(待处理)');
      }
    }
    
    if (result.replaceOrders.length > 0) {
      summaryParts.push(`有补发记录(${result.replaceOrders.length}次)`);
    }
    
    if (result.cashbackOrders.length > 0) {
      const hasCashbacked = result.cashbackOrders.some(o => o.cashbackDate);
      if (hasCashbacked) {
        summaryParts.push('有返现记录(已返现)');
      } else {
        summaryParts.push('有返现记录(待返现)');
      }
    }
    
    if (result.invoiceOrders.length > 0) {
      const hasInvoiced = result.invoiceOrders.some(o => o.invoiceDate);
      if (hasInvoiced) {
        summaryParts.push('有开票记录(已开票)');
      } else {
        summaryParts.push('有开票记录(待开票)');
      }
    }
    
    if (summaryParts.length === 0) {
      result.summary = `订单 ${trimmedOrderNo} 在系统中未找到任何相关记录。`;
    } else {
      result.summary = `订单 ${trimmedOrderNo}：${summaryParts.join('，')}。`;
    }

    return NextResponse.json({ 
      success: true, 
      data: result 
    });

  } catch (error) {
    console.error('Order query error:', error);
    return NextResponse.json({ 
      success: false, 
      message: '查询失败，请稍后重试' 
    }, { status: 500 });
  }
}