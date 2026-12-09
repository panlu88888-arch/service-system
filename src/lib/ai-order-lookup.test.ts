import assert from 'node:assert/strict';
import test from 'node:test';
import { extractDirectOrderNo, directOrderLookup } from './ai-order-lookup';
import type { SupabaseClient } from '@supabase/supabase-js';
test('preserves long and hyphenated order identifiers as strings', () => {
  assert.equal(extractDirectOrderNo('3316592967128017988'), '3316592967128017988');
  assert.equal(extractDirectOrderNo('查询订单号：261124-628285785710414'), '261124-628285785710414');
  assert.equal(extractDirectOrderNo('今天多少售后订单？'), null);
  assert.equal(extractDirectOrderNo('查询电话13812345678'), null);
});
test('returns database records without an external model and reports failed modules', async () => {
  const queried: string[] = [];
  const db = { from(table:string) { queried.push(table); return { select(){ return { eq(key:string,value:string){ assert.equal(key,'order_no'); assert.equal(value,'3316592967128017988'); return { async limit(){return table==='after_sales_orders'?{ data:[{ order_no:value, model:'双键盘' }],error:null }:table==='invoice_orders'?{data:null,error:new Error('offline')}:{data:[],error:null};} };} };} };} } as unknown as SupabaseClient;
  const answer = await directOrderLookup(db,'3316592967128017988',{name:'user',permissions:['afterSales:read']});
  assert.match(answer,/双键盘/); assert.match(answer,/发票订单/); assert.ok(!queried.includes('return_orders'));
});
