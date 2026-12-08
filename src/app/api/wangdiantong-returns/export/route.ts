import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { orderQuery } from '@/lib/wangdiantong-returns-query';
import { readTrackingGroups, trackingRows } from '@/lib/wangdiantong-tracking-review';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { columns } from '@/lib/wangdiantong-returns-import';

export async function GET(request: NextRequest) {
  try {
    const records: (string | number)[][] = [columns.map(([label]) => label)];
    if (request.nextUrl.searchParams.get('anomaly') === '1') {
      const rows = trackingRows(await readTrackingGroups(getSupabaseClient()));
      if (rows.length > 100000) return NextResponse.json({ success: false, error: '每次最多导出 100,000 条' }, { status: 400 });
      for (const row of rows) records.push(columns.map(([, key]) => key === 'refund_amount' ? Number(row[key]) : String(row[key] ?? '')));
    } else for (let offset = 0; ; offset += 1000) {
      const { data, error, count } = await orderQuery(request.nextUrl.searchParams).range(offset, offset + 999);
      if (error) throw error;
      if ((count || 0) > 100000) return NextResponse.json({ success: false, error: '请缩小筛选范围，每次最多导出 100,000 条' }, { status: 400 });
      const rows = (data || []) as unknown as Record<string, unknown>[];
      for (const row of rows) records.push(columns.map(([, key]) => key === 'refund_amount' ? Number(row[key]) : String(row[key] ?? '')));
      if (rows.length < 1000) break;
    }
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(records), '退换管理');
    const buffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    return new NextResponse(buffer, { headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent('退换管理.xlsx')}`,
      'Cache-Control': 'no-store',
    } });
  } catch { return NextResponse.json({ success: false, error: '导出失败' }, { status: 500 }); }
}
