import { readPlatformMappings, type PlatformMapping } from "./platform-mappings";
import { randomUUID } from 'node:crypto';
import { getSupabaseClient } from '@/storage/database/supabase-client';
import { groupShippingOrders, resolveShippingPlatform, shippingPrefill, resolveShippingAccessories, type BoundModel, type ShippingErpCode, type ShippingOrderGroup, type ShippingOrderLine } from './after-sales-shipping';

export type ReturnSource = { source_key: string; order_no: string; shop: string; return_type: string; sync_status: string };
const shippingFields = 'source_key,order_no,shop,sku,product_name,quantity,total_price,unit_price,region,tracking_no,customer_note,ordered_at,shipped_at,order_type';
export function canSyncReturns(user: { role: { name: string; permissions: string[] } }) {
  const permissions = user.role.permissions;
  return user.role.name === 'admin' || permissions.includes('all') || !permissions.some(value => value.includes(':')) || permissions.includes('afterSales:write');
}
export function makeSyncEntry(row: ReturnSource, group: ShippingOrderGroup | undefined, models: BoundModel[], platforms: string[], erpCodes: ShippingErpCode[], mappings: PlatformMapping[] = readPlatformMappings(undefined, platforms)) {
  const values = group ? shippingPrefill(group, models, platforms, erpCodes, mappings) : { platform: resolveShippingPlatform(row.shop, platforms, mappings), model: '', price: '', address: '', customerServiceNote: '' };
  const accessories = group ? resolveShippingAccessories(group, values.model, models, erpCodes) : { names: '', missing: [] };
  return { source_key: row.source_key, shop: row.shop, order_no: row.order_no, new_id: randomUUID(), platform: values.platform, model: values.model,
    price: values.price, address: values.address, customer_service_note: values.customerServiceNote, defective: accessories.names,
    missing_accessories: accessories.missing.length > 0, shipping_items: group?.items || [] };
}
export async function syncReturnApplications(retry = false, sourceKey?: string) {
  const db = getSupabaseClient();
  if (!db) throw new Error('数据库未配置');
  const result = { created: 0, linked: 0, review: 0, details: 0, remaining: 0 };
  const statuses = retry ? ['pending','review','needs_details'] : ['pending'];
  const { data: config, error: configError } = await db.from('system_config').select('config_key,config_value').in('config_key',['models','platforms','platformMappings']);
  if (configError) throw new Error('读取产品型号配置失败');
  const rawModels: unknown = config?.find(c=>c.config_key==='models')?.config_value;
  const models: BoundModel[] = Array.isArray(rawModels) ? rawModels.filter((m): m is BoundModel => !!m && typeof m === 'object' && typeof m.name === 'string' && Array.isArray(m.children)) : [];
  const rawPlatforms: unknown = config?.find(c=>c.config_key==='platforms')?.config_value;
  const platforms = Array.isArray(rawPlatforms) ? rawPlatforms.filter((p):p is string=>typeof p==='string') : [];
  const mappings = readPlatformMappings(config?.find(c=>c.config_key==='platformMappings')?.config_value, platforms);
  const erpCodes: ShippingErpCode[]=[];
  for(let offset=0;;offset+=500) {
    const {data,error}=await db.from('erp_codes').select('erp_code,short_name,product_type').order('erp_code').range(offset,offset+499);
    if(error) throw new Error('读取 ERP 编码失败');
    erpCodes.push(...(data || []) as ShippingErpCode[]); if(!data || data.length<500) break;
  }
  let cursor='';
  // Bounded batches keep imports responsive; any remainder stays visible and can be retried.
  for(let batch=0;batch<10;batch++) {
    let query=db.from('wangdiantong_returns').select('source_key,order_no,shop,return_type,sync_status').in('sync_status',statuses).order('source_key').limit(100);
    if(sourceKey) query=query.eq('source_key',sourceKey);
    if(cursor) query=query.gt('source_key',cursor);
    const {data,error}=await query;
    if(error) throw new Error('查询待同步申请失败');
    const rows=(data || []) as ReturnSource[]; if(!rows.length) break;
    cursor=rows[rows.length-1].source_key;
    const orderNos=[...new Set(rows.map(row=>row.order_no).filter(Boolean))];
    const lines: ShippingOrderLine[]=[];
    if(orderNos.length) for(let offset=0;;offset+=500) {
      const {data: items,error: shippingError}=await db.from('wangdiantong_orders').select(shippingFields).in('order_no',orderNos).order('source_key').range(offset,offset+499);
      if(shippingError) throw new Error('查询旺店通发货订单失败');
      lines.push(...(items || []) as unknown as ShippingOrderLine[]); if(!items || items.length<500) break;
    }
    const groups=new Map(groupShippingOrders(lines).map(group=>[JSON.stringify([group.shop,group.orderNo]),group]));
    const entries=rows.map(row=>makeSyncEntry(row,groups.get(JSON.stringify([row.shop,row.order_no])),models,platforms,erpCodes,mappings));
    const {data: synced,error: syncError}=await db.rpc('sync_wdt_returns',{p_rows:entries});
    if(syncError) {console.error('退换同步失败',syncError.code);throw new Error('售后自动同步失败，已导入数据仍保留，可重试');}
    for(const key of ['created','linked','review','details'] as const) result[key]+=Number(synced?.[key] || 0);
    if(rows.length<100) break;
  }
  const {count,error}=await db.from('wangdiantong_returns').select('source_key',{count:'exact',head:true}).eq('sync_status','pending');
  if(error) throw new Error('查询待同步数量失败');
  result.remaining=count || 0;return result;
}
