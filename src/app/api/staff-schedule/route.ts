import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 获取排班数据
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    if (!year || !month) {
      return NextResponse.json({ error: '缺少年月参数' }, { status: 400 });
    }

    // 获取排班数据
    const { data: scheduleData, error: scheduleError } = await supabase
      .from('staff_schedule')
      .select('*')
      .eq('year', parseInt(year))
      .eq('month', parseInt(month))
      .order('day', { ascending: true });

    if (scheduleError) {
      console.error('查询排班数据失败:', scheduleError);
    }

    // 获取客服月配置
    const { data: monthlyConfig, error: configError } = await supabase
      .from('staff_monthly_config')
      .select('*')
      .eq('year', parseInt(year))
      .eq('month', parseInt(month));

    if (configError) {
      console.error('查询客服月配置失败:', configError);
    }

    // 如果月配置不存在，从staff_config获取默认配置
    let rawConfig = monthlyConfig || [];
    if (rawConfig.length === 0) {
      const { data: defaultConfig } = await supabase
        .from('staff_config')
        .select('*');
      rawConfig = defaultConfig || [];
    }

    // 统一字段名给前端
    const staffConfig = rawConfig.map(c => ({
      staff_name: c.staff_name,
      rest_days_per_month: c.rest_days || c.rest_days_per_month || 4,
      annual_days_per_year: c.annual_days || c.annual_days_per_year || 5
    }));

    return NextResponse.json({
      schedule: scheduleData || [],
      staffConfig: staffConfig || []
    });
  } catch (error) {
    console.error('获取排班数据失败:', error);
    return NextResponse.json({ error: '获取排班数据失败' }, { status: 500 });
  }
}

// 更新排班数据
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { year, month, schedules } = body;

    if (!year || !month || !schedules || !Array.isArray(schedules)) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    // 先删除该月的所有排班数据
    await supabase
      .from('staff_schedule')
      .delete()
      .eq('year', year)
      .eq('month', month);

    // 批量插入新的排班数据
    const insertData = schedules.map(s => ({
      year: year,
      month: month,
      day: s.day,
      staff_name: s.staff_name,
      shift_type: s.shift_type
    }));

    const { error: insertError } = await supabase
      .from('staff_schedule')
      .insert(insertData);

    if (insertError) {
      console.error('插入排班数据失败:', insertError);
      return NextResponse.json({ error: '保存排班数据失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '排班数据保存成功' });
  } catch (error) {
    console.error('保存排班数据失败:', error);
    return NextResponse.json({ error: '保存排班数据失败' }, { status: 500 });
  }
}