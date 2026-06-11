import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 获取加班记录
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year');
    const month = searchParams.get('month');
    const staff_name = searchParams.get('staff_name');

    let query = supabase.from('overtime_records').select('*');

    if (year && month) {
      const startDate = `${year}-${month}-01`;
      const endDate = `${year}-${month}-${new Date(parseInt(year), parseInt(month), 0).getDate()}`;
      query = query.gte('overtime_date', startDate).lte('overtime_date', endDate);
    }

    if (staff_name) {
      query = query.eq('staff_name', staff_name);
    }

    query = query.order('overtime_date', { ascending: false });

    const { data, error } = await query;

    if (error) {
      console.error('查询加班记录失败:', error);
      return NextResponse.json({ error: '查询加班记录失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: data || [] });
  } catch (error) {
    console.error('获取加班记录失败:', error);
    return NextResponse.json({ error: '获取加班记录失败' }, { status: 500 });
  }
}

// 新增加班记录
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { staff_name, overtime_date, duration_hours, reason } = body;

    if (!staff_name || !overtime_date || !duration_hours) {
      return NextResponse.json({ error: '缺少必填字段' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('overtime_records')
      .insert({
        staff_name,
        overtime_date,
        duration_hours: parseFloat(duration_hours),
        reason: reason || null
      })
      .select();

    if (error) {
      console.error('新增加班记录失败:', error);
      return NextResponse.json({ error: '新增加班记录失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '加班记录添加成功', data });
  } catch (error) {
    console.error('新增加班记录失败:', error);
    return NextResponse.json({ error: '新增加班记录失败' }, { status: 500 });
  }
}

// 更新加班记录
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, staff_name, overtime_date, duration_hours, reason } = body;

    if (!id) {
      return NextResponse.json({ error: '缺少记录ID' }, { status: 400 });
    }

    const updateData: Record<string, string | number | null> = {};
    if (staff_name) updateData.staff_name = staff_name;
    if (overtime_date) updateData.overtime_date = overtime_date;
    if (duration_hours) updateData.duration_hours = parseFloat(duration_hours);
    if (reason !== undefined) updateData.reason = reason || null;
    updateData.updated_at = new Date().toISOString();

    const { error } = await supabase
      .from('overtime_records')
      .update(updateData)
      .eq('id', id);

    if (error) {
      console.error('更新加班记录失败:', error);
      return NextResponse.json({ error: '更新加班记录失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '加班记录更新成功' });
  } catch (error) {
    console.error('更新加班记录失败:', error);
    return NextResponse.json({ error: '更新加班记录失败' }, { status: 500 });
  }
}

// 删除加班记录
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少记录ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('overtime_records')
      .delete()
      .eq('id', parseInt(id));

    if (error) {
      console.error('删除加班记录失败:', error);
      return NextResponse.json({ error: '删除加班记录失败' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: '加班记录删除成功' });
  } catch (error) {
    console.error('删除加班记录失败:', error);
    return NextResponse.json({ error: '删除加班记录失败' }, { status: 500 });
  }
}