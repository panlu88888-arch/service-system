import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { shippingDateRange, summarizeShipping, type ShippingDetail } from '@/lib/wangdiantong-shipping';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const range = shippingDateRange(params.get('period') || 'day', params.get('date') || '');
  if (!range) return NextResponse.json({ success: false, error: '请选择有效的发货日期或月份' }, { status: 400 });
  try {
    const db = getSupabaseClient();
    if (!db) throw new Error('数据库未配置');
    const details: ShippingDetail[] = [];
    let cursor = '';
    const size = 500;
    while (true) {
      const { data, error } = await db.from('wangdiantong_orders')
        .select('source_key,shipped_at,shop,sku,product_name,warehouse,unit_price,total_price,quantity')
        .eq('order_type', '网店销售')
        .gte('shipped_at', range.start).lt('shipped_at', range.end)
        .gt('source_key', cursor).order('source_key').limit(size);
      if (error) throw error;
      if (!data?.length) break;
      details.push(...data);
      cursor = data[data.length - 1].source_key;
      if (data.length < size) break;
    }
    const codes = [...new Set(details.map(detail => detail.sku))];
    const shortNames = new Map<string, string>();
    for (let offset = 0; offset < codes.length; offset += 100) {
      const { data, error } = await db.from('erp_codes')
        .select('erp_code,short_name').in('erp_code', codes.slice(offset, offset + 100));
      if (error) throw error;
      for (const item of data ?? []) {
        if (typeof item.short_name === 'string') shortNames.set(item.erp_code, item.short_name);
      }
    }
    return NextResponse.json({ success: true, data: summarizeShipping(details, shortNames) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Daily shipping report failed', error);
    return NextResponse.json({ success: false, error: '发货报表加载失败，请重试' }, { status: 500 });
  }
}


