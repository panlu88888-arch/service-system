import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/storage/database/supabase-client';

// 获取兑换码列表
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const codeType = searchParams.get('code_type');
    const hasVirtualNumber = searchParams.get('has_virtual_number');
    const isUsed = searchParams.get('is_used');
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '20');

    let query = supabase
      .from('exchange_codes')
      .select('*', { count: 'exact' });

    // 按类型筛选
    if (codeType) {
      query = query.eq('code_type', codeType);
    }

    // 查询有虚拟号的兑换码
    if (hasVirtualNumber === 'true') {
      query = query.not('virtual_number', 'is', null);
    }

    // 按使用状态筛选
    if (isUsed !== null && isUsed !== '') {
      query = query.eq('is_used', isUsed === 'true');
    }

    // 关键词搜索
    if (search) {
      query = query.or(`code.ilike.%${search}%,virtual_number.ilike.%${search}%`);
    }

    // 分页
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    // 排序：未使用的排前面，然后按创建时间排序
    query = query.order('is_used', { ascending: true }).order('created_at', { ascending: false });

    const { data, error, count } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      data,
      total: count,
      page,
      pageSize,
    });
  } catch (error) {
    console.error('获取兑换码列表失败:', error);
    return NextResponse.json({ error: '获取兑换码列表失败' }, { status: 500 });
  }
}

// 新增兑换码
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { code_type, code, virtual_number } = body;

    if (!code_type || !code) {
      return NextResponse.json({ error: '类型和兑换码为必填项' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('exchange_codes')
      .insert({
        code_type,
        code,
        virtual_number: virtual_number || null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ error: '兑换码已存在' }, { status: 400 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('新增兑换码失败:', error);
    return NextResponse.json({ error: '新增兑换码失败' }, { status: 500 });
  }
}

// 更新兑换码（标记已用）
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, is_used } = body;

    if (!id) {
      return NextResponse.json({ error: '缺少兑换码ID' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('exchange_codes')
      .update({
        is_used,
        used_at: is_used ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('更新兑换码失败:', error);
    return NextResponse.json({ error: '更新兑换码失败' }, { status: 500 });
  }
}

// 删除兑换码
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少兑换码ID' }, { status: 400 });
    }

    const { error } = await supabase
      .from('exchange_codes')
      .delete()
      .eq('id', parseInt(id));

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除兑换码失败:', error);
    return NextResponse.json({ error: '删除兑换码失败' }, { status: 500 });
  }
}