import assert from 'node:assert/strict';
import test from 'node:test';
import { extractDirectOrderNo, directOrderLookup, isShippingQuestion, directShippingLookup } from './ai-order-lookup';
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

test('recognizes shipment questions containing an order identifier', () => {
  assert.equal(extractDirectOrderNo('6931966033135828014几号发货的'), '6931966033135828014');
  assert.equal(extractDirectOrderNo('请问261124-628285785710414什么时候发货的？'), '261124-628285785710414');
  assert.equal(extractDirectOrderNo('什么时候发货？'), null);
  assert.equal(extractDirectOrderNo('123456789012345和987654321012345几号发货'), null);
  assert.equal(isShippingQuestion('6931966033135828014'), false);
});

test('shipment lookup reports imported shipment time and deduplicates product lines', async () => {
  const row = { shipped_at: '2026-12-02 10:00:00', shop: '测试店', tracking_no: '12345' };
  const db = { from(table: string) {
    assert.equal(table, 'wangdiantong_orders');
    return { select() { return { eq(key: string, value: string) {
      assert.equal(key, 'order_no'); assert.equal(value, '6931966033135828014');
      return { eq(type: string, kind: string) {
        assert.equal(type, 'order_type'); assert.equal(kind, '网店销售');
        return { async limit() { return { data: [row, row], error: null }; } };
      } };
    } }; } };
  } } as unknown as SupabaseClient;
  const answer = await directShippingLookup(db, '6931966033135828014');
  assert.match(answer, /2026-12-02 10:00:00/);
  assert.equal(answer.match(/发货时间/g)?.length, 1);
  assert.match(answer, /12345/);
});