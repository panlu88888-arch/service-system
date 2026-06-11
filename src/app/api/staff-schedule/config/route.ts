import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 更新客服配置（休息天数、年假天数）
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { staff_name, rest_days_per_month, annual_days_per_year, year, month } = body;

    if (!staff_name) {
      return NextResponse.json({ error: '缺少客服姓名' }, { status: 400 });
    }

    // 如果有年月参数，保存为该月的配置
    if (year && month) {
      const updateData: Record<string, number | string> = {
        staff_name,
        year,
        month,
      };
      
      if (rest_days_per_month !== undefined) {
        updateData.rest_days = parseInt(rest_days_per_month);
      }
      if (annual_days_per_year !== undefined) {
        updateData.annual_days = parseInt(annual_days_per_year);
      }

      // 使用复合唯一约束进行upsert
      const { error } = await supabase
        .from('staff_monthly_config')
        .upsert(updateData, { onConflict: 'staff_name,year,month' });

      if (error) {
        console.error('更新客服月配置失败:', error);
        return NextResponse.json({ error: '更新客服月配置失败: ' + error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, message: '配置更新成功' });
    }

    // 兼容旧逻辑：只更新staff_config表
    const updateData: Record<string, number | string> = { staff_name };
    
    if (rest_days_per_month !== undefined) {
      updateData.rest_days_per_month = parseInt(rest_days_per_month);
    }
    if (annual_days_per_year !== undefined) {
      updateData.annual_days_per_year = parseInt(annual_days_per_year);
    }

    // 使用onConflict指定唯一约束列
    const { error } = await supabase
      .from('staff_config')
      .upsert(updateData, { onConflict: 'staff_name' });

    if (error) {
      console.error('更新客服配置失败:', error);
      return NextResponse.json({ error: '更新客服配置失败: ' + error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '配置更新成功' });
  } catch (error) {
    console.error('更新客服配置失败:', error);
    return NextResponse.json({ error: '更新客服配置失败' }, { status: 500 });
  }
}

// 获取客服配置
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    if (year && month) {
      // 获取指定月份的配置
      const { data, error } = await supabase
        .from('staff_monthly_config')
        .select('*')
        .eq('year', parseInt(year))
        .eq('month', parseInt(month));

      if (error) {
        return NextResponse.json({ error: '获取配置失败' }, { status: 500 });
      }

      return NextResponse.json({ success: true, data });
    }

    // 兼容旧逻辑：获取staff_config表
    const { data, error } = await supabase
      .from('staff_config')
      .select('*');

    if (error) {
      return NextResponse.json({ error: '获取配置失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('获取客服配置失败:', error);
    return NextResponse.json({ error: '获取客服配置失败' }, { status: 500 });
  }
}