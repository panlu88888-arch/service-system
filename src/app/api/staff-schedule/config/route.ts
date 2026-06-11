import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 更新客服配置（休息天数、年假天数）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { staff_name, rest_days_per_month, annual_days_per_year } = body;

    if (!staff_name) {
      return NextResponse.json({ error: '缺少客服姓名' }, { status: 400 });
    }

    const updateData: Record<string, number> = {};
    if (rest_days_per_month !== undefined) {
      updateData.rest_days_per_month = parseInt(rest_days_per_month);
    }
    if (annual_days_per_year !== undefined) {
      updateData.annual_days_per_year = parseInt(annual_days_per_year);
    }

    const { error } = await supabase
      .from('staff_config')
      .upsert({
        staff_name,
        ...updateData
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