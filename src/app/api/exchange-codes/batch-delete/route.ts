import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 批量删除
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: '请选择要删除的兑换码' }, { status: 400 });
    }

    const { error } = await supabase
      .from('exchange_codes')
      .delete()
      .in('id', ids);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, count: ids.length });
  } catch (error) {
    console.error('批量删除兑换码失败:', error);
    return NextResponse.json({ error: '批量删除兑换码失败' }, { status: 500 });
  }
}