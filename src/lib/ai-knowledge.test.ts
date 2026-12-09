import assert from 'node:assert/strict';
import test from 'node:test';
import { rankKnowledge, formatKnowledge, summarizeProvidedText } from './ai-knowledge';

test('answers a natural question using relevant knowledge rather than unrelated records', () => {
  const rows = [
    { category: '售后', question: '键盘无法充电怎么办？', answer: '请检查电源线和充电接口。', keywords: '键盘 充电' },
    { category: '售前', question: '音箱重量是多少？', answer: '两公斤。', keywords: '音箱 重量' },
  ];
  const result = rankKnowledge(rows, '请问键盘充电不了怎么办？');
  assert.deepEqual(result, [rows[0]]);
  assert.match(formatKnowledge(result), /检查电源线/);
  assert.deepEqual(rankKnowledge(rows, '你好'), []);
});

test('summarizes supplied or previous text while preserving the source', () => {
  const source = '客户反馈键盘无法充电。已经安排寄回检测。';
  assert.match(summarizeProvidedText(`帮我总结：${source}`) || '', /• 客户反馈键盘无法充电。\n• 已经安排寄回检测。/);
  assert.match(summarizeProvidedText('总结一下', source) || '', /寄回检测/);
  assert.equal(summarizeProvidedText('你好'), null);
});