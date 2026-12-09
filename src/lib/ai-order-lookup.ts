import type { SupabaseClient } from '@supabase/supabase-js';
const orderSources = [
  { table:'after_sales_orders', module:'afterSales', label:'售后订单', fields:{ order_no:'订单号', platform:'平台', date:'登记日期', model:'产品型号', after_sales_type:'售后类型', after_sales_reason:'售后原因', return_logistics_no:'退回物流', customer_service_note:'客服备注' } },
  { table:'return_orders', module:'return', label:'退货订单', fields:{ order_no:'订单号', platform:'平台', date:'登记日期', model:'产品型号', return_reason:'退货原因', return_logistics_no:'退回物流', refund_status:'退款状态', refund_amount:'退款金额' } },
  { table:'replace_orders', module:'replace', label:'补发订单', fields:{ order_no:'订单号', platform:'平台', date:'登记日期', model:'产品型号', replace_reason:'补发原因', replace_status:'处理状态', new_logistics_no:'补发物流' } },
  { table:'cashback_orders', module:'', label:'返现订单', fields:{ order_no:'订单号', platform:'平台', cashback_date:'返现日期', cashback_amount:'返现金额', cashback_reason:'返现原因' } },
  { table:'invoice_orders', module:'', label:'发票订单', fields:{ order_no:'订单号', platform:'平台', invoice_date:'开票日期', model:'产品型号', invoice_amount:'开票金额' } },
  { table:'wangdiantong_orders', module:'', label:'旺店通订单', fields:{ order_no:'订单号', shop:'店铺', product_name:'货品名称', sku:'ERP编码', quantity:'数量', total_price:'金额', warehouse:'仓库', tracking_no:'发货物流', shipped_at:'发货时间' } },
];
// Only accept an explicit order identifier and supported read-only questions.
const shippingQuestion = /(?:什么时候|何时|哪天|几号|几月几号|什么时间)\s*发[货出](?:的|了|吗)?|(?:发货|发出)\s*(?:时间|日期|是?几号|是?哪天|了?吗|了?没有|了吗)/u;

export function isShippingQuestion(text: unknown): boolean {
  return typeof text === 'string' && shippingQuestion.test(text);
}

export function extractDirectOrderNo(text: unknown) {
  if (typeof text !== 'string') return null;
  const match = /^(?:(?:请)?(?:帮我)?(?:查询|查找|查一下|查下|查)\s*)?(?:订单号?\s*[:：]?\s*)?([0-9]{10,35}|[0-9]{4,12}-[0-9]{6,35})\s*[？?。]?$/u.exec(text.trim());
  if (!match && isShippingQuestion(text)) {
    const ids = text.match(/(?<![0-9-])(?:[0-9]{4,12}-[0-9]{6,35}|[0-9]{10,35})(?![0-9-])/gu);
    if (ids?.length === 1) return ids[0];
  }
  return match?.[1] || null;
}
export async function directShippingLookup(db: SupabaseClient, orderNo: string): Promise<string> {
  const { data, error } = await db.from('wangdiantong_orders')
    .select('shipped_at,shop,tracking_no')
    .eq('order_no', orderNo)
    .eq('order_type', '网店销售')
    .limit(101);
  if (error) return `订单号：${orderNo}\n暂时无法查询发货记录，请稍后重试。`;
  if (!data?.length) return `订单号：${orderNo}\n旺店通未找到网店销售发货记录，请核对订单号及导入数据。`;
  const shipments = new Set<string>();
  for (const row of data) {
    if (row.shipped_at) shipments.add(`发货时间：${row.shipped_at}${row.shop ? `\n店铺：${row.shop}` : ''}${row.tracking_no ? `\n发货物流：${row.tracking_no}` : ''}`);
  }
  const answer = shipments.size ? [...shipments].join('\n\n') : '旺店通有订单记录，但暂无发货时间。';
  return `订单号：${orderNo}\n\n${answer}${data.length === 101 ? '\n（仅查询前101条货品明细）' : ''}`;
}

export async function directOrderLookup(db: SupabaseClient, orderNo: string, role: { name: string; permissions: string[] }) {
  const admin = role.name === 'admin' || role.permissions.includes('all');
  const sources = orderSources.filter(source => !source.module || admin || !role.permissions.some(p=>p.includes(':')) || role.permissions.includes(`${source.module}:read`));
  const sections = await Promise.all(sources.map(async source => {
    try {
      const { data, error } = await db.from(source.table).select(Object.keys(source.fields).join(',')).eq('order_no', orderNo).limit(21);
      if (error) return { error: source.label, text: '' };
      const rows = (data || []) as unknown as Record<string, unknown>[];
      if (!rows.length) return { error: '', text: '' };
      const lines = rows.slice(0,20).map(row => Object.entries(source.fields).filter(([key]) => row[key] !== null && row[key] !== undefined && row[key] !== '').map(([key,label]) => `${label}：${String(row[key])}`).join('\n'));
      return { error: '', text: `【${source.label}】${rows.length>20?'（仅显示前20条）':''}\n${lines.join('\n\n')}` };
    } catch { return { error: source.label, text: '' }; }
  }));
  const results = sections.map(s=>s.text).filter(Boolean);
  const errors = sections.map(s=>s.error).filter(Boolean);
  return [`订单号：${orderNo}`, ...(results.length ? results : [errors.length ? '目前未能查到可显示的订单记录。' : '没有找到相关订单记录，请核对订单号。']), ...(errors.length ? [`以下模块暂时查询失败，请稍后重试：${errors.join('、')}`] : [])].join('\n\n');
}
