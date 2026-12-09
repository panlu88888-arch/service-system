import assert from 'node:assert/strict';
import test from 'node:test';
import { parseKnowledgeArticle, knowledgeMediaRange, escapeKnowledgeSearch, KNOWLEDGE_CHUNK_SIZE, KNOWLEDGE_MAX_VIDEO } from './knowledge-base';
test('knowledge questions require a category, text, and answer', () => {
  assert.deepEqual(parseKnowledgeArticle({ category:'售前', question:' 如何连接？ ', answer:' 蓝牙连接 ', keywords:'蓝牙' }), { category:'售前', question:'如何连接？', answer:'蓝牙连接', keywords:'蓝牙' });
  assert.equal(parseKnowledgeArticle({ category:'其他', question:'问题', answer:'答案' }), null);
  assert.equal(parseKnowledgeArticle({ category:'售后', question:' ', answer:'答案' }), null);
  assert.equal(escapeKnowledgeSearch('A%_B'), '%A\\%\\_B%');
});
test('video seeking supports partial content including suffix ranges', () => {
  assert.deepEqual(knowledgeMediaRange('bytes=5-9', 20), {start:5,end:9,partial:true});
  assert.deepEqual(knowledgeMediaRange('bytes=-5', 20), {start:15,end:19,partial:true});
  assert.deepEqual(knowledgeMediaRange('bytes=10-', 20), {start:10,end:19,partial:true});
  assert.equal(knowledgeMediaRange('bytes=20-', 20), null);
  assert.equal(knowledgeMediaRange('bytes=-0', 20), null);
  assert.equal(Math.ceil(KNOWLEDGE_MAX_VIDEO/KNOWLEDGE_CHUNK_SIZE),134);
});
