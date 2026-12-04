import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { findShippingOrderGroups } from '@/lib/after-sales-shipping-db';

export async function GET(request: NextRequest) {
  const keyword = request.nextUrl.searchParams.get('keyword')?.trim() || '';
  const field = request.nextUrl.searchParams.get('field') === 'tracking_no' ? 'tracking_no' : 'order_no';
  const headers = { 'Cache-Control': 'private, no-store' };
  if (!keyword || keyword.length > 200) {
    return NextResponse.json({ success: false, error: '请输入完整的单号（最多200字符）' }, { status: 400, headers });
  }
  try {
    if (field === 'order_no') {
      return NextResponse.json({ success: true, data: await findShippingOrderGroups(keyword) }, { headers });
    }
    const db = getSupabaseClient();
    if (!db) throw new Error('数据库未配置');
    const { data, error } = await db.from('wangdiantong_orders').select('order_no,shop').eq('tracking_no', keyword).limit(501);
    if (error) throw new Error('查询旺店通订单失败，请稍后重试');
    const pairs = new Map<string, { order_no: string; shop: string }>();
    for (const item of data || []) {
      if (item.order_no && item.shop) pairs.set(JSON.stringify([item.shop, item.order_no]), item);
    }
    if ((data?.length || 0) > 500 || pairs.size > 20) throw new Error('该物流单号关联订单过多，请使用原始单号查询');
    const results = await Promise.all([...pairs.values()].map(item => findShippingOrderGroups(item.order_no, item.shop)));
    return NextResponse.json({ success: true, data: results.flat() }, { headers });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : '查询旺店通订单失败，请稍后重试' }, { status: 500, headers });
  }
}
