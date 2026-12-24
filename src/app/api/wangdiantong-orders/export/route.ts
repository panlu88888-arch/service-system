import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { orderQuery } from '@/lib/wangdiantong-query';
import { columns } from '@/lib/wangdiantong-import';
import { isSalesSource, salesSourceLabels } from '@/lib/wangdiantong-sales-source';

export async function GET(request: NextRequest) {
  try {
    const records: (string | number)[][] = [[...columns.map(([label]) => label), '订单来源']];
    for (let offset = 0; ; offset += 1000) {
      const { data, error, count } = await orderQuery(request.nextUrl.searchParams).range(offset, offset + 999);
      if (error) throw error;
      if ((count || 0) > 100000) return NextResponse.json({ success: false, error: '请缩小筛选范围，每次最多导出 100,000 条' }, { status: 400 });
      const rows = (data || []) as unknown as Record<string, unknown>[];
      for (const row of rows) {
        const values = columns.map(([, key]) => ['quantity', 'unit_price', 'total_price'].includes(key) ? Number(row[key]) : String(row[key] ?? ''));
        records.push([...values, isSalesSource(row.sales_source) ? salesSourceLabels[row.sales_source] : '']);
      }
      if (rows.length < 1000) break;
    }
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(records), '旺店通订单');
    const buffer = XLSX.write(book, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    return new NextResponse(buffer, { headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent('旺店通订单.xlsx')}`,
      'Cache-Control': 'no-store',
    } });
  } catch { return NextResponse.json({ success: false, error: '导出失败' }, { status: 500 }); }
}
