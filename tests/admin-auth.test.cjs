const { test } = require('node:test');
const assert = require('node:assert/strict');
const { authorizedRole } = require('../lib/admin-auth/index.cjs');
const env = { ADMIN_ACCESS_TOKEN: 'a'.repeat(40), CRON_SECRET: 'c'.repeat(40) };
test('rejects absent, incorrect and short credentials', () => {
  assert.equal(authorizedRole('DELETE', '/routes', '', env), null);
  assert.equal(authorizedRole('DELETE', '/routes', 'Bearer wrong', env), null);
  assert.equal(authorizedRole('DELETE', '/routes', 'Bearer short', { ADMIN_ACCESS_TOKEN: 'short' }), null);
});
test('admin credential accesses operational routes', () => assert.equal(authorizedRole('DELETE', '/routes', `Bearer ${env.ADMIN_ACCESS_TOKEN}`, env), 'admin'));
test('cron credential is limited to the post endpoint', () => {
  assert.equal(authorizedRole('POST', '/post-routes', `Bearer ${env.CRON_SECRET}`, env), 'cron');
  assert.equal(authorizedRole('POST', '/cron-check', `Bearer ${env.CRON_SECRET}`, env), 'cron');
  for (const [method, path] of [['DELETE', '/routes'], ['POST', '/send-message'], ['GET', '/routes'], ['POST', '/post-routes/other']]) assert.equal(authorizedRole(method, path, `Bearer ${env.CRON_SECRET}`, env), null);
});
