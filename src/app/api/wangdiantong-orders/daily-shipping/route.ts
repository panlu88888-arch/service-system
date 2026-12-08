import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { readShippingReport } from '@/lib/shipping-report';
import { shippingDateRange } from '@/lib/wangdiantong-shipping';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const range = shippingDateRange(params.get('period') || 'day', params.get('date') || '');
  if (!range) return NextResponse.json({ success: false, error: '请选择有效的发货日期或月份' }, { status: 400 });
  try {
    const db = getSupabaseClient();
    if (!db) throw new Error('数据库未配置');
    const lines = await readShippingReport(db, range);
    for (const line of lines) {
      line.warehouse = line.warehouse.split('、').filter(Boolean).sort((a, b) => a.localeCompare(b, 'zh-CN')).join('、');
    }
    const priority = (type?: string) => type === '主品' ? 0 : type === '副品' ? 1 : 2;
    lines.sort((a, b) => b.date.localeCompare(a.date) || a.shop.localeCompare(b.shop, 'zh-CN') || priority(a.product_type) - priority(b.product_type) || a.sku.localeCompare(b.sku));
    return NextResponse.json({ success: true, data: lines }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Daily shipping report failed', error);
    return NextResponse.json({ success: false, error: '发货报表加载失败，请重试' }, { status: 500 });
  }
}