import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 更新客服休息天数配置
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { staff_name, rest_days_per_month } = body;

    if (!staff_name || !rest_days_per_month) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    const { error } = await supabase
      .from('staff_config')
      .upsert({
        staff_name,
        rest_days_per_month: parseInt(rest_days_per_month)
      });

    if (error) {
      console.error('更新客服配置失败:', error);
      return NextResponse.json({ error: '更新客服配置失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '配置更新成功' });
  } catch (error) {
    console.error('更新客服配置失败:', error);
    return NextResponse.json({ error: '更新客服配置失败' }, { status: 500 });
  }
}