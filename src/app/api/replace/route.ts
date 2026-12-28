import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient } from "@/storage/database/supabase-client";
import { v4 as uuidv4 } from "uuid";

const orderTypes = ['补发', '换货', '维修', '赠送'];

export async function GET(request: NextRequest) {
  const db = getSupabaseClient();
  if (!db) {
    return NextResponse.json({ success: false, error: 'Database not initialized' }, { status: 500 });
  }

  const params = request.nextUrl.searchParams;
  const search = params.get('search')?.trim();
  const platform = params.get('platform');
  const afterSalesType = params.get('afterSalesType');
  const startDeliveryDate = params.get('startDeliveryDate');
  const endDeliveryDate = params.get('endDeliveryDate');
  const start = startDeliveryDate || params.get('startDate');
  const end = endDeliveryDate || params.get('endDate');
  const startField = startDeliveryDate ? 'delivery_date' : 'date';
  const endField = endDeliveryDate ? 'delivery_date' : 'date';
  const paginated = params.has('page') || params.has('pageSize');
  const requestedPage = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(params.get('pageSize') ?? '', 10) || 20));
  const hasDeliveryRange = Boolean(startDeliveryDate || endDeliveryDate);

  function filtered(head = false) {
    let query = db!.from('replace_orders').select('*', head ? { count: 'exact', head: true } : undefined);
    if (search) {
      // Quote the literal twice, once for the regex and once for PostgREST's OR expression.
      const pattern = search.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
      const value = '"' + pattern.replace(/["\\]/g, '\\$&') + '"';
      const fields = ['order_no.imatch.', 'customer_name.imatch.', 'phone.match.', 'old_logistics_no.imatch.', 'new_logistics_no.imatch.'];
      query = query.or(fields.map((field) => field + value).join(','));
    }
    if (platform) query = query.eq('platform', platform);
    if (afterSalesType) query = query.eq('after_sales_type', afterSalesType);
    if (start) query = query.gte(startField, start);
    if (end) query = query.neq(endField, '').lte(endField, end);
    return query;
  }

  function byDelivery(query: ReturnType<typeof filtered>, undelivered: boolean) {
    if (undelivered) return query.or('delivery_date.is.null,delivery_date.eq.""');
    return query.neq('delivery_date', '');
  }

  async function readRows(undelivered: boolean, offset: number, limit: number) {
    let query = byDelivery(filtered(), undelivered);
    if (!undelivered) query = query.order('delivery_date', { ascending: false });
    const { data, error } = await query.order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(offset, offset + limit - 1);
    if (error) throw error;
    return data || [];
  }

  async function countRows(query: ReturnType<typeof filtered>) {
    const { count, error } = await query;
    if (error) throw error;
    return count ?? 0;
  }

  try {
    if (!paginated) {
      // The CSV export requests all matching rows only when clicked.
      const rows = [];
      for (const undelivered of hasDeliveryRange ? [false] : [true, false]) {
        const total = await countRows(byDelivery(filtered(true), undelivered));
        for (let offset = 0; offset < total; offset += 1000) {
          rows.push(...await readRows(undelivered, offset, 1000));
        }
      }
      return NextResponse.json({ success: true, data: rows, total: rows.length });
    }

    const [total, undeliveredCount, ...typeCounts] = await Promise.all([
      countRows(filtered(true)),
      hasDeliveryRange ? 0 : countRows(byDelivery(filtered(true), true)),
      ...orderTypes.map((type) => afterSalesType ? 0 : countRows(filtered(true).eq('after_sales_type', type))),
    ]);
    const page = Math.min(requestedPage, Math.max(1, Math.ceil(total / pageSize)));
    const offset = (page - 1) * pageSize;
    const undeliveredLimit = Math.max(0, Math.min(pageSize, undeliveredCount - offset));
    const deliveredLimit = Math.min(pageSize - undeliveredLimit, total - offset - undeliveredLimit);
    const [undelivered, delivered] = await Promise.all([
      undeliveredLimit > 0 ? readRows(true, offset, undeliveredLimit) : [],
      deliveredLimit > 0 ? readRows(false, Math.max(0, offset - undeliveredCount), deliveredLimit) : [],
    ]);
    const countsByType = Object.fromEntries(orderTypes.map((type, index) => [type, afterSalesType === type ? total : typeCounts[index]]));
    return NextResponse.json({ success: true, data: [...undelivered, ...delivered], total, page, countsByType });
  } catch (error) {
    console.error('Replace orders query failed:', error);
    return NextResponse.json({ success: false, error: '查询失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ success: false, error: "Database not initialized" }, { status: 500 });
  }

  const body = await request.json();

  const newOrder: Record<string, unknown> = {
    id: uuidv4(),
    date: body.date || null,
    order_no: body.order_no || null,
    customer_name: body.customer_name || null,
    phone: body.phone || null,
    address: body.address || null,
    price: body.price || null,
    model: body.model || null,
    original_model: body.original_model || null,
    replace_model: body.replace_model || null,
    replace_quantity: body.replace_quantity || null,
    replace_reason: body.replace_reason || null,
    replace_status: body.replace_status || null,
    after_sales_type: body.after_sales_type || null,
    new_logistics_no: body.new_logistics_no || null,
    old_logistics_no: body.old_logistics_no || null,
    delivery_date: body.delivery_date || null,
    special_note: body.special_note || null,
    customer_service_note: body.customer_service_note || null,
    platform: body.platform || null,
    sn_code: body.sn_code || body.snCode || null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const { error } = await supabase
    .from("replace_orders")
    .insert(newOrder);

  if (error) {
    console.error("Insert error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "订单添加成功" });
}
