import { NextRequest, NextResponse } from 'next/server';
import { orderQuery } from '@/lib/wangdiantong-returns-query';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Math.min(1000000, Math.floor(Number(params.get('page')) || 1)));
  const size = Math.max(10, Math.min(100, Math.floor(Number(params.get('size')) || 50)));
  try {
    const { data, error, count } = await orderQuery(params).range((page - 1) * size, page * size - 1);
    if (error) throw error;
    return NextResponse.json({ success: true, data, total: count || 0 });
  } catch {
    return NextResponse.json({ success: false, error: '查询退换管理失败，请稍后重试' }, { status: 500 });
  }
}
