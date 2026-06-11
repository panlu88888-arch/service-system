import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 获取节假日配置
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    let query = supabase.from('holidays').select('*').order('day', { ascending: true });

    if (year) {
      query = query.eq('year', parseInt(year));
    }
    if (month) {
      query = query.eq('month', parseInt(month));
    }

    const { data, error } = await query;

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: data || [] });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      message: error instanceof Error ? error.message : '获取节假日失败' 
    }, { status: 500 });
  }
}

// 添加节假日
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { year, month, day, holiday_name } = body;

    if (!year || !month || !day || !holiday_name) {
      return NextResponse.json({ 
        success: false, 
        message: '缺少必要参数' 
      }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('holidays')
      .upsert(
        { year, month, day, holiday_name },
        { onConflict: 'year,month,day' }
      )
      .select();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '节假日添加成功', data: data?.[0] });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      message: error instanceof Error ? error.message : '添加节假日失败' 
    }, { status: 500 });
  }
}

// 删除节假日
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ 
        success: false, 
        message: '缺少节假日ID' 
      }, { status: 400 });
    }

    const { error } = await supabase
      .from('holidays')
      .delete()
      .eq('id', parseInt(id));

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '节假日删除成功' });
  } catch (error) {
    return NextResponse.json({ 
      success: false, 
      message: error instanceof Error ? error.message : '删除节假日失败' 
    }, { status: 500 });
  }
}