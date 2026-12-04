import assert from 'node:assert/strict';
import { test } from 'node:test';
import { columns, parseReturns } from './wangdiantong-returns-import';
const header = columns.map(([label]) => label).join(',');
const row = (overrides: Record<string,string> = {}) => {
  const sample: Record<string,string> = {created_time:'2026-12-04 12:31:02',return_no:'TH001',shop:'测试店',return_type:'退货',process_status:'待收货',platform_status:'退款成功',order_no:'5127636890070175311',refund_amount:'1499.25',refund_stage:'售后',refund_reason:'不喜欢',warehouse:'售后仓',carrier:'顺丰',tracking_no:'SF001',system_order_no:'123456789012345678',note:'备注',...overrides};
  return columns.map(([,key]) => '"'+sample[key].replace(/"/g,'""')+'"').join(',');
};
const parse = (...rows: string[]) => parseReturns(Buffer.from([header,...rows].join('\n')), 'source.csv');
test('preserves long identifiers and distinguishes multiple return records for one order', () => {
  const r=parse(row(),row({return_no:'TH002'}));
  assert.equal(r.orders.length,2);assert.equal(r.orders[0].order_no,'5127636890070175311');assert.equal(r.orders[0].system_order_no,'123456789012345678');assert.equal(r.orders[0].refund_amount,'1499.25');assert.notEqual(r.orders[0].source_key,r.orders[1].source_key);
});
test('same return number updates across imports and exact duplicate rows are skipped', () => {
  const first=parse(row(),row());const changed=parse(row({process_status:'已完成'}));assert.equal(first.orders.length,1);assert.equal(first.duplicateRows,1);assert.equal(first.orders[0].source_key,changed.orders[0].source_key);
});
test('reject conflicting same-file rows and invalid date or amount', () => {
  assert.throws(()=>parse(row(),row({process_status:'已完成'})),/同一退换单号/);assert.throws(()=>parse(row({created_time:'2026-02-30'})),/无效日期/);assert.throws(()=>parse(row({refund_amount:'abc'})),/金额格式错误/);
});
