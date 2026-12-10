const SITE = 'https://kefu.shiganneibu.com';

function parseHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch { return null; }
}

function isAppUrl(value) { return parseHttps(value)?.origin === SITE; }

function classifyPopup(value) {
  if (isAppUrl(value)) return 'in-app';
  return parseHttps(value) ? 'external' : 'deny';
}

module.exports = { SITE, classifyPopup, isAppUrl };
