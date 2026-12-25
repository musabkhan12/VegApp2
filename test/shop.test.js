'use strict';
// Runs the whole shop against a pretend Razorpay. Your real data is not touched.
const test = require('node:test'), assert = require('node:assert'), http = require('http'), crypto = require('crypto');
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const SECRET = 'test-secret', HOOK = 'test-hook', PORT = 38123, U = `http://localhost:${PORT}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-'));
let child, rzp, rzpDown = false, seen = [];
const sign = (s, k) => crypto.createHmac('sha256', k).update(s).digest('hex');
async function call(url, body, cookie, headers = {}) {
  const r = await fetch(U + url, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers }, body: body && JSON.stringify(body) });
  return { status: r.status, cookie: r.headers.get('set-cookie')?.split(';')[0], ...(await r.json()) };
}
const products = async () => (await call('/api/shop')).products;
const stock = async (admin, id) => (await call('/api/admin/all', null, admin)).products.find((p) => p.id === id).stock;
async function order(extra = {}) {
  const s = await call('/api/shop'), items = extra.items || [{ id: 1, qty: 10 }];
  const sub = items.reduce((a, i) => a + i.qty * (s.products.find((p) => p.id === i.id)?.price || 0), 0);
  return call('/api/orders', { reqId: crypto.randomUUID(), name: 'Asha', phone: '98765 43210', address: '12 Test Lane, Flat 4', lat: 19.07, lng: 72.87, slot: s.slots.at(-1), method: 'cod', items, total: sub + (sub >= s.freeAbove ? 0 : s.fee), ...extra });
}
let admin, rider;
test.before(async () => {
  rzp = http.createServer((q, r) => { let b = ''; q.on('data', (c) => b += c); q.on('end', () => { if (rzpDown) { r.writeHead(500); return r.end(); } const j = JSON.parse(b); seen.push(j); r.end(JSON.stringify({ id: 'order_T' + seen.length })); }); }).listen(38124);
  child = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT, DATA_DIR: dir, ADMIN_PASSWORD: 'long-test-password', RAZORPAY_KEY_ID: 'k', RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_WEBHOOK_SECRET: HOOK, RAZORPAY_API_BASE: 'http://localhost:38124' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => child.stdout.on('data', (d) => String(d).includes('Shop:') && ok()));
  admin = (await call('/api/admin/login', { password: 'long-test-password' })).cookie;
  const s = (await call('/api/admin/all', null, admin)).settings;
  assert.equal((await call('/api/admin/settings', { ...s, lat: 19.07, lng: 72.87 }, admin)).status, 200);
  await call('/api/admin/riders', { name: 'Ravi', phone: '9123456789', pin: '246810' }, admin);
  rider = (await call('/api/rider/login', { phone: '9123456789', pin: '246810' })).cookie;
});
test.after(() => { child.kill(); rzp.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('cash order from basket to doorstep', async () => {
  const before = await stock(admin, 1), o = await order();
  assert.equal(o.status, 200); assert.equal(await stock(admin, 1), before - 10);
  let t = await call('/api/orders/' + o.token);
  assert.equal(t.total, 225);
  assert.equal((await call('/api/admin/orders/' + t.id, { status: 'out', riderId: 1 }, admin)).status, 409); // cannot skip packing
  await call('/api/admin/orders/' + t.id, { status: 'packed' }, admin);
  assert.equal((await call(`/api/orders/${o.token}/cancel`, {})).status, 400);
  await call('/api/admin/orders/' + t.id, { status: 'out', riderId: 1 }, admin);
  await call('/api/rider/location', { lat: 19.08, lng: 72.88 }, rider);
  t = await call('/api/orders/' + o.token);
  assert.equal(t.rider.lat, 19.08);
  const seenByRider = await call('/api/rider/orders', null, rider);
  assert.equal(seenByRider.orders.length, 1); assert.equal(JSON.stringify(seenByRider).includes(`"code"`), false);
  const wrong = t.code === '1111' ? '2222' : '1111';
  assert.equal((await call(`/api/rider/orders/${t.id}/deliver`, { code: wrong }, rider)).status, 400);
  assert.equal((await call(`/api/rider/orders/${t.id}/deliver`, { code: t.code }, rider)).status, 200);
  assert.equal((await call(`/api/orders/${o.token}/rate`, { stars: 5, review: 'Fresh' })).status, 200);
  assert.equal((await call(`/api/orders/${o.token}/rate`, { stars: 1 })).status, 400);
  const s = (await call('/api/admin/all', null, admin)).summary;
  assert.deepEqual([s.sales, s.goods, s.rider, s.profit, s.cash], [225, 140, 25, 60, 225]);
  assert.equal((await call('/api/admin/report', null, admin)).days[0].profit, 60);
});
test('online payment is accepted only with a real signature', async () => {
  const o = await order({ method: 'online' });
  assert.equal(seen.at(-1).amount, 22500);
  assert.equal((await call(`/api/orders/${o.token}/pay`, { razorpay_payment_id: 'pay_1', razorpay_signature: 'fake' })).status, 400);
  assert.equal((await call('/api/orders/' + o.token)).payStatus, 'pending');
  const r = await call(`/api/orders/${o.token}/pay`, { razorpay_payment_id: 'pay_1', razorpay_signature: sign(o.pay.order + '|pay_1', SECRET) });
  assert.deepEqual([r.payStatus, r.status], ['paid', 'placed']);
});
test('payment that arrives after cancelling is marked for refund', async () => {
  const before = await stock(admin, 1), o = await order({ method: 'online' });
  await call(`/api/orders/${o.token}/cancel`, {});
  assert.equal(await stock(admin, 1), before);
  const body = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_2', order_id: o.pay.order } } } };
  assert.equal((await call('/api/razorpay/webhook', body, null, { 'x-razorpay-signature': 'bad' })).status, 401);
  assert.equal((await call('/api/razorpay/webhook', body, null, { 'x-razorpay-signature': sign(JSON.stringify(body), HOOK) })).status, 200);
  const t = await call('/api/orders/' + o.token);
  assert.equal(t.payStatus, 'refund_due');
  assert.equal((await call('/api/admin/orders/' + t.id, { refunded: true }, admin)).status, 200);
});
test('stock comes back when Razorpay is down', async () => {
  const before = await stock(admin, 1); rzpDown = true;
  assert.equal((await order({ method: 'online' })).status, 502); rzpDown = false;
  assert.equal(await stock(admin, 1), before);
});
test('bad orders are refused', async () => {
  const before = await stock(admin, 1);
  for (const [bad, why] of [[{ items: [{ id: 1, qty: -5 }] }, 'negative'], [{ items: [{ id: 1, qty: 1.5 }] }, 'fraction'], [{ total: 1 }, 'price tampering'], [{ items: [{ id: 1, qty: 1 }] }, 'below minimum'],
    [{ items: [{ id: 1, qty: 5 }, { id: 1, qty: 5 }] }, 'repeated item'], [{ lat: 28.6, lng: 77.2 }, 'too far'], [{ slot: '2020-01-01 07:00-10:00' }, 'old slot'], [{ phone: '12345' }, 'phone'], [{ items: [{ id: 1, qty: 50 }] }, 'no stock'], [{ items: [] }, 'empty']])
    assert.ok((await order(bad)).status >= 400, why);
  assert.equal(await stock(admin, 1), before);
});
test('pressing the order button twice makes one order', async () => {
  const reqId = crypto.randomUUID(), before = await stock(admin, 2), items = [{ id: 2, qty: 5 }];
  const [a, b] = await Promise.all([order({ reqId, items }), order({ reqId, items })]);
  assert.equal(a.token, b.token); assert.equal(await stock(admin, 2), before - 5);
});
test('two people cannot buy the last pack', async () => {
  const p = (await call('/api/admin/all', null, admin)).products.find((x) => x.id === 9);
  await call('/api/admin/products/9', { ...p, stock: 4, active: true }, admin);
  const r = await Promise.all([1, 2, 3].map(() => order({ items: [{ id: 9, qty: 4 }] })));
  assert.equal(r.filter((x) => x.status === 200).length, 1); assert.equal(await stock(admin, 9), 0);
});
test('coupon works once per number', async () => {
  await call('/api/admin/coupons', { code: 'pehla50', kind: 'pct', value: 50, maxOff: 40, minOrder: 150, once: true, active: true }, admin);
  const items = [{ id: 3, qty: 6 }]; // 180 + 25 - 40
  assert.equal((await call('/api/coupon', { code: 'PEHLA50', subtotal: 180 })).off, 40);
  assert.equal((await order({ items, coupon: 'PEHLA50', total: 165 })).status, 200);
  assert.equal((await order({ items, coupon: 'PEHLA50', total: 165 })).status, 400);
});
test('private pages stay private', async () => {
  for (const u of ['/api/admin/all', '/api/admin/report', '/api/admin/backup']) { assert.equal((await call(u)).status, 401); assert.equal((await call(u, null, rider)).status, 401); assert.equal((await call(u, null, rider.replace('rider_', 'admin_'))).status, 401); }
  assert.equal((await call('/api/admin/rates', { rows: [] }, admin, { origin: 'https://evil.example' })).status, 403);
  for (const u of ['/..%2fserver.js', '/%2e%2e/server.js', '/img/..%2fshop.db', '/.env', '/img/%2e%2e%2fshop.db']) assert.notEqual((await fetch(U + u)).status, 200, u);
  let last; for (let i = 0; i < 10; i++) last = await call('/api/admin/login', { password: 'wrong' });
  assert.equal(last.status, 429);
});
test('waste, rates and backup', async () => {
  const before = await stock(admin, 4);
  await call('/api/admin/wastage', { id: 4, qty: 2 }, admin); await call('/api/admin/rates', { rows: [{ id: 4, price: 28, cost: 20, add: 7 }] }, admin);
  assert.equal(await stock(admin, 4), before + 5);
  assert.equal((await products()).find((p) => p.id === 4).price, 28);
  const f = Buffer.from(await (await fetch(U + '/api/admin/backup', { headers: { cookie: admin } })).arrayBuffer());
  assert.equal(f.subarray(0, 15).toString(), 'SQLite format 3');
});
