import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_ANON_KEY;

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const model = searchParams.get('model') || '';

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: '数据库未配置' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // 并行查询三个数据源
    const [salesResult, returnResult, replaceResult] = await Promise.all([
      // 1. 销售数据 - 按日期筛选
      fetchSalesData(supabase, startDate, endDate, model),
      // 2. 退货不良数据 - 按到仓日期筛选
      fetchReturnDefective(supabase, startDate, endDate, model),
      // 3. 换货不良数据 - 按出库日期筛选
      fetchReplaceDefective(supabase, startDate, endDate, model)
    ]);

    if (salesResult.error) {
      return NextResponse.json({ error: '查询销售数据失败' }, { status: 500 });
    }
    if (returnResult.error) {
      return NextResponse.json({ error: '查询退货数据失败' }, { status: 500 });
    }
    if (replaceResult.error) {
      return NextResponse.json({ error: '查询换货数据失败' }, { status: 500 });
    }

    // 合并数据 - 按型号统计
    const modelStats = new Map<string, {
      model: string;
      salesQuantity: number;
      returnDefective: number;
      replaceDefective: number;
    }>();

    // 处理销售数据
    for (const item of salesResult.data || []) {
      const modelName = item.model || '未知型号';
      if (model && model !== 'all' && modelName !== model) continue;
      
      const existing = modelStats.get(modelName) || {
        model: modelName,
        salesQuantity: 0,
        returnDefective: 0,
        replaceDefective: 0
      };
      existing.salesQuantity += Number(item.quantity) || 0;
      modelStats.set(modelName, existing);
    }

    // 处理退货不良数据
    for (const item of returnResult.data || []) {
      const modelName = item.model || '未知型号';
      if (model && model !== 'all' && modelName !== model) continue;
      
      const existing = modelStats.get(modelName) || {
        model: modelName,
        salesQuantity: 0,
        returnDefective: 0,
        replaceDefective: 0
      };
      existing.returnDefective += 1;
      modelStats.set(modelName, existing);
    }

    // 处理换货不良数据
    for (const item of replaceResult.data || []) {
      const modelName = item.original_model || '未知型号';
      if (model && model !== 'all' && modelName !== model) continue;
      
      const existing = modelStats.get(modelName) || {
        model: modelName,
        salesQuantity: 0,
        returnDefective: 0,
        replaceDefective: 0
      };
      existing.replaceDefective += 1;
      modelStats.set(modelName, existing);
    }

    // 计算良品率并生成结果
    const results = Array.from(modelStats.values()).map(item => {
      const totalDefective = item.returnDefective + item.replaceDefective;
      const yieldRate = item.salesQuantity > 0
        ? ((item.salesQuantity - totalDefective) / item.salesQuantity * 100).toFixed(2)
        : '0.00';
      
      return {
        model: item.model,
        salesQuantity: item.salesQuantity,
        returnDefective: item.returnDefective,
        replaceDefective: item.replaceDefective,
        yieldRate: `${yieldRate}%`
      };
    });

    // 按默认顺序排序
    const modelOrder = [
      '黑色双键盘',
      '白色双键盘',
      '黑色双键盘+黑色音箱',
      '白色双键盘+白色音箱',
      '黑色鼓棒',
      '白色鼓棒',
      'M1白色',
      'M1黑色加振'
    ];
    
    results.sort((a, b) => {
      const indexA = modelOrder.indexOf(a.model);
      const indexB = modelOrder.indexOf(b.model);
      
      // 如果都在排序列表中，按列表顺序
      if (indexA !== -1 && indexB !== -1) {
        return indexA - indexB;
      }
      // 如果只有一个在列表中，在列表的排前面
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      // 都不在列表中，按销售数量降序
      return b.salesQuantity - a.salesQuantity;
    });

    // 计算汇总
    const summary = {
      totalSales: results.reduce((sum, item) => sum + item.salesQuantity, 0),
      totalReturnDefective: results.reduce((sum, item) => sum + item.returnDefective, 0),
      totalReplaceDefective: results.reduce((sum, item) => sum + item.replaceDefective, 0),
      totalYieldRate: '0.00%'
    };

    const totalDefective = summary.totalReturnDefective + summary.totalReplaceDefective;
    if (summary.totalSales > 0) {
      summary.totalYieldRate = ((summary.totalSales - totalDefective) / summary.totalSales * 100).toFixed(2) + '%';
    }

    return NextResponse.json({
      data: results,
      summary
    });

  } catch (error) {
    console.error('Quality report error:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// 获取销售数据
async function fetchSalesData(supabase: any, startDate: string, endDate: string, model: string) {
  let query = supabase
    .from('sales_stats')
    .select('model, quantity');

  if (startDate) {
    query = query.gte('date', startDate);
  }
  if (endDate) {
    query = query.lte('date', endDate);
  }
  if (model && model !== 'all') {
    query = query.eq('model', model);
  }

  return await query;
}

// 获取退货不良数据 - 按到仓日期筛选
async function fetchReturnDefective(supabase: any, startDate: string, endDate: string, model: string) {
  let query = supabase
    .from('return_orders')
    .select('model');

  // 按到仓日期筛选
  if (startDate) {
    query = query.gte('arrival_date', startDate);
  }
  if (endDate) {
    query = query.lte('arrival_date', endDate);
  }
  if (model && model !== 'all') {
    query = query.eq('model', model);
  }

  return await query;
}

// 获取换货不良数据 - 按出库日期筛选
async function fetchReplaceDefective(supabase: any, startDate: string, endDate: string, model: string) {
  let query = supabase
    .from('replace_orders')
    .select('original_model');

  // 按出库日期筛选
  if (startDate) {
    query = query.gte('delivery_date', startDate);
  }
  if (endDate) {
    query = query.lte('delivery_date', endDate);
  }
  if (model && model !== 'all') {
    query = query.eq('original_model', model);
  }

  return await query;
}
