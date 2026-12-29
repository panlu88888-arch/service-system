import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { readShippingReport } from '@/lib/shipping-report';
import { shippingDateRange } from '@/lib/wangdiantong-shipping';
import { readAppSession, sessionCookie } from '@/lib/app-session';
import { maxShippingEntryLines, shippingEntryAmountCents } from '@/lib/shipping-entry';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const range = shippingDateRange(params.get('period') || 'day', params.get('date') || '');
  if (!range) return NextResponse.json({ success: false, error: '请选择有效的发货日期或月份' }, { status: 400 });
  try {
    const db = getSupabaseClient();
    if (!db) throw new Error('数据库未配置');
    const lines = await readShippingReport(db, range);
    for (const line of lines) {
      line.warehouse = line.warehouse.split('、').filter(Boolean).sort((a, b) => a.localeCompare(b, 'zh-CN')).join('、');
    }
    const priority = (type?: string) => type === '主品' ? 0 : type === '副品' ? 1 : 2;
    lines.sort((a, b) => b.date.localeCompare(a.date) || a.shop.localeCompare(b.shop, 'zh-CN') || priority(a.product_type) - priority(b.product_type) || a.sku.localeCompare(b.sku));
    return NextResponse.json({ success: true, data: lines }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Daily shipping report failed', error);
    return NextResponse.json({ success: false, error: '发货报表加载失败，请重试' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const user = await readAppSession(request.cookies.get(sessionCookie)?.value);
  if (!user) return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const batchId = body?.batchId;
  const date = body?.date;
  const shop = typeof body?.shop === 'string' ? body.shop.trim() : '';
  const details: unknown = body?.details;
  if (typeof batchId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(batchId)
    || typeof date !== 'string' || !shippingDateRange('day', date) || date.startsWith('0000-')
    || !shop || shop.length > 200 || !Array.isArray(details) || !details.length || details.length > maxShippingEntryLines) {
    return NextResponse.json({ success: false, error: '请填写有效的发货日期、店铺和发货明细' }, { status: 400 });
  }

  const rows = [];
  for (const [index, detail] of details.entries()) {
    const sku = typeof detail?.sku === 'string' ? detail.sku.trim() : '';
    const warehouse = typeof detail?.warehouse === 'string' ? detail.warehouse.trim() : '';
    const quantity = detail?.quantity;
    const unitPrice = detail?.unitPrice;
    if (!sku || sku.length > 200 || !warehouse || warehouse.length > 200 || typeof quantity !== 'string'
      || typeof unitPrice !== 'string' || shippingEntryAmountCents(quantity, unitPrice) === null) {
      return NextResponse.json({ success: false, error: `请检查第 ${index + 1} 行的 ERP 编码、仓库、数量和单价` }, { status: 400 });
    }
    rows.push({ batch_id: batchId, line_no: index + 1, shipped_on: date, shop, sku, warehouse,
      quantity: Number(quantity), unit_price: Number(unitPrice), created_by: String(user.id) });
  }

  const db = getSupabaseClient();
  if (!db) return NextResponse.json({ success: false, error: '数据库未配置' }, { status: 503 });
  const { data: codes, error: codeError } = await db.from('erp_codes').select('erp_code').in('erp_code', [...new Set(rows.map(row => row.sku))]);
  if (codeError) return NextResponse.json({ success: false, error: 'ERP 编码加载失败，请重试' }, { status: 500 });
  const knownCodes = new Set(codes.map(code => code.erp_code));
  const invalidRow = rows.find(row => !knownCodes.has(row.sku));
  if (invalidRow) return NextResponse.json({ success: false, error: `第 ${invalidRow.line_no} 行请选择 ERP 编码库中的编码` }, { status: 400 });

  const { error } = await db.from('shipping_report_entries').insert(rows);
  if (!error) return NextResponse.json({ success: true }, { status: 201 });
  if (error.code === '23505') {
    const { data: saved, error: readError } = await db.from('shipping_report_entries').select('line_no,shipped_on,shop,sku,warehouse,quantity,unit_price,created_by').eq('batch_id', batchId).order('line_no');
    if (!readError && saved.length === rows.length && rows.every((row, index) => {
      const previous = saved[index];
      return previous.line_no === row.line_no && previous.shipped_on === row.shipped_on && previous.shop === row.shop
        && previous.sku === row.sku && previous.warehouse === row.warehouse && Number(previous.quantity) === row.quantity
        && Number(previous.unit_price) === row.unit_price && previous.created_by === row.created_by;
    })) return NextResponse.json({ success: true });
    return NextResponse.json({ success: false, error: '这批记录可能已保存，请关闭窗口并刷新报表核对' }, { status: 409 });
  }
  console.error('Shipping report entry failed', error.code);
  return NextResponse.json({ success: false, error: '发货记录保存失败，请重试' }, { status: 500 });
}
