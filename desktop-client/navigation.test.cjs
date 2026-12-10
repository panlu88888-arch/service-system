const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SITE, classifyPopup, isAppUrl } = require('./navigation.cjs');

test('keeps signed-in exports and knowledge media on the production origin', () => {
  assert.equal(isAppUrl(`${SITE}/login`), true);
  assert.equal(classifyPopup(`${SITE}/api/sales-stats/export?month=2026-12`), 'in-app');
  assert.equal(classifyPopup(`${SITE}/api/knowledge-base/media/123`), 'in-app');
});

test('external HTTPS goes to system browser; other origins cannot navigate the application', () => {
  for (const url of [`${SITE}.example.org/`, 'https://github.com/a/b', 'https://kefu.shiganneibu.com:444/login']) {
    assert.equal(isAppUrl(url), false);
    assert.equal(classifyPopup(url), 'external');
  }
  for (const url of ['file:///C:/test.exe', 'shell:AppsFolder', 'javascript:alert(1)', 'data:text/html,x', 'http://kefu.shiganneibu.com/', 'https://abc@kefu.shiganneibu.com/', 'about:blank']) {
    assert.equal(isAppUrl(url), false);
    assert.equal(classifyPopup(url), 'deny');
  }
});
