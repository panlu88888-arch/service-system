import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupShippingOrders, resolveShippingPlatform, resolveShippingModels, resolveShippingAccessories, shippingTotal, shippingPrefill, type ShippingOrderLine } from './after-sales-shipping';
const models = [{ name: '合成器', children: ['白色单键盘+白色合成器', '白色合成器', '白色双键盘+白色合成器', '礼盒款白色'], childErpCodes: [['31.0000.16','61.0000.008'], '61.0000.008', ['31.0000.19','61.0000.008'], '61.0000.10'] }];
const line = (sku: string, price: string, shop = '天猫旗舰店', order = '123'): ShippingOrderLine => ({ source_key: `${shop}-${order}-${sku}`, order_no: order, shop, sku, product_name: sku, quantity: 1, total_price: price, unit_price: price, region: '广东省', tracking_no: 't', customer_note: '备注', ordered_at: '2026-12-01', shipped_at: '2026-12-02', order_type: '网店销售' });
const accessory = { erp_code: '00.12001', short_name: '钥匙扣' };
test('same shop and order imports as one record, other shops separate', () => {
  const groups = groupShippingOrders([line('31.0000.16','100.10'), line('61.0000.008','50.20'), line(accessory.erp_code,'0'), line('61.0000.10','200','另一店')]);
  assert.equal(groups.length, 2); assert.equal(groups[0].items.length, 3); assert.equal(shippingTotal(groups[0].items), '150.30');
  const fields = shippingPrefill(groups[0], models, ['天猫']);
  assert.equal(fields.model, '白色单键盘+白色合成器'); assert.equal(fields.platform, '天猫'); assert.equal(fields.orderNo, '123'); assert.equal(fields.price, '150.30'); assert.equal(fields.returnLogisticsNo, undefined);
  assert.deepEqual(resolveShippingAccessories(groups[0], fields.model, models, [accessory]), { names: '钥匙扣', missing: [] });
});
test('standalone product prefers complete match, gift box matches single code', () => {
  assert.equal(resolveShippingModels(groupShippingOrders([line('61.0000.008','50')])[0], models).automatic, '白色合成器');
  assert.equal(resolveShippingModels(groupShippingOrders([line('61.0000.10','50')])[0], models).automatic, '礼盒款白色');
  assert.equal(resolveShippingModels(groupShippingOrders([line('31.0000.19','50')])[0], models).automatic, '白色双键盘+白色合成器');
});
test('ambiguous products and missing short name are not silently mislabeled', () => {
  const group = groupShippingOrders([line('61.0000.008','50'), line('61.0000.10','50'), line('unknown','0')])[0];
  assert.equal(resolveShippingModels(group, models).automatic, '');
  assert.deepEqual(resolveShippingAccessories(group, '白色合成器', models, [{erp_code:'61.0000.10',short_name:'礼盒款白色'},{erp_code:'unknown',short_name:'unknown'}]), { names: '礼盒款白色', missing: ['unknown'] });
});

test('white double keyboard and black speaker match exact main product combination; mic and unclassified drumstick are accessories', () => {
  const modelList = [{ name: '双键盘+音箱', children: ['黑色双键盘+黑色音箱', '白色双键盘+白色音箱', '黑色双键盘+白色音箱', '白色双键盘+黑色音箱'], childErpCodes: [['31.0000.20','61.0000.06'],['31.0000.19','61.0000.07'],['31.0000.20','61.0000.07'],['31.0000.19','61.0000.06']] }, {name:'麦克风',children:[],erpCode:'61.3950.01'}];
  const erp = [{erp_code:'31.0000.19',short_name:'白色双键盘',product_type:'主品'},{erp_code:'61.0000.06',short_name:'黑色音箱',product_type:'主品'},{erp_code:'61.3950.01',short_name:'麦克风',product_type:'副品'},{erp_code:'41.0000.01',short_name:'白色鼓棒',product_type:''}];
  const group = groupShippingOrders(erp.map(code => line(code.erp_code,'10')))[0];
  const model = shippingPrefill(group, modelList, ['天猫'], erp).model;
  assert.equal(model, '白色双键盘+黑色音箱');
  assert.deepEqual(resolveShippingAccessories(group,model,modelList,erp),{names:'麦克风、白色鼓棒',missing:[]});
  assert.deepEqual(resolveShippingAccessories(group,'',modelList,erp),{names:'麦克风',missing:[]});
});

test('exact configured shop name resolves to its platform abbreviation', () => {
  assert.equal(resolveShippingPlatform('音乐密码拼多多', ['拼多多视感店','拼多多旗舰店']), '拼多多旗舰店');
  assert.equal(resolveShippingPlatform('音乐密码拼多多', ['拼多多视感店','拼多多旗舰店'], [{shopName:'音乐密码拼多多',shortName:'拼多多视感店'}]), '拼多多视感店');
});