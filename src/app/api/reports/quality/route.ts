import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// 统计这6个基础型号
const BASE_MODELS = [
  '双键盘',
  '二代音箱',
  '鼓棒',
  'M1白色',
  '麦克风',
  '合成器'
];

// 默认排序顺序（合成器显示在二代音箱下面）
const MODEL_ORDER = [
  '双键盘',
  '二代音箱',
  '合成器',
  '鼓棒',
  'M1白色',
  '麦克风'
];

// 具体型号到基础型号的映射
const MODEL_TO_BASE: Record<string, string> = {
  '黑色双键盘': '双键盘',
  '白色双键盘': '双键盘',
  '双键盘': '双键盘',
  '二代音箱黑色': '二代音箱',
  '二代音箱白色': '二代音箱',
  '黑色音箱': '二代音箱',
  '白色音箱': '二代音箱',
  '二代音箱': '二代音箱',
  '黑色鼓棒': '鼓棒',
  '白色鼓棒': '鼓棒',
  '鼓棒': '鼓棒',
  'M1白色': 'M1白色',
  '麦克风': '麦克风',
};

// 组合型号映射：将组合型号拆分为具体型号，再归类到基础型号
const COMBO_MODEL_MAPPING: Record<string, string[]> = {
  '黑色双键盘+黑色音箱': ['黑色双键盘', '黑色音箱'],
  '白色双键盘+白色音箱': ['白色双键盘', '白色音箱'],
  '双键盘+音箱': ['黑色双键盘', '黑色音箱'], // 兼容旧数据
  '黑色单键盘+黑色音箱': ['黑色音箱'], // 单键盘不在统计范围，只统计音箱
  '白色单键盘+白色音箱': ['白色音箱'], // 单键盘不在统计范围，只统计音箱
};

// 退货原因到基础型号的映射（用于退货不良统计）
// 只有以"键盘-"、"音箱-"、"鼓棒-"、"麦克风-"、"M1-"、"合成器-"开头的退货原因才计入不良数量
const RETURN_REASON_TO_BASE: Record<string, string> = {
  '键盘': '双键盘',
  '音箱': '二代音箱',
  '鼓棒': '鼓棒',
  '麦克风': '麦克风',
  'M1': 'M1白色',
  '合成器': '合成器',
};

// 根据退货原因判断应该计入哪个基础型号
// 只有退货原因以"键盘-"、"音箱-"、"鼓棒-"、"麦克风-"、"M1-"开头的才计入不良数量
function mapReturnReasonToBaseModel(returnReason: string): string | null {
  if (!returnReason) return null;
  
  // 检查退货原因是否以关键词+连字符开头（如"键盘-"、"音箱-"等）
  for (const [keyword, baseModel] of Object.entries(RETURN_REASON_TO_BASE)) {
    if (returnReason.startsWith(keyword + '-')) {
      return baseModel;
    }
  }
  
  // 其他退货原因不计入不良数量
  return null;
}

// 将具体型号归类到基础型号
function mapToBaseModel(modelName: string): string | null {
  // 精确匹配
  if (MODEL_TO_BASE[modelName]) {
    return MODEL_TO_BASE[modelName];
  }
  
  // 模糊匹配：检查是否包含基础型号关键词
  // 注意：M1白色需要精确匹配，不进行模糊匹配
  // 重要：小音箱必须在音箱之前检查，否则会被音箱匹配到二代音箱
  if (modelName.includes('双键盘')) return '双键盘';
  if (modelName.includes('小音箱')) return '合成器';  // 小音箱计入合成器
  if (modelName.includes('音箱')) return '二代音箱';
  if (modelName.includes('鼓棒')) return '鼓棒';
  if (modelName.includes('麦克风')) return '麦克风';
  if (modelName.includes('合成器')) return '合成器';
  // M1白色不进行模糊匹配，避免把"M1白色电池仓"等计入
  
  return null;
}

// 将型号拆分为基础型号（用于销售数据统计）
function expandModel(modelName: string): string[] {
  // 0. 礼盒款特殊处理：算双键盘1次 + 合成器1次
  if (modelName.includes('礼盒款')) {
    return ['双键盘', '合成器'];
  }
  
  // 1. 如果是组合型号（在映射表中），拆分为具体型号后归类
  if (COMBO_MODEL_MAPPING[modelName]) {
    const result: string[] = [];
    for (const part of COMBO_MODEL_MAPPING[modelName]) {
      const baseModel = mapToBaseModel(part);
      if (baseModel) {
        result.push(baseModel);
      }
    }
    return result;
  }
  
  // 2. 对于组合型号（包含+号但不在映射表中），拆分后归类
  if (modelName.includes('+')) {
    const result: string[] = [];
    const parts = modelName.split('+').map(p => p.trim());
    for (const part of parts) {
      const baseModel = mapToBaseModel(part);
      if (baseModel) {
        result.push(baseModel);
      }
    }
    return result;
  }
  
  // 3. 单一型号，直接归类
  const baseModel = mapToBaseModel(modelName);
  if (baseModel) {
    return [baseModel];
  }
  
  // 4. 不在统计范围内，返回空数组
  return [];
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';

    const supabase = getSupabaseClient();

    // 并行查询三个数据源
    const [salesResult, returnResult, replaceResult] = await Promise.all([
      // 1. 销售数据 - 按日期筛选
      fetchSalesData(supabase, startDate, endDate),
      // 2. 退货不良数据 - 按到仓日期筛选
      fetchReturnDefective(supabase, startDate, endDate),
      // 3. 换货不良数据 - 按出库日期筛选
      fetchReplaceDefective(supabase, startDate, endDate)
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

    // 初始化所有基础型号的统计数据
    const modelStats = new Map<string, {
      model: string;
      salesQuantity: number;
      returnDefective: number;
      replaceDefective: number;
    }>();

    for (const model of BASE_MODELS) {
      modelStats.set(model, {
        model,
        salesQuantity: 0,
        returnDefective: 0,
        replaceDefective: 0
      });
    }

    // 处理销售数据 - 支持组合型号拆分统计
    for (const item of salesResult.data || []) {
      const modelName = item.model || '';
      const quantity = Number(item.quantity) || 0;
      
      // 将型号拆分为基础型号
      const expandedModels = expandModel(modelName);
      
      for (const expandedModel of expandedModels) {
        // 只统计基础型号
        if (!BASE_MODELS.includes(expandedModel)) continue;
        
        const existing = modelStats.get(expandedModel);
        if (existing) {
          existing.salesQuantity += quantity;
        }
      }
    }

    // 处理退货不良数据 - 根据退货原因统计
    // 只有退货原因是"键盘-xxx"、"音箱-xxx"、"鼓棒-xxx"的才计入不良数量
    for (const item of returnResult.data || []) {
      const returnReason = item.return_reason || '';
      
      // 根据退货原因判断应该计入哪个基础型号
      const baseModel = mapReturnReasonToBaseModel(returnReason);
      
      if (baseModel && BASE_MODELS.includes(baseModel)) {
        const existing = modelStats.get(baseModel);
        if (existing) {
          existing.returnDefective += 1;
        }
      }
    }

    // 处理换货不良数据 - 根据售后原因统计（和退货不良一样的规则）
    // 只有售后原因是"键盘-xxx"、"音箱-xxx"、"鼓棒-xxx"、"麦克风-xxx"、"M1-xxx"的才计入不良数量
    for (const item of replaceResult.data || []) {
      const replaceReason = item.replace_reason || '';
      
      // 根据售后原因判断应该计入哪个基础型号
      const baseModel = mapReturnReasonToBaseModel(replaceReason);
      
      if (baseModel && BASE_MODELS.includes(baseModel)) {
        const existing = modelStats.get(baseModel);
        if (existing) {
          existing.replaceDefective += 1;
        }
      }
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
    results.sort((a, b) => {
      const indexA = MODEL_ORDER.indexOf(a.model);
      const indexB = MODEL_ORDER.indexOf(b.model);
      return indexA - indexB;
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

    // 计算不良原因统计
    const reasonStats = calculateReasonStats(returnResult.data, replaceResult.data);

    return NextResponse.json({
      data: results,
      summary,
      reasonStats
    });

  } catch (error) {
    console.error('Quality report error:', error);
    return NextResponse.json({ error: '服务器错误' }, { status: 500 });
  }
}

// 获取销售数据
async function fetchSalesData(supabase: any, startDate: string, endDate: string) {
  console.log(`[质量报告] fetchSalesData 时间范围: ${startDate} - ${endDate}`);
  
  let query = supabase
    .from('sales_stats')
    .select('model, quantity');

  if (startDate) {
    query = query.gte('date', startDate);
  }
  if (endDate) {
    query = query.lte('date', endDate);
  }

  const result = await query;
  console.log(`[质量报告] fetchSalesData 返回: ${result.data?.length || 0} 条记录`);
  return result;
}

// 获取退货不良数据 - 按到仓日期筛选，获取退货原因字段
async function fetchReturnDefective(supabase: any, startDate: string, endDate: string) {
  let query = supabase
    .from('return_orders')
    .select('return_reason');

  // 按到仓日期筛选
  if (startDate) {
    query = query.gte('arrival_date', startDate);
  }
  if (endDate) {
    query = query.lte('arrival_date', endDate);
  }

  return await query;
}

// 获取换货不良数据 - 按出库日期筛选，只统计售后类型为"换货"的订单，获取售后原因字段
async function fetchReplaceDefective(supabase: any, startDate: string, endDate: string) {
  let query = supabase
    .from('replace_orders')
    .select('replace_reason')
    .eq('after_sales_type', '换货');

  // 按出库日期筛选
  if (startDate) {
    query = query.gte('delivery_date', startDate);
  }
  if (endDate) {
    query = query.lte('delivery_date', endDate);
  }

  return await query;
}

// 统计不良原因
interface ReasonStat {
  reason: string;
  count: number;
  type: '退货' | '换货';
}

function calculateReasonStats(
  returnData: any[],
  replaceData: any[]
): ReasonStat[] {
  const reasonMap = new Map<string, { reason: string; count: number; type: string }>();

  // 统计退货不良原因
  for (const item of returnData || []) {
    const reason = item.return_reason || '';
    if (!reason) continue;
    
    // 只有符合格式的原因才统计
    const baseModel = mapReturnReasonToBaseModel(reason);
    if (baseModel) {
      const key = `退货-${reason}`;
      const existing = reasonMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        reasonMap.set(key, { reason, count: 1, type: '退货' });
      }
    }
  }

  // 统计换货不良原因
  for (const item of replaceData || []) {
    const reason = item.replace_reason || '';
    if (!reason) continue;
    
    // 只有符合格式的原因才统计
    const baseModel = mapReturnReasonToBaseModel(reason);
    if (baseModel) {
      const key = `换货-${reason}`;
      const existing = reasonMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        reasonMap.set(key, { reason, count: 1, type: '换货' });
      }
    }
  }

  // 转换为数组并按数量排序
  const results = Array.from(reasonMap.values()).map(item => ({
    reason: item.reason,
    count: item.count,
    type: item.type as '退货' | '换货'
  }));

  // 先按类型排序（退货在前），再按数量降序
  results.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === '退货' ? -1 : 1;
    }
    return b.count - a.count;
  });

  return results;
}
