import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 批量标记已用
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: '请选择要标记的兑换码' }, { status: 400 });
    }

    const { error } = await supabase
      .from('exchange_codes')
      .update({
        is_used: true,
        used_at: new Date().toISOString(),
      })
      .in('id', ids);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, count: ids.length });
  } catch (error) {
    console.error('批量标记已用失败:', error);
    return NextResponse.json({ error: '批量标记已用失败' }, { status: 500 });
  }
}