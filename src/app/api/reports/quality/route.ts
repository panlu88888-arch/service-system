import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY;

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const platform = searchParams.get('platform') || '';
    const model = searchParams.get('model') || '';

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: '数据库未配置' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // 1. 获取销售数据 - 按平台和型号分组
    let salesQuery = supabase
      .from('sales_stats')
      .select('platform, model, quantity');

    if (startDate) {
      salesQuery = salesQuery.gte('date', startDate);
    }
    if (endDate) {
      salesQuery = salesQuery.lte('date', endDate);
    }
    if (platform) {
      salesQuery = salesQuery.eq('platform', platform);
    }
    if (model) {
      salesQuery = salesQuery.eq('model', model);
    }

    const { data: salesData, error: salesError } = await salesQuery;

    if (salesError) {
      console.error('Sales query error:', salesError);
      return NextResponse.json({ error: '查询销售数据失败' }, { status: 500 });
    }

    // 2. 获取退货数据 - 按平台和型号分组
    let returnQuery = supabase
      .from('return_orders')
      .select('platform, model');

    if (startDate) {
      returnQuery = returnQuery.gte('date', startDate);
    }
    if (endDate) {
      returnQuery = returnQuery.lte('date', endDate);
    }
    if (platform) {
      returnQuery = returnQuery.eq('platform', platform);
    }
    if (model) {
      returnQuery = returnQuery.eq('model', model);
    }

    const { data: returnData, error: returnError } = await returnQuery;

    if (returnError) {
      console.error('Return query error:', returnError);
      return NextResponse.json({ error: '查询退货数据失败' }, { status: 500 });
    }

    // 3. 汇总销售数据
    const salesMap = new Map<string, number>();
    salesData?.forEach((item: { platform: string; model: string; quantity: number | string }) => {
      const key = `${item.platform || '未知'}|||${item.model || '未知'}`;
      const current = salesMap.get(key) || 0;
      const qty = typeof item.quantity === 'string' ? parseInt(item.quantity, 10) : (item.quantity || 0);
      salesMap.set(key, current + qty);
    });

    // 4. 汇总退货数据（不良数量）
    const returnMap = new Map<string, number>();
    returnData?.forEach((item: { platform: string; model: string }) => {
      const key = `${item.platform || '未知'}|||${item.model || '未知'}`;
      const current = returnMap.get(key) || 0;
      returnMap.set(key, current + 1);
    });

    // 5. 合并数据计算良品率
    const allKeys = new Set([...salesMap.keys(), ...returnMap.keys()]);
    const reportData: Array<{
      platform: string;
      model: string;
      salesQuantity: number;
      defectiveQuantity: number;
      yieldRate: string;
      yieldRateNum: number;
    }> = [];

    allKeys.forEach((key) => {
      const [platformName, modelName] = key.split('|||');
      const salesQuantity = salesMap.get(key) || 0;
      const defectiveQuantity = returnMap.get(key) || 0;

      // 计算良品率
      let yieldRateNum = 0;
      if (salesQuantity > 0) {
        yieldRateNum = (salesQuantity - defectiveQuantity) / salesQuantity;
      }

      const yieldRate = (yieldRateNum * 100).toFixed(2) + '%';

      reportData.push({
        platform: platformName,
        model: modelName,
        salesQuantity,
        defectiveQuantity,
        yieldRate,
        yieldRateNum
      });
    });

    // 按销售数量降序排序
    reportData.sort((a, b) => b.salesQuantity - a.salesQuantity);

    // 6. 计算汇总数据
    const totalSales = reportData.reduce((sum, item) => sum + item.salesQuantity, 0);
    const totalDefective = reportData.reduce((sum, item) => sum + item.defectiveQuantity, 0);
    const totalYieldRate = totalSales > 0 
      ? ((totalSales - totalDefective) / totalSales * 100).toFixed(2) + '%'
      : '0.00%';

    return NextResponse.json({
      success: true,
      data: {
        list: reportData,
        summary: {
          totalSales,
          totalDefective,
          totalYieldRate
        }
      }
    });

  } catch (error) {
    console.error('Quality report error:', error);
    return NextResponse.json({ error: '生成质量报告失败' }, { status: 500 });
  }
}
