const { timingSafeEqual } = require('node:crypto');
function tokenMatches(header, expected) {
  if (!expected || expected.length < 32) return false;
  const match = /^Bearer\s+(.+)$/i.exec(String(header || ''));
  if (!match) return false;
  const a = Buffer.from(match[1]), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
function authorizedRole(method, path, header, env) {
  if (tokenMatches(header, env.ADMIN_ACCESS_TOKEN)) return 'admin';
  if (method === 'POST' && (path === '/post-routes' || path === '/cron-check') && tokenMatches(header, env.CRON_SECRET)) return 'cron';
  return null;
}
module.exports = { tokenMatches, authorizedRole };
