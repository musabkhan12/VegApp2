'use strict';
// Sabzi delivery server. No npm packages needed: only Node.js 22.13 or newer.
const path = require('path');
const fs = require('fs');
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { /* .env is optional */ }
process.env.TZ = process.env.TZ || 'Asia/Kolkata';
const http = require('http');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = Number(process.env.PORT || 3000);
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC = path.join(__dirname, 'public');
const IMG = path.join(DATA, 'img');
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const RZP = {
  id: process.env.RAZORPAY_KEY_ID || '',
  secret: process.env.RAZORPAY_KEY_SECRET || '',
  hook: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  base: process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com',
};
const HOLD_MS = 20 * 60e3; // unpaid online orders give their stock back after this
const DAY = 864e5;
fs.mkdirSync(IMG, { recursive: true });

/* ---------- database ---------- */
const db = new DatabaseSync(path.join(DATA, 'shop.db'));
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, hindi TEXT NOT NULL DEFAULT '', category TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '', img TEXT NOT NULL DEFAULT '', size REAL NOT NULL, unit TEXT NOT NULL,
  price INTEGER NOT NULL, cost INTEGER NOT NULL DEFAULT 0, stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),
  active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS riders(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, pin TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1, lat REAL, lng REAL, loc_at INTEGER);
CREATE TABLE IF NOT EXISTS orders(
  id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, req_id TEXT NOT NULL UNIQUE, code TEXT NOT NULL,
  created_at INTEGER NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL, slot TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  subtotal INTEGER NOT NULL, delivery INTEGER NOT NULL, total INTEGER NOT NULL, cost INTEGER NOT NULL,
  pay_method TEXT NOT NULL, pay_status TEXT NOT NULL, rzp_order TEXT, rzp_payment TEXT,
  status TEXT NOT NULL, rider_id INTEGER REFERENCES riders(id), delivered_at INTEGER,
  discount INTEGER NOT NULL DEFAULT 0, coupon TEXT, stars INTEGER, review TEXT);
CREATE TABLE IF NOT EXISTS coupons(
  code TEXT PRIMARY KEY, kind TEXT NOT NULL, value INTEGER NOT NULL, max_off INTEGER NOT NULL,
  min_order INTEGER NOT NULL, once INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS orders_rzp ON orders(rzp_order);
CREATE TABLE IF NOT EXISTS order_items(
  order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL, size REAL NOT NULL, unit TEXT NOT NULL, qty INTEGER NOT NULL,
  price INTEGER NOT NULL, cost INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS items_order ON order_items(order_id);
CREATE TABLE IF NOT EXISTS wastage(
  id INTEGER PRIMARY KEY, at INTEGER NOT NULL, product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL, cost INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, role TEXT NOT NULL, user_id INTEGER, expires INTEGER NOT NULL);
`);
const stmts = new Map();
const q = (sql) => { let s = stmts.get(sql); if (!s) stmts.set(sql, s = db.prepare(sql)); return s; };
const all = (sql, ...a) => q(sql).all(...a);
const one = (sql, ...a) => q(sql).get(...a);
const run = (sql, ...a) => q(sql).run(...a);
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

const DEFAULTS = {
  name: 'Meri Sabzi', phone: '', open: true, minOrder: 149, fee: 25, freeAbove: 399, radiusKm: 4,
  lat: null, lng: null, slots: '07:00-10:00,17:00-20:00', leadMinutes: 60, riderPay: 25, payFeePct: 2,
};
function settings() {
  const s = { ...DEFAULTS };
  for (const r of all('SELECT * FROM settings')) if (r.key in s) s[r.key] = JSON.parse(r.value);
  return s;
}
const setKey = (k, v) => run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, JSON.stringify(v));

if (!one('SELECT 1 x FROM products LIMIT 1')) {
  const seed = [
    ['Tomato', 'Tamatar', 'Sabzi', '🍅', 0.5, 'kg'], ['Onion', 'Pyaaz', 'Sabzi', '🧅', 1, 'kg'],
    ['Potato', 'Aloo', 'Sabzi', '🥔', 1, 'kg'], ['Carrot', 'Gajar', 'Sabzi', '🥕', 0.5, 'kg'],
    ['Brinjal', 'Baingan', 'Sabzi', '🍆', 0.5, 'kg'], ['Cucumber', 'Kheera', 'Sabzi', '🥒', 0.5, 'kg'],
    ['Capsicum', 'Shimla Mirch', 'Sabzi', '🫑', 0.25, 'kg'], ['Green Peas', 'Matar', 'Sabzi', '🫛', 0.5, 'kg'],
    ['Broccoli', 'Broccoli', 'Sabzi', '🥦', 1, 'piece'], ['Sweet Corn', 'Makai', 'Sabzi', '🌽', 2, 'piece'],
    ['Spinach', 'Palak', 'Patta', '🥬', 1, 'bunch'], ['Coriander', 'Dhaniya', 'Patta', '🌿', 1, 'bunch'],
    ['Garlic', 'Lehsun', 'Masala', '🧄', 0.25, 'kg'], ['Ginger', 'Adrak', 'Masala', '🫚', 0.25, 'kg'],
    ['Green Chilli', 'Hari Mirch', 'Masala', '🌶️', 0.1, 'kg'], ['Lemon', 'Nimbu', 'Masala', '🍋', 4, 'piece'],
  ];
  const price = [20, 35, 30, 25, 25, 25, 25, 40, 45, 30, 20, 10, 50, 30, 10, 20];
  tx(() => seed.forEach((p, i) => run(
    'INSERT INTO products(name,hindi,category,emoji,size,unit,price,cost,stock) VALUES(?,?,?,?,?,?,?,?,?)',
    ...p, price[i], Math.round(price[i] * 0.7), 40)));
}

/* ---------- passwords and sessions ---------- */
const hashPw = (pw) => { const s = crypto.randomBytes(16); return s.toString('hex') + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
function checkPw(pw, stored) {
  const [s, h] = stored.split(':');
  return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex'));
}
const DUMMY = hashPw(crypto.randomBytes(8).toString('hex'));
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
{
  const saved = one("SELECT value FROM settings WHERE key='adminHash'");
  const env = process.env.ADMIN_PASSWORD;
  if (env) {
    if (env.length < 10) { console.error('ADMIN_PASSWORD must be at least 10 characters.'); process.exit(1); }
    if (!saved || !checkPw(env, JSON.parse(saved.value))) {
      setKey('adminHash', hashPw(env));
      run("DELETE FROM sessions WHERE role='admin'");
    }
  } else if (!saved) {
    const pw = crypto.randomBytes(9).toString('base64url');
    setKey('adminHash', hashPw(pw));
    console.log(`\n  Admin password (shown only once, note it down): ${pw}\n`);
  }
}

/* ---------- helpers ---------- */
class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
const str = (v, label, min, max) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min || s.length > max) throw new Bad(min ? `Please check: ${label}` : `${label} is too long`);
  return s;
};
const num = (v, label, min, max, int = true) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) throw new Bad(`Please check: ${label}`);
  return v;
};
const phone = (v) => {
  const d = String(v ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(d)) throw new Bad('Enter a valid 10 digit mobile number');
  return d;
};
const km = (a, b, c, d) => {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
const dayStart = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function openSlots(s) {
  const out = [];
  for (const day of [0, 1]) for (const slot of s.slots.split(',')) {
    const [h, m] = slot.split('-')[0].split(':').map(Number);
    const base = dayStart() + day * DAY;
    if (base + (h * 60 + m) * 60e3 > Date.now() + s.leadMinutes * 60e3) out.push(`${ymd(base)} ${slot}`);
  }
  return out;
}
const hits = new Map();
function limit(key, max, ms) {
  const now = Date.now(), h = (hits.get(key) || []).filter((t) => now - t < ms);
  if (h.length >= max) throw new Bad('Too many tries. Please wait and try again.', 429);
  h.push(now); hits.set(key, h);
}
const ipOf = (req) => {
  const f = TRUST_PROXY && req.headers['x-forwarded-for'];
  return f ? f.split(',').pop().trim() : req.socket.remoteAddress;
};
const isHttps = (req) => TRUST_PROXY && String(req.headers['x-forwarded-proto']).split(',').pop().trim() === 'https';
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c.length === 2));
function login(req, res, role, userId) {
  const t = crypto.randomBytes(32).toString('base64url'), days = role === 'admin' ? 7 : 30;
  run('INSERT INTO sessions VALUES(?,?,?,?)', sha(t), role, userId, Date.now() + days * DAY);
  res.setHeader('Set-Cookie', `${role}_sid=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${days * 86400}${isHttps(req) ? '; Secure' : ''}`);
}
function auth(req, role) {
  const t = cookies(req)[role + '_sid'];
  const s = t && one('SELECT * FROM sessions WHERE hash=? AND role=? AND expires>?', sha(t), role, Date.now());
  if (!s) throw new Bad('Please log in', 401);
  if (role === 'rider') {
    const r = one('SELECT * FROM riders WHERE id=? AND active=1', s.user_id);
    if (!r) throw new Bad('Please log in', 401);
    return r;
  }
  return s;
}
function logout(req, res, role) {
  const t = cookies(req)[role + '_sid'];
  if (t) run('DELETE FROM sessions WHERE hash=?', sha(t));
  res.setHeader('Set-Cookie', `${role}_sid=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}

/* ---------- orders ---------- */
const itemsOf = (id) => all('SELECT product_id,name,size,unit,qty,price FROM order_items WHERE order_id=?', id);
function cancelOrder(o) { // call inside tx
  for (const i of all('SELECT product_id,qty FROM order_items WHERE order_id=?', o.id)) run('UPDATE products SET stock=stock+? WHERE id=?', i.qty, i.product_id);
  run("UPDATE orders SET status='cancelled', pay_status=CASE pay_status WHEN 'paid' THEN 'refund_due' ELSE pay_status END WHERE id=?", o.id);
}
function sweep() {
  tx(() => { for (const o of all("SELECT id FROM orders WHERE status='unpaid' AND created_at<?", Date.now() - HOLD_MS)) cancelOrder(o); });
  run('DELETE FROM sessions WHERE expires<?', Date.now());
  for (const [k, v] of hits) if (Date.now() - v[v.length - 1] > 36e5) hits.delete(k);
}
function markPaid(rzpOrder, paymentId) {
  tx(() => {
    const o = one('SELECT * FROM orders WHERE rzp_order=?', rzpOrder);
    if (!o || o.pay_status !== 'pending') return;
    // Money that arrives after the order was cancelled must go back to the customer.
    if (o.status === 'cancelled') run("UPDATE orders SET pay_status='refund_due', rzp_payment=? WHERE id=?", paymentId, o.id);
    else run("UPDATE orders SET pay_status='paid', status='placed', rzp_payment=? WHERE id=?", paymentId, o.id);
  });
}
const hmacOk = (secret, data, sig) => {
  const a = Buffer.from(crypto.createHmac('sha256', secret).update(data).digest('hex')), b = Buffer.from(String(sig ?? ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const orderByToken = (t) => { const o = one('SELECT * FROM orders WHERE token=?', t); if (!o) throw new Bad('Order not found', 404); return o; };
const payInfo = (o) => ({ key: RZP.id, order: o.rzp_order, amount: o.total * 100 });

function couponOff(raw, subtotal, ph) {
  const code = str(raw, 'coupon', 1, 20).toUpperCase(), c = one('SELECT * FROM coupons WHERE code=? AND active=1', code);
  if (!c) throw new Bad('This coupon does not work');
  if (subtotal < c.min_order) throw new Bad(`This coupon needs an order of ₹${c.min_order}`);
  if (c.once && ph && one("SELECT 1 x FROM orders WHERE coupon=? AND phone=? AND status<>'cancelled'", code, ph)) throw new Bad('You have already used this coupon');
  const off = c.kind === 'pct' ? Math.min(Math.floor(subtotal * c.value / 100), c.max_off) : c.value;
  return { code, off: Math.max(0, Math.min(off, subtotal - 1)) };
}
async function createOrder(req, b) {
  limit('order:' + ipOf(req), 30, 36e5);
  const s = settings();
  if (!s.open) throw new Bad('The shop is closed right now');
  const reqId = str(b.reqId, 'request', 16, 64);
  const old = one('SELECT * FROM orders WHERE req_id=?', reqId);
  if (old) return { token: old.token, pay: old.status === 'unpaid' && old.rzp_order ? payInfo(old) : null };
  const c = {
    name: str(b.name, 'name', 2, 60), phone: phone(b.phone), address: str(b.address, 'house number and address', 8, 300),
    note: str(b.note ?? '', 'Note', 0, 200), lat: num(b.lat, 'map location', -90, 90, false), lng: num(b.lng, 'map location', -180, 180, false),
  };
  if (s.lat !== null && km(s.lat, s.lng, c.lat, c.lng) > s.radiusKm) throw new Bad(`Sorry, we deliver only within ${s.radiusKm} km of the shop`);
  if (!openSlots(s).includes(b.slot)) throw new Bad('That delivery time has closed. Please choose another.');
  if (!['cod', 'online'].includes(b.method)) throw new Bad('Choose how to pay');
  if (b.method === 'online' && !(RZP.id && RZP.secret)) throw new Bad('Online payment is not available');
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 60) throw new Bad('Your basket is empty');
  if (new Set(b.items.map((i) => i?.id)).size !== b.items.length) throw new Bad('Please refresh your basket');
  const o = tx(() => {
    let subtotal = 0, cost = 0;
    const lines = b.items.map((i) => {
      const qty = num(i?.qty, 'quantity', 1, 50), p = one('SELECT * FROM products WHERE id=? AND active=1', num(i.id, 'item', 1, 1e9));
      if (!p) throw new Bad('An item is no longer sold. Please refresh.', 409);
      if (!run('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?', qty, p.id, qty).changes) throw new Bad(p.stock ? `Only ${p.stock} left: ${p.name}` : `Out of stock: ${p.name}`, 409);
      subtotal += qty * p.price; cost += qty * p.cost;
      return [p, qty];
    });
    if (subtotal < s.minOrder) throw new Bad(`Minimum order is ₹${s.minOrder}`);
    const delivery = subtotal >= s.freeAbove ? 0 : s.fee, cp = b.coupon ? couponOff(b.coupon, subtotal, c.phone) : { code: null, off: 0 };
    const total = subtotal + delivery - cp.off;
    // The customer must never be charged a different amount from the one they saw.
    if (b.total !== total) throw new Bad('Prices have changed. Please check your basket again.', 409);
    const online = b.method === 'online', token = crypto.randomBytes(18).toString('base64url');
    const id = Number(run(`INSERT INTO orders(token,req_id,code,created_at,name,phone,address,lat,lng,slot,note,subtotal,delivery,total,cost,pay_method,pay_status,status,discount,coupon)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, token, reqId, String(crypto.randomInt(1000, 10000)), Date.now(), c.name, c.phone, c.address, c.lat, c.lng,
      b.slot, c.note, subtotal, delivery, total, cost, b.method, 'pending', online ? 'unpaid' : 'placed', cp.off, cp.code).lastInsertRowid);
    for (const [p, qty] of lines) run('INSERT INTO order_items VALUES(?,?,?,?,?,?,?,?)', id, p.id, p.name, p.size, p.unit, qty, p.price, p.cost);
    return { id, token, total };
  });
  if (b.method === 'cod') return { token: o.token, pay: null };
  try {
    const r = await fetch(RZP.base + '/v1/orders', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`${RZP.id}:${RZP.secret}`).toString('base64') },
      body: JSON.stringify({ amount: o.total * 100, currency: 'INR', receipt: 'order_' + o.id }),
    });
    if (!r.ok) throw new Error('Razorpay replied ' + r.status);
    o.rzp_order = (await r.json()).id;
    run('UPDATE orders SET rzp_order=? WHERE id=?', o.rzp_order, o.id);
    return { token: o.token, pay: payInfo(o) };
  } catch (e) {
    console.error('Payment start failed:', e.message);
    tx(() => cancelOrder(o));
    throw new Bad('Online payment did not start. Try again or choose cash on delivery.', 502);
  }
}
function publicOrder(o) {
  const r = o.rider_id && o.status === 'out' ? one('SELECT name,phone,lat,lng,loc_at FROM riders WHERE id=?', o.rider_id) : null;
  return {
    id: o.id, status: o.status, created: o.created_at, slot: o.slot, address: o.address, lat: o.lat, lng: o.lng, subtotal: o.subtotal,
    delivery: o.delivery, discount: o.discount, stars: o.stars, total: o.total, method: o.pay_method, payStatus: o.pay_status, code: ['delivered', 'cancelled'].includes(o.status) ? null : o.code,
    items: itemsOf(o.id), pay: o.status === 'unpaid' && o.rzp_order ? payInfo(o) : null,
    rider: r && { name: r.name, phone: r.phone, ...(Date.now() - r.loc_at < 10 * 60e3 ? { lat: r.lat, lng: r.lng } : {}) },
  };
}
function productFrom(b) {
  return [str(b.name, 'name', 1, 60), str(b.hindi ?? '', 'Local name', 0, 60), str(b.category, 'category', 1, 30), str(b.emoji ?? '', 'Emoji', 0, 16),
    num(b.size, 'pack size', 0.01, 1000, false), str(b.unit, 'unit', 1, 12), num(b.price, 'price', 1, 100000), num(b.cost, 'buying cost', 0, 100000),
    num(b.stock, 'stock', 0, 100000), b.active ? 1 : 0];
}
function saveImage(dataUrl) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  const buf = m && Buffer.from(m[1], 'base64');
  if (!buf || buf.length > 4e5 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Bad('Photo could not be used');
  const f = crypto.randomBytes(12).toString('hex') + '.jpg';
  fs.writeFileSync(path.join(IMG, f), buf);
  return f;
}
function summary() {
  const s = settings(), d = dayStart();
  const r = one(`SELECT COUNT(*) n, COALESCE(SUM(total),0) sales, COALESCE(SUM(cost),0) cost,
    COALESCE(SUM(CASE WHEN pay_method='online' THEN total ELSE 0 END),0) online FROM orders WHERE status='delivered' AND delivered_at>=?`, d);
  const waste = one('SELECT COALESCE(SUM(cost),0) c FROM wastage WHERE at>=?', d).c;
  const rider = r.n * s.riderPay, fees = Math.round(r.online * s.payFeePct / 100);
  return {
    delivered: r.n, sales: r.sales, goods: r.cost, waste, rider, fees, profit: r.sales - r.cost - waste - rider - fees, cash: r.sales - r.online,
    mandi: all(`SELECT i.name,i.unit,SUM(i.qty*i.size) need FROM order_items i JOIN orders o ON o.id=i.order_id
      WHERE o.status='placed' GROUP BY i.product_id,i.name,i.unit ORDER BY i.name`),
  };
}

/* ---------- routes ---------- */
const FLOW = { placed: ['packed', 'cancelled'], packed: ['out', 'cancelled'], out: ['cancelled'] };
const routes = [
  ['GET', /^\/api\/health$/, () => ({ ok: true })],
  ['GET', /^\/api\/shop$/, () => {
    const s = settings();
    return {
      name: s.name, phone: s.phone, open: s.open, minOrder: s.minOrder, fee: s.fee, freeAbove: s.freeAbove, radiusKm: s.radiusKm, lat: s.lat, lng: s.lng,
      slots: openSlots(s), online: !!(RZP.id && RZP.secret),
      products: all('SELECT id,name,hindi,category,emoji,img,size,unit,price,MIN(stock,20) stock FROM products WHERE active=1 ORDER BY id'),
    };
  }],
  ['POST', /^\/api\/orders$/, (req, res, b) => createOrder(req, b)],
  ['GET', /^\/api\/orders\/([\w-]{24})$/, (req, res, b, t) => publicOrder(orderByToken(t))],
  ['POST', /^\/api\/orders\/([\w-]{24})\/pay$/, (req, res, b, t) => {
    const o = orderByToken(t), pid = str(b.razorpay_payment_id, 'payment', 5, 60);
    if (!RZP.secret || !o.rzp_order || !hmacOk(RZP.secret, `${o.rzp_order}|${pid}`, b.razorpay_signature)) throw new Bad('Payment could not be verified');
    markPaid(o.rzp_order, pid);
    return publicOrder(orderByToken(t));
  }],
  ['POST', /^\/api\/orders\/([\w-]{24})\/cancel$/, (req, res, b, t) => {
    tx(() => {
      const o = orderByToken(t);
      if (!['unpaid', 'placed'].includes(o.status)) throw new Bad('Your order is already packed. Please call the shop.');
      cancelOrder(o);
    });
    return publicOrder(orderByToken(t));
  }],
  ['POST', /^\/api\/orders\/([\w-]{24})\/rate$/, (req, res, b, t) => {
    const o = orderByToken(t);
    if (o.status !== 'delivered' || o.stars) throw new Bad('This order cannot be rated now');
    run('UPDATE orders SET stars=?,review=? WHERE id=?', num(b.stars, 'stars', 1, 5), str(b.review ?? '', 'Review', 0, 300), o.id);
    return { ok: true };
  }],
  ['POST', /^\/api\/coupon$/, (req, res, b) => {
    limit('coupon:' + ipOf(req), 20, 15 * 60e3);
    return couponOff(b.code, num(b.subtotal, 'basket', 1, 1e7), b.phone ? phone(b.phone) : null);
  }],
  ['POST', /^\/api\/razorpay\/webhook$/, (req, res, b, _, raw) => {
    if (!RZP.hook || !hmacOk(RZP.hook, raw, req.headers['x-razorpay-signature'])) throw new Bad('Bad signature', 401);
    const p = b.payload?.payment?.entity;
    if (['payment.captured', 'order.paid'].includes(b.event) && p?.order_id) markPaid(p.order_id, String(p.id));
    return { ok: true };
  }],

  ['POST', /^\/api\/admin\/login$/, (req, res, b) => {
    limit('admin:' + ipOf(req), 8, 15 * 60e3);
    const h = JSON.parse(one("SELECT value FROM settings WHERE key='adminHash'").value);
    if (!checkPw(String(b.password ?? '').slice(0, 200), h)) throw new Bad('Wrong password', 401);
    login(req, res, 'admin', null);
    return { ok: true };
  }],
  ['POST', /^\/api\/admin\/logout$/, (req, res) => { logout(req, res, 'admin'); return { ok: true }; }],
  ['GET', /^\/api\/admin\/all$/, () => ({
    settings: settings(), online: !!(RZP.id && RZP.secret), summary: summary(),
    products: all('SELECT * FROM products ORDER BY active DESC,id'), coupons: all('SELECT * FROM coupons ORDER BY active DESC,code'),
    riders: all('SELECT id,name,phone,active,loc_at FROM riders ORDER BY active DESC,name'),
    orders: all(`SELECT * FROM orders WHERE status IN('placed','packed','out') OR pay_status='refund_due' OR (created_at>=? AND status<>'unpaid') ORDER BY id DESC LIMIT 300`, dayStart())
      .map(({ token, req_id, code, ...o }) => ({ ...o, items: itemsOf(o.id) })),
  }), 'admin'],
  ['GET', /^\/api\/admin\/report$/, () => {
    const s = settings(), days = {}, from = dayStart() - 29 * DAY;
    const at = (t) => (days[ymd(t)] ??= { day: ymd(t), orders: 0, sales: 0, goods: 0, waste: 0, rider: 0, fees: 0 });
    for (const o of all("SELECT delivered_at,total,cost,pay_method FROM orders WHERE status='delivered' AND delivered_at>=?", from)) {
      const d = at(o.delivered_at); d.orders++; d.sales += o.total; d.goods += o.cost; d.rider += s.riderPay;
      if (o.pay_method === 'online') d.fees += o.total * s.payFeePct / 100;
    }
    for (const w of all('SELECT at,cost FROM wastage WHERE at>=?', from)) at(w.at).waste += w.cost;
    return {
      days: Object.values(days).map((d) => ({ ...d, fees: Math.round(d.fees), profit: Math.round(d.sales - d.goods - d.waste - d.rider - d.fees) })).sort((a, b) => b.day.localeCompare(a.day)),
      top: all(`SELECT i.name,SUM(i.qty*i.price) sales,SUM(i.qty*(i.price-i.cost)) margin FROM order_items i JOIN orders o ON o.id=i.order_id
        WHERE o.status='delivered' AND o.delivered_at>=? GROUP BY i.product_id,i.name ORDER BY margin DESC LIMIT 10`, from),
      customers: one("SELECT COUNT(DISTINCT phone) n FROM orders WHERE status='delivered'").n,
      repeat: one("SELECT COUNT(*) n FROM (SELECT phone FROM orders WHERE status='delivered' GROUP BY phone HAVING COUNT(*)>1)").n,
      reviews: all('SELECT id,name,stars,review FROM orders WHERE stars IS NOT NULL ORDER BY id DESC LIMIT 20'),
    };
  }, 'admin'],
  ['GET', /^\/api\/admin\/backup$/, () => {
    const f = path.join(DATA, `backup-${crypto.randomBytes(6).toString('hex')}.db`);
    db.prepare('VACUUM INTO ?').run(f);
    const buf = fs.readFileSync(f); fs.unlinkSync(f);
    return { download: buf, name: `shop-backup-${ymd(Date.now())}.db` };
  }, 'admin'],
  ['POST', /^\/api\/admin\/coupons$/, (req, res, b) => {
    const code = str(b.code, 'coupon code', 3, 20).toUpperCase();
    if (!/^[A-Z0-9]+$/.test(code)) throw new Bad('Use only letters and numbers in the code');
    if (!['flat', 'pct'].includes(b.kind)) throw new Bad('Choose the discount type');
    run(`INSERT INTO coupons VALUES(?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET kind=excluded.kind,value=excluded.value,max_off=excluded.max_off,
      min_order=excluded.min_order,once=excluded.once,active=excluded.active`, code, b.kind, num(b.value, 'discount', 1, b.kind === 'pct' ? 100 : 10000),
    num(b.maxOff, 'largest discount', 0, 10000), num(b.minOrder, 'minimum order', 0, 100000), b.once ? 1 : 0, b.active ? 1 : 0);
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/orders\/(\d+)$/, (req, res, b, id) => tx(() => {
    const o = one('SELECT * FROM orders WHERE id=?', Number(id));
    if (!o) throw new Bad('Order not found', 404);
    if (b.refunded) {
      if (o.pay_status !== 'refund_due') throw new Bad('No refund is due');
      run("UPDATE orders SET pay_status='refunded' WHERE id=?", o.id);
      return { ok: true };
    }
    if (!FLOW[o.status]?.includes(b.status)) throw new Bad('This order has already moved on. Please refresh.', 409);
    if (b.status === 'cancelled') cancelOrder(o);
    else if (b.status === 'out') {
      const r = one('SELECT id FROM riders WHERE id=? AND active=1', num(b.riderId, 'rider', 1, 1e9));
      if (!r) throw new Bad('Choose a rider');
      run("UPDATE orders SET status='out', rider_id=? WHERE id=?", r.id, o.id);
    } else run('UPDATE orders SET status=? WHERE id=?', b.status, o.id);
    return { ok: true };
  }), 'admin'],
  ['POST', /^\/api\/admin\/products(?:\/(\d+))?$/, (req, res, b, id) => {
    const p = productFrom(b), img = b.photo ? saveImage(b.photo) : null;
    if (id) {
      if (!run(`UPDATE products SET name=?,hindi=?,category=?,emoji=?,size=?,unit=?,price=?,cost=?,stock=?,active=?,img=COALESCE(?,img) WHERE id=?`, ...p, img, Number(id)).changes) throw new Bad('Item not found', 404);
    } else run('INSERT INTO products(name,hindi,category,emoji,size,unit,price,cost,stock,active,img) VALUES(?,?,?,?,?,?,?,?,?,?,?)', ...p, img ?? '');
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/rates$/, (req, res, b) => tx(() => { // the quick morning rate list
    if (!Array.isArray(b.rows) || b.rows.length > 1000) throw new Bad('Please check the list');
    for (const r of b.rows) {
      run('UPDATE products SET price=?,cost=? WHERE id=?', num(r.price, 'price', 1, 100000), num(r.cost, 'buying cost', 0, 100000), num(r.id, 'item', 1, 1e9));
      // Added, not overwritten, so orders placed while the list was open still count.
      if (r.add) run('UPDATE products SET stock=stock+? WHERE id=?', num(r.add, 'new stock', 1, 100000), r.id);
    }
    return { ok: true };
  }), 'admin'],
  ['POST', /^\/api\/admin\/wastage$/, (req, res, b) => tx(() => {
    const p = one('SELECT * FROM products WHERE id=?', num(b.id, 'item', 1, 1e9)), qty = num(b.qty, 'packs', 1, 100000);
    if (!p || p.stock < qty) throw new Bad(`Only ${p?.stock ?? 0} packs are in stock`);
    run('UPDATE products SET stock=stock-? WHERE id=?', qty, p.id);
    run('INSERT INTO wastage(at,product_id,qty,cost) VALUES(?,?,?,?)', Date.now(), p.id, qty, qty * p.cost);
    return { ok: true };
  }), 'admin'],
  ['POST', /^\/api\/admin\/riders(?:\/(\d+))?$/, (req, res, b, id) => {
    const name = str(b.name, 'name', 2, 60), ph = phone(b.phone), pin = b.pin ? String(b.pin) : '';
    if ((pin || !id) && !/^\d{6}$/.test(pin)) throw new Bad('PIN must be 6 digits');
    const same = one('SELECT id FROM riders WHERE phone=?', ph);
    if (same && same.id !== Number(id)) throw new Bad('That mobile number is already added');
    if (id) {
      run('UPDATE riders SET name=?,phone=?,active=?,pin=COALESCE(?,pin) WHERE id=?', name, ph, b.active ? 1 : 0, pin ? hashPw(pin) : null, Number(id));
      if (pin || !b.active) run("DELETE FROM sessions WHERE role='rider' AND user_id=?", Number(id));
    } else run('INSERT INTO riders(name,phone,pin) VALUES(?,?,?)', name, ph, hashPw(pin));
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/settings$/, (req, res, b) => {
    const slots = str(b.slots, 'delivery times', 11, 200).replace(/\s/g, '');
    if (!slots.split(',').every((x) => /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(x))) throw new Bad('Write delivery times like 07:00-10:00,17:00-20:00');
    const v = {
      name: str(b.name, 'shop name', 2, 40), phone: b.phone ? phone(b.phone) : '', open: !!b.open, minOrder: num(b.minOrder, 'minimum order', 0, 100000),
      fee: num(b.fee, 'delivery fee', 0, 10000), freeAbove: num(b.freeAbove, 'free delivery amount', 0, 1000000), radiusKm: num(b.radiusKm, 'delivery distance', 0.2, 100, false),
      lat: b.lat === null ? null : num(b.lat, 'shop location', -90, 90, false), lng: b.lng === null ? null : num(b.lng, 'shop location', -180, 180, false),
      slots, leadMinutes: num(b.leadMinutes, 'booking gap', 0, 1440), riderPay: num(b.riderPay, 'rider pay', 0, 10000), payFeePct: num(b.payFeePct, 'payment fee', 0, 20, false),
    };
    if ((v.lat === null) !== (v.lng === null)) throw new Bad('Please check: shop location');
    tx(() => { for (const k in v) setKey(k, v[k]); });
    return { ok: true };
  }, 'admin'],

  ['POST', /^\/api\/rider\/login$/, (req, res, b) => {
    const ph = phone(b.phone);
    limit('riderip:' + ipOf(req), 30, 15 * 60e3); limit('rider:' + ph, 6, 15 * 60e3);
    const r = one('SELECT * FROM riders WHERE phone=? AND active=1', ph);
    if (!checkPw(String(b.pin ?? '').slice(0, 20), r ? r.pin : DUMMY) || !r) throw new Bad('Wrong number or PIN', 401);
    login(req, res, 'rider', r.id);
    return { ok: true };
  }],
  ['POST', /^\/api\/rider\/logout$/, (req, res) => { logout(req, res, 'rider'); return { ok: true }; }],
  ['GET', /^\/api\/rider\/orders$/, (req, res, b, _, raw, r) => {
    const done = all("SELECT total,pay_method FROM orders WHERE rider_id=? AND status='delivered' AND delivered_at>=?", r.id, dayStart());
    return {
      name: r.name, done: done.length, cash: done.filter((o) => o.pay_method === 'cod').reduce((a, o) => a + o.total, 0),
      orders: all("SELECT id,name,phone,address,lat,lng,slot,note,total,pay_method FROM orders WHERE rider_id=? AND status='out' ORDER BY slot,id", r.id).map((o) => ({ ...o, items: itemsOf(o.id) })),
    };
  }, 'rider'],
  ['POST', /^\/api\/rider\/location$/, (req, res, b, _, raw, r) => {
    run('UPDATE riders SET lat=?,lng=?,loc_at=? WHERE id=?', num(b.lat, 'location', -90, 90, false), num(b.lng, 'location', -180, 180, false), Date.now(), r.id);
    return { ok: true };
  }, 'rider'],
  ['POST', /^\/api\/rider\/orders\/(\d+)\/deliver$/, (req, res, b, id, raw, r) => {
    const o = one("SELECT * FROM orders WHERE id=? AND rider_id=? AND status='out'", Number(id), r.id);
    if (!o) throw new Bad('Order not found', 404);
    limit('code:' + o.id, 8, 36e5);
    if (String(b.code) !== o.code) throw new Bad('Wrong code. Ask the customer for the 4 digit code in their app.');
    run("UPDATE orders SET status='delivered',pay_status='paid',delivered_at=? WHERE id=?", Date.now(), o.id);
    return { ok: true };
  }, 'rider'],
];

/* ---------- web server ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const PAGES = { '/': '/index.html', '/admin': '/admin.html', '/rider': '/rider.html' };
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://*.razorpay.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tile.openstreetmap.org https://*.razorpay.com; connect-src 'self' https://*.razorpay.com; frame-src https://*.razorpay.com; object-src 'none'; base-uri 'none'; form-action 'self' https://*.razorpay.com; frame-ancestors 'none'",
};
const APPS = { shop: ['/', ''], admin: ['/admin', ' Admin'], rider: ['/rider', ' Rider'] };
function serveFile(url, res) {
  const app = /^\/(shop|admin|rider)\.webmanifest$/.exec(url)?.[1];
  if (app) { // built from the shop name in Settings, so a new brand name reaches the phone icon too
    const name = settings().name + APPS[app][1];
    res.writeHead(200, { 'Content-Type': TYPES['.webmanifest'], 'Cache-Control': 'no-cache' });
    return res.end(JSON.stringify({ id: APPS[app][0], name, short_name: name, start_url: APPS[app][0], scope: '/', display: 'standalone', background_color: '#23323a', theme_color: '#23323a',
      icons: [192, 512].flatMap((s) => ['any', 'maskable'].map((purpose) => ({ src: `/icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }))) }));
  }
  const inImg = url.startsWith('/img/'), root = inImg ? IMG : PUBLIC;
  const file = path.join(root, inImg ? url.slice(4) : PAGES[url] || url);
  if (!file.startsWith(root + path.sep) || !TYPES[path.extname(file)]) throw new Bad('Not found', 404);
  fs.readFile(file, (e, buf) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)], 'Cache-Control': inImg || url.startsWith('/vendor/') ? 'public, max-age=604800' : 'no-cache' });
    res.end(buf);
  });
}
function readBody(req) {
  return new Promise((ok, no) => {
    const parts = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > 7e5) { no(new Bad('Too large', 413)); req.destroy(); } else parts.push(c); });
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', no);
  });
}
const server = http.createServer(async (req, res) => {
  for (const k in HEADERS) res.setHeader(k, HEADERS[k]);
  if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  try {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (!url.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('Not allowed', 405);
      return serveFile(url, res);
    }
    for (const [method, re, fn, role] of routes) {
      const m = method === req.method && re.exec(url);
      if (!m) continue;
      const user = role ? auth(req, role) : null;
      let raw = null, body = {};
      if (method === 'POST') {
        const origin = req.headers.origin;
        if (origin && new URL(origin).host !== req.headers.host) throw new Bad('Not allowed', 403);
        if (!String(req.headers['content-type']).startsWith('application/json')) throw new Bad('Not allowed', 415);
        raw = await readBody(req);
        try { body = JSON.parse(raw.toString() || '{}'); } catch { throw new Bad('Bad request'); }
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Bad('Bad request');
      }
      const result = await fn(req, res, body, m[1], raw, user);
      if (result.download) {
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${result.name}"`, 'Cache-Control': 'no-store' });
        return res.end(result.download);
      }
      const out = JSON.stringify(result);
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(out);
    }
    throw new Bad('Not found', 404);
  } catch (e) {
    const known = e instanceof Bad || e instanceof URIError;
    if (!known) console.error(e);
    if (res.headersSent) return res.end();
    res.writeHead(known ? e.code > 99 ? e.code : 400 : 500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: known ? e.message : 'Something went wrong. Please try again.' }));
  }
});
sweep();
setInterval(sweep, 60e3).unref();
server.listen(PORT, () => console.log(`Shop: http://localhost:${PORT}   Admin: /admin   Rider: /rider   Online payment: ${RZP.id && RZP.secret ? 'on' : 'off (cash only)'}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(); server.closeAllConnections(); db.close(); process.exit(0); });
