import { createHash, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store' };
const datasets = {
  'wangdiantong-orders': { table: 'wangdiantong_orders', liveTable: 'live_performance_orders', key: 'source_key', cursorPattern: /^[a-f0-9]{64}$/ },
  'return-orders': { table: 'return_orders', liveTable: 'live_performance_returns', key: 'id', cursorPattern: /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i },
} as const;

export async function GET(request: NextRequest) {
  const expected = process.env.ORDER_RECORDS_TOKEN_SHA256;
  if (!expected || !/^[a-f0-9]{64}$/i.test(expected)) {
    return NextResponse.json({ success: false, error: 'Order integration unavailable' }, { status: 503, headers });
  }

  const token = /^Bearer ([a-f0-9]{64})$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token || !timingSafeEqual(createHash('sha256').update(token).digest(), Buffer.from(expected, 'hex'))) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, {
      status: 401,
      headers: { ...headers, 'WWW-Authenticate': 'Bearer' },
    });
  }

  const params = request.nextUrl.searchParams;
  const dataset = params.get('dataset');
  if (dataset !== 'wangdiantong-orders' && dataset !== 'return-orders') {
    return NextResponse.json({ success: false, error: 'dataset must be wangdiantong-orders or return-orders' }, { status: 400, headers });
  }

  const scope = params.get('scope');
  if (scope !== null && scope !== 'live-performance') {
    return NextResponse.json({ success: false, error: 'scope must be live-performance when provided' }, { status: 400, headers });
  }

  const { table, liveTable, key, cursorPattern } = datasets[dataset];
  const pageSize = params.get('limit') ?? '200';
  const limit = Number(pageSize);
  const cursor = params.get('cursor');
  if (!/^[1-9]\d{0,2}$/.test(pageSize) || limit > 500 || (cursor !== null && !cursorPattern.test(cursor))) {
    return NextResponse.json({ success: false, error: 'Use a limit from 1 to 500 and a valid cursor for this dataset' }, { status: 400, headers });
  }

  try {
    const db = getSupabaseClient();
    if (!db) throw new Error('Order database is unavailable');
    let query = db.from(scope === 'live-performance' ? liveTable : table).select('*').order(key, { ascending: true }).limit(limit + 1);
    if (cursor !== null) query = query.gt(key, cursor);
    const { data, error } = await query;
    if (error) throw error;

    const records = data.slice(0, limit);
    const nextCursor = data.length > limit ? records[limit - 1][key] : null;
    return NextResponse.json({ success: true, dataset, data: records, nextCursor }, { headers });
  } catch {
    return NextResponse.json({ success: false, error: 'Unable to load order records' }, { status: 503, headers });
  }
}
