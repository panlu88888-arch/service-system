import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { queryTable } from '@/storage/database/memory-store';
import { isCashbackMonth, summarizeCashbackMonth, type CashbackSummaryOrder } from '@/lib/cashback-summary';

export async function GET(request: NextRequest) {
  const month = request.nextUrl.searchParams.get('month') || '';
  if (!isCashbackMonth(month)) {
    return NextResponse.json({ error: '请选择有效的返现月份' }, { status: 400 });
  }
  try {
    const db = getSupabaseClient();
    let orders: CashbackSummaryOrder[] = [];
    if (db) {
      // Fetch only reporting columns, including historical non-ISO dates.
      const pageSize = 1000;
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await db.from('cashback_orders')
          .select('platform,cashback_date,cashback_amount')
          .not('cashback_date', 'is', null)
          .neq('cashback_date', '')
          .order('id')
          .range(from, from + pageSize - 1);
        if (error) throw error;
        orders.push(...(data || []));
        if (!data || data.length < pageSize) break;
      }
    } else {
      const { data, error } = await queryTable<CashbackSummaryOrder>('cashback_orders');
      if (error) throw error;
      orders = data || [];
    }
    return NextResponse.json(summarizeCashbackMonth(month, orders), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Cashback monthly summary failed', error);
    return NextResponse.json({ error: '返现汇总加载失败，请重试' }, { status: 500 });
  }
}
