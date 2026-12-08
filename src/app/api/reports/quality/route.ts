import { NextRequest, NextResponse } from 'next/server';
import type { BoundModel } from '@/lib/after-sales-shipping';
import { buildQualityErpMatcher } from '@/lib/quality-report-erp';
import { parseReturnRateScope, qualityReportScopeKey } from '@/lib/return-rate-scope';
import { readShippingReport } from '@/lib/shipping-report';
import { shippingDateRange } from '@/lib/wangdiantong-shipping';
import { getSupabaseClient } from '@/storage/database/supabase-client';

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

const PAGE_SIZE = 500;

type QueryPage<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

async function readAll<T>(queryPage: (from: number, to: number) => QueryPage<T>) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await queryPage(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

const yieldRate = (sales: number, defective: number) =>
  `${sales > 0 ? ((sales - defective) / sales * 100).toFixed(2) : '0.00'}%`;

type ReasonType = '退货' | '换货';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const startDay = startDate ? shippingDateRange('day', startDate) : null;
    const endDay = endDate ? shippingDateRange('day', endDate) : null;
    if ((startDate && !startDay) || (endDate && !endDay) || (startDate && endDate && startDate > endDate)) {
      return NextResponse.json({ error: '请选择有效的统计日期范围' }, { status: 400 });
    }

    // 发货报表使用不含结束日的区间，把所选结束日期推到次日。
    const shippingRange = { start: startDay?.start ?? '', end: endDay?.end ?? '9999-12-31' };
    const db = getSupabaseClient();

    const loadScope = async () => {
      const { data, error } = await db.from('system_config').select('config_key,config_value')
        .in('config_key', [qualityReportScopeKey, 'models']);
      if (error) throw error;
      const saved = data.find(row => row.config_key === qualityReportScopeKey);
      const scope = saved ? parseReturnRateScope(saved.config_value) : { erpCodes: null };
      if (!scope) throw new Error('Invalid quality report scope');
      if (!scope.erpCodes) return { scope, matcher: null, labels: new Map<string, string>() };

      const erpRows = await readAll((from, to) => db.from('erp_codes').select('erp_code,name,short_name')
        .order('erp_code').range(from, to));
      const configuredModels = data.find(row => row.config_key === 'models')?.config_value;
      const models: BoundModel[] = Array.isArray(configuredModels) ? configuredModels : [];
      return {
        scope,
        matcher: buildQualityErpMatcher(erpRows, models),
        labels: new Map(erpRows.map(row => [row.erp_code, row.short_name?.trim()])),
      };
    };

    const [{ scope, matcher, labels }, shipments, returns, replacements] = await Promise.all([
      loadScope(),
      readShippingReport(db, shippingRange),
      readAll((from, to) => {
        let query = db.from('return_orders').select('model,return_reason');
        if (startDate) query = query.gte('arrival_date', startDate);
        if (endDate) query = query.lte('arrival_date', endDate);
        return query.order('id').range(from, to);
      }),
      readAll((from, to) => {
        let query = db.from('replace_orders').select('model,original_model,replace_reason').eq('after_sales_type', '换货');
        if (startDate) query = query.gte('delivery_date', startDate);
        if (endDate) query = query.lte('delivery_date', endDate);
        return query.order('id').range(from, to);
      }),
    ]);

    const modelStats = new Map((scope.erpCodes ?? MODEL_ORDER).map(key => [key, {
      model: scope.erpCodes ? labels.get(key) || '未设置简称' : key,
      salesQuantity: 0,
      returnDefective: 0,
      replaceDefective: 0,
    }]));
    const reasons = new Map<string, { reason: string; count: number; type: ReasonType }>();

    for (const line of shipments) {
      const keys = scope.erpCodes ? [line.sku] : expandModel(line.product_name || '');
      for (const key of keys) {
        const stats = modelStats.get(key);
        if (stats) stats.salesQuantity += Number(line.quantity) || 0;
      }
    }

    const countDefect = (model: string | null, reason: string | null, type: ReasonType) => {
      if (!reason) return;
      const key = matcher ? matcher.defectiveCode(model, reason) : mapReturnReasonToBaseModel(reason);
      const stats = key ? modelStats.get(key) : undefined;
      if (!stats) return;
      if (type === '退货') stats.returnDefective++;
      else stats.replaceDefective++;
      const reasonKey = `${type}-${reason}`;
      const entry = reasons.get(reasonKey);
      if (entry) entry.count++;
      else reasons.set(reasonKey, { reason, count: 1, type });
    };
    for (const item of returns) countDefect(item.model, item.return_reason, '退货');
    for (const item of replacements) countDefect(item.original_model?.trim() || item.model, item.replace_reason, '换货');

    const results = [...modelStats.values()].map(item => ({
      ...item,
      yieldRate: yieldRate(item.salesQuantity, item.returnDefective + item.replaceDefective),
    }));
    const totalSales = results.reduce((sum, item) => sum + item.salesQuantity, 0);
    const totalReturnDefective = results.reduce((sum, item) => sum + item.returnDefective, 0);
    const totalReplaceDefective = results.reduce((sum, item) => sum + item.replaceDefective, 0);
    return NextResponse.json({
      data: results,
      scope,
      summary: {
        totalSales,
        totalReturnDefective,
        totalReplaceDefective,
        totalYieldRate: yieldRate(totalSales, totalReturnDefective + totalReplaceDefective),
      },
      reasonStats: [...reasons.values()].sort((a, b) => a.type === b.type ? b.count - a.count : a.type === '退货' ? -1 : 1),
    });
  } catch (error) {
    console.error('Quality report error:', error);
    return NextResponse.json({ error: '质量报告查询失败' }, { status: 500 });
  }
}
