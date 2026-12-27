'use strict';
// Runs the whole shop against a pretend Razorpay. Your real data is not touched.
const test = require('node:test'), assert = require('node:assert'), http = require('http'), crypto = require('crypto');
const fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const SECRET = 'test-secret', HOOK = 'test-hook', PORT = 38123, U = `http://localhost:${PORT}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shop-'));
let child, rzp, rzpDown = false, seen = [], refunds = [], refundIs = 'pending';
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
  rzp = http.createServer((q, r) => { let b = ''; q.on('data', (c) => b += c); q.on('end', () => { if (rzpDown) { r.writeHead(500); return r.end(); } if (/refund/.test(q.url)) { refunds.push([q.method, q.headers['x-refund-idempotency'], b]); return r.end(JSON.stringify({ id: 'rfnd_1', status: refundIs })); } const j = JSON.parse(b); seen.push(j); r.end(JSON.stringify({ id: 'order_T' + seen.length })); }); }).listen(38124);
  child = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT, TRUST_PROXY: '1', DATA_DIR: dir, ADMIN_PASSWORD: 'long-test-password', RAZORPAY_KEY_ID: 'k', RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_WEBHOOK_SECRET: HOOK, RAZORPAY_API_BASE: 'http://localhost:38124', SATELLITE_URL: 'http://localhost:38128', GEOCODER_URL: '', PUSH_TEST_ORIGIN: 'http://localhost:38126' }, stdio: ['ignore', 'pipe', 'inherit'] });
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
  assert.equal((await call(`/api/orders/${o.token}/rate`, { stars: 5, review: 'Fresh', items: [{ id: 1, stars: 4 }, { id: 2, stars: 1 }] })).status, 200);
  const rated = await products();
  assert.deepEqual([rated.find((p) => p.id === 1).rating, rated.find((p) => p.id === 2).ratings], [4, 0]); // only items in the order count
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
test('a refund goes out once, and is finished only when Razorpay says so', async () => {
  const o = await order({ method: 'online' }), h = o.pay.order;
  await call(`/api/orders/${o.token}/pay`, { razorpay_payment_id: 'pay_R1', razorpay_signature: sign(h + '|pay_R1', SECRET) });
  const id = (await call('/api/orders/' + o.token)).id;
  assert.equal((await call(`/api/admin/orders/${id}/refund`, {}, admin)).status, 400); // nothing is due yet
  await call('/api/admin/orders/' + id, { status: 'cancelled' }, admin);
  assert.equal((await call(`/api/admin/orders/${id}/refund`, {})).status, 401);
  rzpDown = true; assert.equal((await call(`/api/admin/orders/${id}/refund`, {}, admin)).status, 502); rzpDown = false;
  assert.equal((await call('/api/orders/' + o.token)).payStatus, 'refund_due');
  assert.equal((await call(`/api/admin/orders/${id}/refund`, {}, admin)).done, false);
  assert.equal((await call('/api/orders/' + o.token)).payStatus, 'refunding');
  refundIs = 'processed'; assert.equal((await call(`/api/admin/orders/${id}/refund`, {}, admin)).done, true); // a second press only checks
  assert.deepEqual(refunds.map((r) => r[0]), ['POST', 'GET']); assert.match(refunds[0][1], /^[\w-]{10,}$/); assert.equal(JSON.parse(refunds[0][2]).amount, 22500);
  assert.equal((await call('/api/orders/' + o.token)).payStatus, 'refunded');
  assert.match((await call('/api/admin/activity', null, admin)).rows[0].what, /Refunded order/);
});
test('customer accounts keep orders and addresses, and nobody else sees them', async () => {
  const before = await order(), me = { name: 'Asha', phone: '9876543210', password: 'aloo-gobi-9' }, r = await call('/api/me/signup', me);
  assert.equal(r.status, 200); assert.deepEqual(r.orders, []); // the same number alone does not open old orders
  assert.equal((await call('/api/me/signup', me)).status, 409);
  assert.deepEqual((await call('/api/me/claim', { orders: [before.token] }, r.cookie)).orders, [before.token]);
  const home = { id: 'a1', label: 'Home', name: 'Asha', phone: '9876543210', address: '12 Test Lane, Flat 4', lat: 19.07, lng: 72.87 };
  assert.equal((await call('/api/me/places', { places: [home] }, r.cookie)).status, 200); assert.equal((await call('/api/me/places', { places: [home] })).status, 401);
  const other = await call('/api/me/login', { phone: me.phone, password: me.password }); assert.deepEqual([other.orders.length, other.places[0].id], [1, 'a1']);
  assert.equal((await call('/api/me/login', { phone: me.phone, password: 'wrong-one' })).status, 401);
  const thief = await call('/api/me/signup', { name: 'Other', phone: '9876543219', password: 'long-enough' });
  assert.deepEqual((await call('/api/me/claim', { orders: [before.token] }, thief.cookie)).orders, []); // already belongs to Asha
  const c = (await call('/api/admin/customers', null, admin)).customers.find((x) => x.phone === me.phone), code = (await call(`/api/admin/customers/${c.account}/reset`, {}, admin)).code;
  assert.equal((await call('/api/me', null, other.cookie)).user, null); // a reset logs out every phone
  const back = await call('/api/me/login', { phone: me.phone, password: code }); assert.equal(back.user.reset, true);
  const set = await call('/api/me/profile', { password: 'new-password-1' }, back.cookie); assert.equal(set.user.reset, false);
  assert.equal((await call('/api/me/profile', { old: 'nope', password: 'new-password-2' }, set.cookie)).status, 400);
  assert.equal((await call('/api/me/delete', { password: 'new-password-1' }, set.cookie)).status, 200);
  assert.equal((await call('/api/orders/' + before.token)).total, 225); // the bill stays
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
  assert.equal((await call('/api/shop')).coupons.length, 0); // secret unless you choose to show it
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
test('screens update by themselves', async () => {
  const o = await order({ items: [{ id: 6, qty: 8 }] }), t = await call('/api/orders/' + o.token), stop = new AbortController();
  const r = (await fetch(`${U}/api/orders/${o.token}/live`, { signal: stop.signal })).body.getReader(); await r.read();
  await call('/api/admin/orders/' + t.id, { status: 'packed' }, admin);
  assert.match(Buffer.from((await r.read()).value).toString(), /change/); stop.abort();
  assert.equal((await call('/api/admin/live')).status, 401);
});
test('old orders can be searched, and customers are listed', async () => {
  const r = await call('/api/admin/orders?q=asha', null, admin); assert.ok(r.orders.length > 3); assert.equal(JSON.stringify(r).includes('"code"'), false); assert.equal(JSON.stringify(r).includes('"token"'), false);
  assert.equal((await call('/api/admin/orders?q=' + encodeURIComponent('%'), null, admin)).orders.length, 0); // typed signs are not wildcards
  assert.ok((await call(`/api/admin/orders?before=${r.orders[1].id}`, null, admin)).orders.every((o) => o.id < r.orders[1].id));
  assert.equal((await call('/api/admin/customers', null, admin)).customers[0].phone, '9876543210');
  for (const u of ['/api/admin/orders', '/api/admin/customers']) assert.equal((await call(u, null, rider)).status, 401);
});
test('a full delivery time takes no more orders', async () => {
  const s = (await call('/api/admin/all', null, admin)).settings, slot = (await call('/api/shop')).slots[0];
  await call('/api/admin/settings', { ...s, slotMax: 1 }, admin);
  assert.equal((await order({ slot, items: [{ id: 21, qty: 5 }] })).status, 200);
  const shop = await call('/api/shop'); assert.ok(shop.full.includes(slot)); assert.ok(!shop.slots.includes(slot));
  assert.equal((await call('/api/orders', { reqId: crypto.randomUUID(), name: 'Asha', phone: '9876543210', address: '12 Test Lane, Flat 4', lat: 19.07, lng: 72.87, slot, method: 'cod', items: [{ id: 21, qty: 5 }], total: 200 })).status, 400);
  await call('/api/admin/settings', { ...s, slotMax: 0 }, admin);
});
test('rider can report a problem and the shop can take the order back', async () => {
  const o = await order({ items: [{ id: 22, qty: 2 }] }), id = (await call('/api/orders/' + o.token)).id;
  await call('/api/admin/orders/' + id, { status: 'packed' }, admin); await call('/api/admin/orders/' + id, { status: 'out', riderId: 1 }, admin);
  assert.equal((await call(`/api/rider/orders/${id}/issue`, { reason: 'Address not found' }, rider)).status, 200);
  const mine = async () => (await call('/api/admin/all', null, admin)).orders.find((x) => x.id === id);
  assert.equal((await mine()).issue, 'Address not found');
  assert.equal((await call('/api/admin/orders/' + id, { status: 'packed' }, admin)).status, 200);
  assert.equal((await mine()).rider_id, null); assert.equal((await call('/api/rider/orders', null, rider)).orders.some((x) => x.id === id), false);
  await call('/api/admin/orders/' + id, { status: 'out', riderId: 1 }, admin); assert.equal((await mine()).issue, '');
  const t = await call('/api/orders/' + o.token); assert.ok(t.packed && t.out && !t.delivered);
});
test('stock and hiding from the item list', async () => {
  assert.equal((await call('/api/admin/products/23/quick', { stock: 9 }, admin)).status, 200); assert.equal(await stock(admin, 23), 9);
  await call('/api/admin/products/23/quick', { active: false }, admin); assert.equal((await products()).some((p) => p.id === 23), false);
  assert.equal((await call('/api/admin/products/23/quick', { stock: -1 }, admin)).status, 400);
});
test('banners and the announcement reach the shop at once', async () => {
  const s = (await call('/api/admin/all', null, admin)).settings, b = { title: 'Fresh mangoes', text: 'Today only', color: 'green', link: '#cat/Fruits', library: 'mango', active: true };
  await call('/api/shop'); // fills the saved copy, which must be thrown away on a change
  assert.equal((await call('/api/admin/settings', { ...s, notice: 'Closed on Sunday' }, admin)).status, 200);
  assert.equal((await call('/api/admin/banners', b, admin)).status, 200);
  let shop = await call('/api/shop');
  assert.deepEqual([shop.notice, shop.banners[0].title, shop.banners[0].img], ['Closed on Sunday', 'Fresh mangoes', 'p/mango.webp']);
  assert.equal((await call('/api/admin/banners', { ...b, link: 'https://bad.example' }, admin)).status, 400);
  assert.equal((await call('/api/admin/banners', b)).status, 401);
  await call('/api/admin/banners/' + shop.banners[0].id, { remove: true }, admin);
  assert.equal((await call('/api/shop')).banners.length, 0);
});

test('the Nanded map, its search and its place names work without any outside service', async () => {
  const t = await fetch(U + '/tiles/14/11711/7307.pbf'); assert.equal(t.status, 200); assert.equal(t.headers.get('content-type'), 'application/x-protobuf'); assert.ok((await t.arrayBuffer()).byteLength > 5000);
  assert.equal((await fetch(U + '/tiles/14/1/1.pbf')).status, 204);
  const find = async (q) => (await call('/api/city-search/' + encodeURIComponent(q))).places.map((p) => p.name);
  assert.equal((await find('shree nagar'))[0], 'Shri Nagar'); assert.match((await find('hazur sahib'))[0], /Hazur Sahib/); assert.match((await find('रेल्वे'))[0], /Railway Station/); assert.deepEqual(await find('zzqq'), []);
  const p = await call('/api/place/19.1491,77.3156'); assert.equal(p.inside, true); assert.match(p.near, /Hazur Sahib/);
  assert.equal((await call('/api/place/18.52,73.85')).inside, false);
});
test('places are found in four languages, with spelling mistakes, by type, near a point and by PIN code', async () => {
  const get = (q, at = '') => call('/api/city-search/' + encodeURIComponent(q) + at), first = async (q) => (await get(q)).places[0];
  for (const q of ['Shree Nagar', 'shrinagar', 'srinagr', 'श्रीनगर']) assert.equal((await first(q)).name, 'Shri Nagar', q);
  for (const [q, kind] of [['Masjid', 'mosque'], ['مسجد ناندیڑ', 'mosque'], ['मंदिर', 'temple'], ['गुरुद्वारा नांदेड', 'gurudwara'], ['church', 'church'], ['बुद्ध विहार', 'vihara'], ['ہسپتال', 'hospital'], ['sabzi mandi', 'vegmarket'], ['फंक्शन हॉल', 'hall'], ['bus stop', 'bus']]) { const r = await get(q); assert.equal(r.type, kind, q); assert.ok(r.places.length && r.places.every((p) => p.kind === kind), q); }
  const near = (await get('Masjid near my location', '/19.17605,77.3046')).places; assert.ok(near.length > 5 && near.every((p, i) => !i || p.m >= near[i - 1].m)); assert.equal((await get('hospital near me')).needPlace, true); assert.equal((await get('My locality', '/19.17605,77.3046')).here, true);
  assert.equal((await get('hospital shri nagar')).around, 'Shri Nagar'); assert.ok((await get('431601')).places.some((p) => p.name === 'Vazirabad'));
  for (const q of ['MK Function Hall', 'M K Function Hall', 'mk function hall nanded']) { const r = await get(q); assert.deepEqual([r.places, r.missing], [[], true], q); assert.ok(r.more.every((p) => p.kind === 'hall')); } // not in the data, so it is never guessed
  const p = await first('Golden Function Hall'); for (const k of ['id', 'name', 'alt', 'kind', 'address', 'pin', 'lat', 'lng', 'source', 'status', 'updated']) assert.ok(k in p, k); assert.equal(p.status, 'unverified'); assert.equal((await call('/api/places/one/' + p.id)).name, p.name);
  const box = await call('/api/places/box/77.30,19.15,77.32,19.17/hospital,mosque'); assert.ok(box.features.length > 5 && box.features.every((f) => /hospital|mosque/.test(f.properties.kind) && f.geometry.coordinates[0] <= 77.32)); assert.equal((await call('/api/places/box/70,19.15,77.32,19.17/hospital')).status, 400);
});
test('a customer adds or corrects a place, and only the shop can put it on the map, close it or bring it back', async () => {
  const tip = { what: 'add', name: 'Zed Function Hall', kind: 'hall', lat: 19.1621, lng: 77.3122, note: 'Next to the tank' }, find = async (q) => (await call('/api/city-search/' + q)).places;
  assert.equal((await call('/api/places/tip', { ...tip, lat: 18.5 })).status, 400); assert.equal((await call('/api/places/tip', { ...tip, pin: '12' })).status, 400); assert.equal((await call('/api/places/tip', { ...tip, kind: 'x' })).status, 400); assert.equal((await call('/api/places/tip', { ...tip, what: 'fix', id: 'nothing' })).status, 404);
  assert.equal((await call('/api/places/tip', tip)).ok, true); assert.deepEqual(await find('zed hall'), []); assert.equal((await call('/api/admin/places')).status, 401);
  let all = await call('/api/admin/places', null, admin); const t = all.tips.at(-1); assert.equal(t.name, tip.name); assert.equal((await call('/api/admin/place-tips/' + t.id, { ...tip, do: 'verified' })).status, 401);
  await call('/api/admin/place-tips/' + t.id, { ...tip, alt: 'Zed Banquet, Zed Lawn', do: 'community' }, admin); let p = (await find('zed banquet'))[0]; assert.deepEqual([p.name, p.status, p.source, p.lat], [tip.name, 'community', 'Customer', tip.lat]); assert.equal((await call('/api/admin/place-tips/' + t.id, { do: 'no' }, admin)).status, 404);
  await call('/api/admin/places', { ...p, alt: '', id: p.id, status: 'verified' }, admin); assert.equal((await find('zed hall'))[0].status, 'verified'); await call('/api/admin/places/close', { id: p.id }, admin); assert.deepEqual(await find('zed hall'), []);
  const g = (await find('golden function hall'))[0]; await call('/api/admin/places', { ...g, alt: '', name: 'Golden Palace Hall', status: 'verified' }, admin); assert.deepEqual((await find('golden palace')).map((x) => [x.name, x.status]), [['Golden Palace Hall', 'verified']]); assert.ok((await call('/api/map-names')).hide.includes('Golden Function Hall'));
  await call('/api/admin/places/close', { id: (await find('golden palace'))[0].id }, admin); assert.ok(!(await find('golden palace hall')).some((x) => /Golden/.test(x.name) && x.kind === 'hall')); all = await call('/api/admin/places', null, admin); assert.equal(all.closed.length, 1);
  await call('/api/admin/places/open/' + all.closed[0].id, {}, admin); assert.equal((await find('golden function hall'))[0].name, 'Golden Function Hall');
});
test('alerts reach the right device, sealed so only that browser can read them', async () => {
  const got = [], box = http.createServer((q, r) => { const c = []; q.on('data', (x) => c.push(x)); q.on('end', () => { got.push({ url: q.url, auth: q.headers.authorization, body: Buffer.concat(c) }); r.writeHead(q.url === '/gone' ? 410 : 201); r.end(); }); }).listen(38126);
  const device = (url) => { const e = crypto.createECDH('prime256v1'), pub = e.generateKeys(), auth = crypto.randomBytes(16); return { e, pub, auth, sub: { endpoint: 'http://localhost:38126' + url, keys: { p256dh: pub.toString('base64url'), auth: auth.toString('base64url') } } }; };
  const open = (d, b) => { // what the browser does, following RFC 8291
    const salt = b.subarray(0, 16), n = b[20], from = b.subarray(21, 21 + n), h = (k, s, i, l) => Buffer.from(crypto.hkdfSync('sha256', k, s, i, l));
    const ikm = h(d.e.computeSecret(from), d.auth, Buffer.concat([Buffer.from('WebPush: info\0'), d.pub, from]), 32), c = crypto.createDecipheriv('aes-128-gcm', h(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), h(ikm, salt, 'Content-Encoding: nonce\0', 12)), body = b.subarray(21 + n);
    c.setAuthTag(body.subarray(-16)); const t = Buffer.concat([c.update(body.subarray(0, -16)), c.final()]); assert.equal(t.at(-1), 2); return JSON.parse(t.subarray(0, -1));
  };
  const until = async (f) => { for (let i = 0; i < 60 && !f(); i++) await new Promise((k) => setTimeout(k, 50)); assert.ok(f()); };
  const shop = device('/shop'), cust = device('/cust'), gone = device('/gone'), key = (await call('/api/push-key')).key;
  assert.equal((await call('/api/admin/push', shop.sub)).status, 401); // only the shop hears about all orders
  assert.equal((await call('/api/admin/push', shop.sub, admin)).status, 200); assert.equal((await call('/api/admin/push', gone.sub, admin)).status, 200);
  for (const bad of ['http://127.0.0.1:3000/x', 'https://evil.example/fcm.googleapis.com/abc', 'https://fcm.googleapis.com.evil.example/aa']) assert.equal((await call('/api/push', { ...cust.sub, endpoint: bad, orders: [] })).status, 400);
  const o = await order({ items: [{ id: 2, qty: 5 }] }), id = (await call('/api/orders/' + o.token)).id; await call('/api/push', { ...cust.sub, orders: [o.token, 'not-a-real-order'] });
  await until(() => got.some((x) => x.url === '/shop')); const m = open(shop, got.find((x) => x.url === '/shop').body); assert.match(m.title, new RegExp(`New order ${id}`)); assert.equal(m.url, '/admin#orders');
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(got[0].auth); assert.equal(k, key); const [a, b, s] = jwt.split('.'), raw = Buffer.from(k, 'base64url');
  assert.ok(crypto.verify('sha256', Buffer.from(`${a}.${b}`), { key: crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));
  await call('/api/admin/orders/' + id, { status: 'packed' }, admin);
  await until(() => got.some((x) => x.url === '/cust')); assert.equal(open(cust, got.find((x) => x.url === '/cust').body).title, 'Your order is packed');
  assert.deepEqual((await call('/api/notes', { orders: [o.token] })).notes.map((n) => n.kind), ['packed', 'placed']); assert.deepEqual((await call('/api/notes', { orders: ['x'] })).notes, []);
  const n = got.filter((x) => x.url === '/gone').length; assert.equal(n, 1); await call('/api/admin/orders/' + id, { status: 'cancelled' }, admin); await call('/api/push', { endpoint: cust.sub.endpoint, stop: true });
  await order({ items: [{ id: 2, qty: 5 }] }); await until(() => got.filter((x) => x.url === '/shop').length > 1); assert.equal(got.filter((x) => x.url === '/gone').length, 1); // a device that said stop is forgotten
  box.close();
});
test('a weekly basket can be made, skipped, paused, changed and stopped, only by its owner', async () => {
  const s = await call('/api/shop'), body = { name: 'Asha', phone: '9000000001', address: '12 Test Lane, Flat 4', lat: 19.07, lng: 72.87, items: [{ id: 1, qty: 5 }, { id: 2, qty: 3 }], day: 3, slot: s.times[0], every: 1, note: '' };
  for (const bad of [{ day: 7 }, { every: 3 }, { items: [] }, { items: [{ id: 1, qty: 1 }] }, { items: [{ id: 1, qty: 5 }, { id: 1, qty: 5 }] }, { slot: '01:00-02:00' }, { lat: 20 }, { phone: '12' }]) assert.equal((await call('/api/weekly', { ...body, ...bad })).status, 400, JSON.stringify(bad));
  const w = await call('/api/weekly', body), days = (d) => Math.round((new Date(d + 'T12:00') - new Date(w.next + 'T12:00')) / 864e5); assert.equal(w.status, 'on'); assert.equal(new Date(w.next + 'T12:00').getDay(), 3); assert.ok(w.madeAt > Date.now());
  const act = (b) => call('/api/weekly/' + w.token, b); assert.equal(days((await act({ do: 'skip' })).next), 7);
  assert.equal((await act({ do: 'pause' })).status, 'paused'); assert.equal((await act({ do: 'skip' })).status, 400); assert.equal((await act({ do: 'resume' })).status, 'on');
  const c = await act({ ...body, do: 'change', day: 5, every: 2, items: [{ id: 2, qty: 9 }] }); assert.deepEqual([c.day, c.every, c.items], [5, 2, [{ id: 2, qty: 9 }]]);
  assert.equal((await call('/api/weekly/' + 'x'.repeat(24))).status, 404);
  assert.equal((await call('/api/weekly', body)).status, 'on'); assert.equal((await call('/api/weekly', body)).status, 'on'); assert.equal((await call('/api/weekly', body)).status, 400); // 3 for each number
  const seenBy = await call('/api/admin/all', null, admin), mine = seenBy.weekly.find((x) => x.items[0].qty === 9); assert.equal(seenBy.weekly.length, 3); assert.equal(JSON.stringify(seenBy.weekly).includes(w.token), false);
  assert.equal((await call('/api/admin/weekly/' + mine.id, { do: 'pause' })).status, 401); await call('/api/admin/weekly/' + mine.id, { do: 'pause' }, admin);
  assert.match((await call('/api/notes', { orders: [], weekly: [w.token] })).notes[0].title, /paused your weekly basket/); assert.deepEqual((await call('/api/notes', { orders: [], weekly: ['no'] })).notes, []);
  assert.equal((await act({ do: 'stop' })).status, 'ended'); assert.equal((await act({ do: 'resume' })).status, 400);
});
test('the weekly order is made once, the reminder comes the day before, and a version 4 shop is upgraded', async () => {
  const { DatabaseSync } = require('node:sqlite'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'week-')), V = 'http://localhost:38127', off = 12 - new Date().getUTCHours(), TZ = `Etc/GMT${off > 0 ? '-' : '+'}${Math.abs(off)}`; // a time zone where it is noon now
  const run = async (f) => { const c = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, TZ, PORT: 38127, DATA_DIR: d, ADMIN_PASSWORD: 'long-test-password' }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((ok) => c.stdout.on('data', (x) => String(x).includes('Shop:') && ok())); try { return await f(); } finally { await new Promise((ok) => { c.on('exit', ok); c.kill(); }); } };
  const req = async (u, b, cookie) => { const r = await fetch(V + u, { method: b ? 'POST' : 'GET', headers: { ...(b ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: b && JSON.stringify(b) }); return { cookie: r.headers.get('set-cookie')?.split(';')[0], ...(await r.json()) }; };
  const edit = (f) => { const db = new DatabaseSync(path.join(d, 'shop.db')); try { return f(db); } finally { db.close(); } }, dayAt = (n) => new Date(Date.now() + off * 36e5 + n * 864e5).toISOString().slice(0, 10);
  await run(async () => { const a = (await req('/api/admin/login', { password: 'long-test-password' })).cookie, s = (await req('/api/admin/all', null, a)).settings; await req('/api/admin/settings', { ...s, slots: '23:58-23:59', leadMinutes: 0 }, a); await req('/api/orders', { reqId: crypto.randomUUID(), name: 'Old', phone: '9876543210', address: '12 Test Lane, Flat 4', lat: 19.1, lng: 77.3, slot: (await req('/api/shop')).slots[0], method: 'cod', items: [{ id: 1, qty: 20 }], total: (await req('/api/shop')).products.find((p) => p.id === 1).price * 20 }); });
  const had = edit((db) => { db.exec('DROP INDEX weekly_next; DROP INDEX weekly_phone; ALTER TABLE orders DROP COLUMN weekly_id; DROP TABLE weekly; DROP TABLE map_names; DROP TABLE rivals; DROP TABLE gullak; DROP TABLE issues; ALTER TABLE orders DROP COLUMN gullak; DROP INDEX orders_gali; ALTER TABLE orders DROP COLUMN gali_id; DROP TABLE galis; DROP TABLE stories; PRAGMA user_version=4'); return db.prepare('SELECT COUNT(*) n FROM orders').get().n; }); assert.equal(had, 1);
  const T = await run(async () => { const mk = async (phone, items) => (await req('/api/weekly', { name: 'Asha', phone, address: '12 Test Lane, Flat 4', lat: 19.1, lng: 77.3, items, day: 1, slot: '23:58-23:59', every: 1 })).token; return [await mk('9000000001', [{ id: 1, qty: 10 }]), await mk('9000000002', [{ id: 2, qty: 10 }]), await mk('9000000003', [{ id: 3, qty: 10 }])]; });
  assert.ok(fs.existsSync(path.join(d, 'before-v5.db'))); assert.ok(T.every(Boolean));
  edit((db) => { db.prepare('UPDATE weekly SET next=? WHERE id<>2').run(dayAt(0)); db.prepare('UPDATE weekly SET next=? WHERE id=2').run(dayAt(1)); db.exec('UPDATE products SET stock=2 WHERE id=3; UPDATE products SET stock=15 WHERE id=1'); });
  const look = () => run(async () => { const w = []; for (const t of T) w.push(await req('/api/weekly/' + t)); return { w, notes: await Promise.all(T.map(async (t) => (await req('/api/notes', { orders: [], weekly: [t] })).notes.map((n) => n.title))), stock: (await req('/api/shop')).products.find((p) => p.id === 1).stock, order: w[0].orders[0] && await req('/api/orders/' + w[0].orders[0]) }; });
  for (let i = 0; i < 2; i++) { // a restart must not make a second order
    const r = await look(); assert.deepEqual(r.w.map((x) => x.orders.length), [1, 0, 0]); assert.equal(r.w[0].next, dayAt(7)); assert.equal(r.w[1].next, dayAt(1)); assert.equal(r.w[2].next, dayAt(7)); assert.equal(r.stock, 5); assert.equal(r.order.status, 'placed');
    assert.equal(r.notes[0].filter((x) => x === 'Your weekly basket is ordered').length, 1); assert.equal(r.notes[1].filter((x) => x === 'Your weekly basket comes tomorrow').length, 1); assert.equal(r.notes[2].filter((x) => /^No weekly basket on/.test(x)).length, 1);
  }
  fs.rmSync(d, { recursive: true, force: true });
});
test('the shop can add its own gali names, and satellite photos never show the key', async () => {
  const n = { name: 'Zebra gali', hi: 'झेब्रा गल्ली', kind: 'gali', lat: 19.1601, lng: 77.3101 }; assert.equal((await call('/api/admin/map-names', n)).status, 401);
  assert.equal((await call('/api/admin/map-names', { ...n, lat: 18 }, admin)).status, 400); assert.equal((await call('/api/admin/map-names', { ...n, kind: 'x' }, admin)).status, 400); assert.equal((await call('/api/admin/map-names', n, admin)).ok, true);
  assert.equal((await call('/api/city-search/zebra')).places[0].name, 'Zebra gali'); const f = (await call('/api/map-names')).features; assert.equal(f.length, 1); assert.match((await call('/api/place/19.1601,77.3101')).near + JSON.stringify(await call('/api/place/19.1601,77.3101')), /Zebra gali/);
  const a = await call('/api/around/19.1491,77.3156'); assert.equal(a.inside, true); assert.ok(a.near.length > 3 && a.near[0].m <= a.near.at(-1).m); assert.equal((await call('/api/around/18.52,73.85')).inside, false);
  await call(`/api/admin/map-names/${f[0].properties.id}`, { remove: true }, admin); assert.deepEqual((await call('/api/city-search/zebra')).places, []);
  const asked = [], esri = http.createServer((q, r) => { asked.push(q.url); r.writeHead(200, { 'Content-Type': 'image/jpeg' }); r.end('jpg'); }).listen(38128);
  assert.equal((await fetch(U + '/sat/14/11711/7307')).status, 404); const s = (await call('/api/admin/all', null, admin)).settings; await call('/api/admin/settings', { ...s, satKey: 'my-secret-key' }, admin);
  const shop = await call('/api/shop'); assert.equal(shop.sat, true); assert.equal(JSON.stringify(shop).includes('my-secret-key'), false);
  const p = await fetch(U + '/sat/14/11711/7307'); assert.equal(p.status, 200); assert.equal(await p.text(), 'jpg'); assert.deepEqual(asked, ['/tile/14/7307/11711?token=my-secret-key']);
  assert.equal((await fetch(U + '/sat/14/1/1')).status, 204); assert.equal(asked.length, 1); await call('/api/admin/settings', { ...s, satKey: '' }, admin); esri.close();
});
test('prices in other apps are compared by the same pack size, and hide when they are old', async () => {
  const set = (rows, app = 'Blinkit', who = admin) => call('/api/admin/rivals', { app, rows }, who), seen = async (id) => (await products()).find((p) => p.id === id).rivals;
  assert.equal((await set([{ id: 1, price: 30, size: 0.5 }], 'Blinkit', null)).status, 401); assert.equal((await set([{ id: 1, price: 30, size: 0.5 }], 'Evil')).status, 400); assert.equal((await set([{ id: 1, price: 30, size: 0 }])).status, 400); assert.equal((await set([{ id: 9999, price: 30, size: 1 }])).status, 404);
  await set([{ id: 1, price: 60, size: 1 }]); let r = await seen(1); assert.deepEqual([r[0].app, r[0].price, r[0].raw], ['Blinkit', 30, 60]); // 1 kg for 60 is 30 for our half kilo
  // what the other app adds to a bill: only the shop can type it, and customers see it
  const fee = (b, who = admin) => call('/api/admin/rival-fees', b, who), shown = async () => (await call('/api/shop')).rivalFees;
  assert.equal((await fee({ app: 'Blinkit', fee: 25, above: 299, extra: 9 }, '')).status, 401);
  assert.equal((await fee({ app: 'Other', fee: 25, above: 299, extra: 9 })).status, 400);
  assert.equal((await fee({ app: 'Blinkit', fee: -5, above: 299, extra: 9 })).status, 400);
  assert.equal((await fee({ app: 'Blinkit', fee: 25, above: 299, extra: 9 })).status, 200);
  assert.equal((await shown()).Blinkit.extra, 9);
  await fee({ app: 'Blinkit', remove: true }); assert.deepEqual(await shown(), {});
  const { DatabaseSync } = require('node:sqlite'), db = new DatabaseSync(path.join(dir, 'shop.db')); db.prepare('UPDATE rivals SET at=?').run(Date.now() - 37 * 36e5); db.close();
  await call('/api/admin/products/1/quick', { stock: await stock(admin, 1) }, admin); assert.equal(await seen(1), undefined);
  await set([{ id: 1, price: 60, size: 1 }]); await set([{ id: 1, price: 0 }]); assert.equal(await seen(1), undefined);
});
test('the shop can hide a calendar day and add its own, and nobody else can', async () => {
  const day = (b, who = admin) => call('/api/admin/days', b, who), seen = async () => (await call('/api/shop')).days, soon = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
  assert.deepEqual(await seen(), { off: [], own: [] });
  assert.equal((await day({ key: '2027-01-03 ekadashi', on: false }, null)).status, 401);
  for (const bad of [{ key: '<b>', on: false }, { d: '2027-02-31', name: 'Mela', text: 'Fresh sabzi' }, { d: '2020-01-01', name: 'Mela', text: 'Fresh sabzi' }, { d: soon, name: '', text: 'Fresh sabzi' }]) assert.equal((await day(bad)).status, 400);
  await day({ key: '2027-01-03 ekadashi', on: false }); await day({ key: '2027-01-03 ekadashi', on: false }); assert.deepEqual((await seen()).off, ['2027-01-03 ekadashi']);
  await day({ key: '2027-01-03 ekadashi', on: true }); assert.deepEqual((await seen()).off, []);
  await day({ d: soon, name: 'Shop birthday', text: 'Fresh methi from Ardhapur', items: ['Tomato', 'Not a sabzi'] });
  const [own] = (await seen()).own; assert.deepEqual([own.d, own.name, own.items], [soon, 'Shop birthday', ['Tomato']]);
  await call('/api/admin/settings', (await call('/api/admin/all', null, admin)).settings, admin); assert.equal((await seen()).own.length, 1); // saving settings keeps the days
  await day({ remove: own.id }); assert.deepEqual((await seen()).own, []);
});
test('every recipe and calendar day uses real items and recipes', async () => {
  const names = new Set((await call('/api/admin/all', null, admin)).products.filter((p) => p.id < 28).map((p) => p.name)), read = (f) => fs.readFileSync(path.join(__dirname, '../public', f), 'utf8');
  const { RECIPES, GYAN, EVENTS, DATES, panchang } = new Function(read('customer/recipes.js') + read('shared/calendar.js') + ';return { RECIPES, GYAN, EVENTS, DATES, panchang }')(), ids = new Set(RECIPES.map((r) => r.id));
  for (const r of RECIPES) { for (const x of r.need) assert.ok(names.has(x.n), `${r.id}: ${x.n}`); assert.ok(fs.existsSync(path.join(__dirname, '../public/photos', r.pic + '.webp')), r.pic); for (const k of ['k', 'f']) assert.ok(fs.existsSync(path.join(__dirname, `../public/art/${k}-${r.cut}.webp`)), r.cut); assert.ok(r.steps.length > 1 && r.steps.every((s) => s.m > 0)); }
  for (const n of names) assert.equal(GYAN[n]?.length, 4, n);
  for (const x of DATES) { const e = EVENTS[x.id]; assert.ok(e, x.id); e.buy.forEach((n) => assert.ok(names.has(n), n)); e.do.forEach((i) => assert.ok(ids.has(i), i)); if (x.id === 'ekadashi') assert.ok([10, 11, 12].includes((panchang(x.d).t - 1) % 15 + 1), x.d); } // lists differ by a day at times
});
test('people hear when an item they saved gets cheaper, but not for small changes', async () => {
  const p = (await call('/api/admin/all', null, admin)).products.find((x) => x.id === 5), rate = (price) => call('/api/admin/rates', { rows: [{ id: 5, price, cost: p.cost }] }, admin), notes = async (favs) => (await call('/api/notes', { orders: [], favs })).notes;
  await rate(100); await rate(97); await new Promise((k) => setTimeout(k, 60)); assert.equal((await notes([5])).length, 0);
  await rate(80); await new Promise((k) => setTimeout(k, 60)); const n = await notes([5]); assert.equal(n.length, 1); assert.match(n[0].title, /₹80/); assert.deepEqual(await notes([6, 'x', 5.5]), []);
  await rate(50); await new Promise((k) => setTimeout(k, 60)); assert.equal((await notes([5])).length, 1); await rate(p.price);
});
test('Gullak: earned on delivery, spent once, returned on cancel, and only its owner can use it', async () => {
  const s = (await call('/api/admin/all', null, admin)).settings; await call('/api/admin/settings', { ...s, gullakPct: 10 }, admin);
  const me = (await call('/api/me/signup', { name: 'Gauri', phone: '9000000077', password: 'gullak-pass' })).cookie, shop = await call('/api/shop'), pot = async () => (await call('/api/me', null, me)).gullak.balance;
  const qty = Math.ceil(shop.minOrder / shop.products.find((p) => p.id === 3).price), sub = qty * shop.products.find((p) => p.id === 3).price, full = sub + (sub >= shop.freeAbove ? 0 : shop.fee);
  const buy = (extra = {}, cookie = me) => call('/api/orders', { reqId: crypto.randomUUID(), name: 'Gauri', phone: '9000000077', address: '12 Test Lane, Flat 4', lat: 19.07, lng: 72.87, slot: shop.slots.at(-1), method: 'cod', items: [{ id: 3, qty }], total: full - (extra.gullak || 0), ...extra }, cookie, { 'x-forwarded-for': '10.1.1.1' }); // its own address, so the order limit of the other tests does not count
  const bring = async (o) => { assert.ok(o.token, JSON.stringify(o)); const t = await call('/api/orders/' + o.token); await call('/api/admin/orders/' + t.id, { status: 'packed' }, admin); const sent = await call('/api/admin/orders/' + t.id, { status: 'out', riderId: 1 }, admin); assert.equal(sent.status, 200, JSON.stringify(sent)); assert.equal((await call(`/api/rider/orders/${t.id}/deliver`, { code: t.code }, rider)).status, 200); return call('/api/orders/' + o.token); };
  assert.equal((await buy({ gullak: 5 })).status, 409); const o = await buy(), done = await bring(o), got = Math.floor(full / 10); assert.equal(done.earned, got); assert.equal(await pot(), got);
  assert.equal((await buy({ gullak: got }, null)).status, 400); assert.equal((await buy({ gullak: got + 1 })).status, 409); assert.equal((await buy({ gullak: -5 })).status, 400);
  const two = await Promise.all([buy({ gullak: got }), buy({ gullak: got })]); assert.deepEqual(two.map((x) => x.status).sort(), [200, 409]); assert.equal(await pot(), 0);
  const t = two.find((x) => x.token).token; assert.equal((await call('/api/orders/' + t)).total, full - got); await call(`/api/orders/${t}/cancel`, {}); assert.equal(await pot(), got); assert.equal((await call(`/api/orders/${t}/cancel`, {})).status, 400); assert.equal(await pot(), got);
  // something was not fresh
  assert.equal((await call(`/api/orders/${o.token}/issue`, { items: [1] })).status, 400); const r = await call(`/api/orders/${o.token}/issue`, { items: [3], what: 'Soft' }); assert.deepEqual([r.issue.status, r.reportUntil], ['open', 0]); assert.equal((await call(`/api/orders/${o.token}/issue`, { items: [3] })).status, 400);
  const x = (await call('/api/admin/all', null, admin)).issues[0]; assert.equal(x.most, sub); const say = (b, c = admin) => call('/api/admin/issues/' + x.order_id, b, c);
  assert.equal((await say({ do: 'credit', amount: 5 }, null)).status, 401); assert.equal((await say({ do: 'credit', amount: sub + 1 })).status, 400); assert.equal((await say({ do: 'credit', amount: 20 })).status, 200); assert.equal((await say({ do: 'credit', amount: 20 })).status, 409); assert.equal(await pot(), got + 20);
  const guest = await bring(await buy({}, null)); assert.equal(guest.earned, 0); await call('/api/admin/settings', { ...s, gullakPct: 0 }, admin);
});
test('Gali order: delivery gets free for every home when enough different homes join, and never before', async () => {
  const s = (await call('/api/admin/all', null, admin)).settings, shop = await call('/api/shop'), slot = shop.slots.at(-1), at = { lat: 19.07, lng: 72.87 }, h = (n) => ({ 'x-forwarded-for': '10.2.2.' + n });
  const start = (b = {}) => call('/api/gali', { name: 'Meena Rao', place: 'Shanti Apartments', slot, ...at, ...b }, null, h(1)); assert.equal((await start()).status, 400); // off until the shop turns it on
  assert.equal((await call('/api/admin/settings', { ...s, galiMin: 1 }, admin)).status, 400); await call('/api/admin/settings', { ...s, galiMin: 3 }, admin);
  assert.equal((await start({ lat: 20 })).status, 400); assert.equal((await start({ slot: '2020-01-01 07:00-10:00' })).status, 400); const g = await start(); assert.match(g.code, /^[A-Z2-9]{6}$/); assert.equal(g.by, 'Meena');
  const price = shop.products.find((p) => p.id === 3).price, qty = Math.ceil(shop.minOrder / price), sub = price * qty; assert.ok(sub < shop.freeAbove);
  const join = (n, phone, fee, extra = {}) => call('/api/orders', { reqId: crypto.randomUUID(), name: 'Home ' + n, phone, address: n + '0' + n + ', Shanti Apartments', ...at, slot, method: 'cod', gali: g.code, items: [{ id: 3, qty }], total: sub + fee, ...extra }, null, h(n));
  assert.equal((await join(1, '9000000101', 0)).status, 409); assert.equal((await join(1, '9000000101', shop.fee, { lat: 19.08 })).status, 400); assert.equal((await join(1, '9000000101', shop.fee, { method: 'online' })).status, 400); assert.equal((await join(1, '9000000101', shop.fee, { gali: 'ZZZZZZ' })).status, 404);
  const a = await join(1, '9000000101', shop.fee), same = await join(1, '9000000101', shop.fee), b = await join(2, '9000000102', shop.fee); assert.ok(a.token && same.token && b.token);
  let i = await call('/api/gali/' + g.code.toLowerCase()); assert.deepEqual([i.count, i.free, i.need], [2, false, 3]); assert.equal(JSON.stringify(i).includes('90000001'), false); // neighbours never see numbers
  assert.equal((await call('/api/orders/' + a.token)).total, sub + shop.fee); await call(`/api/orders/${b.token}/cancel`, {}); assert.equal((await join(3, '9000000103', 0)).status, 409);
  const c = await join(3, '9000000103', shop.fee), d = await join(4, '9000000104', 0); assert.ok(d.token, JSON.stringify(d));
  for (const t of [a, same, c, d]) { const o = await call('/api/orders/' + t.token); assert.deepEqual([o.total, o.delivery, o.gali.free, o.gali.count], [sub, 0, true, 3]); }
  assert.ok((await call('/api/notes', { orders: [a.token] })).notes.some((n) => n.title === 'Delivery is free now!')); for (const t of [a, same, c, d]) await call(`/api/orders/${t.token}/cancel`, {}); await call('/api/admin/settings', s, admin);
});
test("today's photos hide after a day, and the Sabzi card pays once when it is full", async () => {
  const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(40)]).toString('base64'), put = (b, who = admin) => call('/api/admin/stories', b, who);
  assert.equal((await put({ photo: jpg }, null)).status, 401); assert.equal((await put({ photo: 'x' })).status, 400); assert.equal((await put({ photo: jpg, product: 9999 })).status, 404); await put({ photo: jpg, text: 'Fresh today', product: 1 });
  const st = (await call('/api/shop')).stories; assert.deepEqual([st.length, st[0].text, st[0].product], [1, 'Fresh today', 1]); assert.equal((await fetch(U + '/img/' + st[0].img)).status, 200);
  const { DatabaseSync } = require('node:sqlite'), old = () => { const db = new DatabaseSync(path.join(dir, 'shop.db')); db.prepare('UPDATE stories SET at=?').run(Date.now() - 25 * 36e5); db.close(); };
  old(); await call('/api/admin/products/1/quick', { stock: await stock(admin, 1) }, admin); assert.equal((await call('/api/shop')).stories.length, 0); assert.equal((await call(`/api/admin/stories/${st[0].id}`, { remove: true }, admin)).ok, true); assert.equal((await fetch(U + '/img/' + st[0].img)).status, 404);
  const s = (await call('/api/admin/all', null, admin)).settings; assert.equal((await call('/api/admin/settings', { ...s, stampEvery: 2 }, admin)).status, 400); await call('/api/admin/settings', { ...s, stampEvery: 2, stampGift: 40 }, admin);
  const me = (await call('/api/me/signup', { name: 'Kavya', phone: '9000000088', password: 'stamp-pass' })).cookie, shop = await call('/api/shop'), price = shop.products.find((p) => p.id === 3).price, qty = Math.ceil(shop.minOrder / price), got = [];
  for (let i = 0; i < 3; i++) {
    const o = await call('/api/orders', { reqId: crypto.randomUUID(), name: 'Kavya', phone: '9000000088', address: '12 Test Lane, Flat 4', lat: 19.07, lng: 72.87, slot: shop.slots.at(-1), method: 'cod', items: [{ id: 3, qty }], total: price * qty + shop.fee }, me, { 'x-forwarded-for': '10.3.3.1' }), t = await call('/api/orders/' + o.token);
    await call('/api/admin/orders/' + t.id, { status: 'packed' }, admin); await call('/api/admin/orders/' + t.id, { status: 'out', riderId: 1 }, admin); await call(`/api/rider/orders/${t.id}/deliver`, { code: t.code }, rider); const m = await call('/api/me', null, me); got.push([m.stamps, m.gullak.balance]);
  }
  assert.deepEqual(got, [[1, 0], [2, 40], [3, 40]]); await call('/api/admin/settings', s, admin);
});
test('files are compressed, remembered by the phone, and backed up daily', async () => {
  const r = await fetch(U + '/customer/app.js', { headers: { 'accept-encoding': 'gzip' } }); assert.equal(r.headers.get('content-encoding'), 'gzip'); assert.match(await r.text(), /use strict/);
  assert.equal((await fetch(U + '/customer/app.js', { headers: { 'if-none-match': r.headers.get('etag') } })).status, 304);
  assert.equal(fs.readdirSync(path.join(dir, 'backups')).length, 1);
});
test('an old shop database is upgraded without losing anything', async () => {
  const { DatabaseSync } = require('node:sqlite'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'old-')), f = path.join(d, 'shop.db');
  let db = new DatabaseSync(f);
  db.exec(`CREATE TABLE products(id INTEGER PRIMARY KEY,name TEXT NOT NULL,hindi TEXT NOT NULL DEFAULT '',category TEXT NOT NULL,emoji TEXT NOT NULL DEFAULT '',img TEXT NOT NULL DEFAULT '',size REAL NOT NULL,unit TEXT NOT NULL,price INTEGER NOT NULL,cost INTEGER NOT NULL DEFAULT 0,stock INTEGER NOT NULL DEFAULT 0,active INTEGER NOT NULL DEFAULT 1);
    INSERT INTO products(name,category,img,size,unit,price,stock) VALUES('Tomato','Sabzi','',0.5,'kg',33,7),('Onion','Sabzi','mine.jpg',1,'kg',44,3)`); db.close();
  const c = spawn(process.execPath, [path.join(__dirname, '../server.js')], { env: { ...process.env, PORT: 38125, DATA_DIR: d, ADMIN_PASSWORD: 'long-test-password' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok) => c.stdout.on('data', (x) => String(x).includes('Shop:') && ok()));
  const p = (await (await fetch('http://localhost:38125/api/shop')).json()).products;
  assert.deepEqual(p.map((x) => [x.name, x.price, x.stock, x.img]), [['Tomato', 33, 7, 'p/tomato.webp'], ['Onion', 44, 3, 'mine.jpg']]);
  assert.ok(fs.existsSync(path.join(d, 'before-update.db')));
  await new Promise((ok) => { c.on('exit', ok); c.kill(); }); fs.rmSync(d, { recursive: true, force: true });
});
test('login with a code: right code, wrong code, one use, never sent to the page', async () => {
  const log = []; child.stdout.on('data', (d) => log.push(String(d))); const phone = '9000000123';
  const sent = await call('/api/me/otp', { phone }); assert.equal(sent.status, 200); assert.equal(sent.test, true);
  await new Promise((r) => setTimeout(r, 150)); const code = log.join('').match(/9000000123: (\d{6})/)[1]; assert.ok(!JSON.stringify(sent).includes(code));
  assert.equal((await call('/api/me/otp', { phone })).status, 429); // not twice in half a minute
  assert.equal((await call('/api/me/otp/check', { phone, code: code === '111111' ? '222222' : '111111' })).status, 401);
  assert.equal((await call('/api/me/otp/check', { phone, code })).isNew, true); // asks for a name first
  const r = await call('/api/me/otp/check', { phone, code, name: 'Test Grahak' }); assert.equal(r.status, 200); assert.equal((await call('/api/me', null, r.cookie)).user.verified, true);
  assert.notEqual((await call('/api/me/otp/check', { phone, code })).status, 200); // used up
  assert.equal((await call('/api/me/otp', null, null, { 'x-forwarded-for': '8.8.8.8' })).on, false); // no SMS service: only this computer
  assert.notEqual((await call('/api/me/otp', { phone: '9000000124' }, null, { 'x-forwarded-for': '8.8.8.8' })).status, 200);
});
test('every text has Hindi and Marathi, with the same values', () => {
  const lines = fs.readFileSync(path.join(__dirname, '../tools/lang/texts.txt'), 'utf8').split(/\r?\n/).filter((l) => l && l[0] !== '#' && !l.startsWith('en:')); assert.ok(lines.length > 1500);
  for (const l of lines) { const p = l.split('|'); assert.equal(p.length, 3, l); assert.ok(p[1].trim() && p[2].trim(), l); }
  for (const x of ['hi', 'mr']) assert.match(fs.readFileSync(path.join(__dirname, `../public/lang/${x}.js`), 'utf8'), /^\/\* made by/);
});
