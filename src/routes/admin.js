'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { RIVALS, RIVAL_HOURS } = require('../services/price-check');
const { RZP, PUBLIC, DAY, DATA } = require('../config');
const { all, one, settings, setKey, run, db, tx } = require('../db/connection');
const { checkPw, hashPw } = require('../lib/passwords');
const { homes, galiOrders } = require('../services/gali-orders');
const { itemsOf } = require('../services/orders');
const { limit, ipOf, Bad, login, logout, dayStart, str, ymd, phone, num } = require('../lib/helpers');
const { ownNames } = require('../services/map');
const { stories } = require('../services/stories');
const { stream } = require('../services/live');
const { summary } = require('../services/reports');
const { unfollow, follow } = require('../services/notifications');
const { weeklyPrice } = require('../services/weekly');

module.exports = [
  ['GET', /^\/api\/admin\/live$/, (req, res) => stream(req, res, 'admin'), 'admin'],
  ['POST', /^\/api\/admin\/push$/, (req, res, b) => b.stop ? unfollow(b, 'admin') : follow(b, ['admin']), 'admin'],
  ['GET', /^\/api\/admin\/activity$/, (req) => {
    const rows = all('SELECT * FROM activity WHERE id<? ORDER BY id DESC LIMIT 51', Number(new URL(req.url, 'http://x').searchParams.get('before')) || 1e15);
    return { more: rows.length > 50, rows: rows.slice(0, 50) };
  }, 'admin'],
  ['POST', /^\/api\/admin\/login$/, (req, res, b) => {
    limit('admin:' + ipOf(req), 8, 15 * 60e3);
    const h = JSON.parse(one("SELECT value FROM settings WHERE key='adminHash'").value);
    if (!checkPw(String(b.password ?? '').slice(0, 200), h)) throw new Bad('Wrong password', 401);
    login(req, res, 'admin', null);
    return { ok: true };
  }],
  ['POST', /^\/api\/admin\/logout$/, (req, res) => { logout(req, res, 'admin'); return { ok: true }; }],
  ['GET', /^\/api\/admin\/all$/, () => ({
    notes: all("SELECT id,at,kind,title,body,link FROM notes WHERE who='admin' ORDER BY id DESC LIMIT 60"), settings: settings(), online: !!(RZP.id && RZP.secret), summary: summary(), banners: all('SELECT * FROM banners ORDER BY active DESC,id DESC'),
    products: all('SELECT * FROM products ORDER BY active DESC,id'), coupons: all('SELECT * FROM coupons ORDER BY active DESC,code'),
    library: fs.readdirSync(path.join(PUBLIC, 'products')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)),
    riders: all('SELECT id,name,phone,active,loc_at FROM riders ORDER BY active DESC,name'),
    weekly: all("SELECT * FROM weekly WHERE status<>'ended' ORDER BY status,next,id LIMIT 500").map(({ token, ...w }) => { const e = weeklyPrice(w); return { ...w, items: JSON.parse(w.items), total: e.total, missing: e.missing }; }), mapNames: ownNames().map((n) => ({ ...n, id: n.own, kind: n.kind === 'road' ? 'gali' : n.kind, names: undefined })), placeTips: one("SELECT COUNT(*) n FROM place_tips WHERE status='open'").n,
    stories: stories(), galis: Object.fromEntries(all('SELECT id,code,place,need,free FROM galis WHERE at>?', Date.now() - 4 * DAY).map((g) => [g.id, { ...g, count: homes(galiOrders(g.id)) }])), rivalApps: RIVALS, rivalHours: RIVAL_HOURS, rivals: all('SELECT * FROM rivals'),
    issues: all("SELECT i.*,o.name,o.phone,o.customer_id FROM issues i JOIN orders o ON o.id=i.order_id ORDER BY i.status<>'open',i.at DESC LIMIT 60").map((x) => { const l = JSON.parse(x.items), its = itemsOf(x.order_id).filter((i) => l.includes(i.product_id)); return { ...x, items: its, most: its.reduce((a, i) => a + i.qty * i.price, 0) }; }),
    gullakOwed: one('SELECT COALESCE(SUM(amount),0) n FROM gullak').n,
    orders: all(`SELECT * FROM orders WHERE status IN('placed','packed','out') OR pay_status IN('refund_due','refunding') OR (created_at>=? AND status<>'unpaid') ORDER BY id DESC LIMIT 300`, dayStart())
      .map(({ token, req_id, code, ...o }) => ({ ...o, items: itemsOf(o.id) })),
  }), 'admin'],
  ['POST', /^\/api\/admin\/password$/, (req, res, b) => {
    limit('admin:' + ipOf(req), 8, 15 * 60e3);
    if (process.env.ADMIN_PASSWORD) throw new Bad('The password is set in the .env file. Change ADMIN_PASSWORD there and restart.');
    if (!checkPw(String(b.old ?? '').slice(0, 200), JSON.parse(one("SELECT value FROM settings WHERE key='adminHash'").value))) throw new Bad('The current password is wrong');
    setKey('adminHash', hashPw(str(b.password, 'new password (10 or more characters)', 10, 200)));
    run("DELETE FROM sessions WHERE role='admin'"); login(req, res, 'admin', null); // other devices must log in again
    return { ok: true };
  }, 'admin'],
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
  ['POST', /^\/api\/admin\/settings$/, (req, res, b) => {
    const slots = str(b.slots, 'delivery times', 11, 200).replace(/\s/g, '');
    if (!slots.split(',').every((x) => /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(x))) throw new Bad('Write delivery times like 07:00-10:00,17:00-20:00');
    const v = {
      name: str(b.name, 'shop name', 2, 40), phone: b.phone ? phone(b.phone) : '', open: !!b.open, minOrder: num(b.minOrder, 'minimum order', 0, 100000),
      fee: num(b.fee, 'delivery fee', 0, 10000), freeAbove: num(b.freeAbove, 'free delivery amount', 0, 1000000), radiusKm: num(b.radiusKm, 'delivery distance', 0.2, 100, false),
      lat: b.lat === null ? null : num(b.lat, 'shop location', -90, 90, false), lng: b.lng === null ? null : num(b.lng, 'shop location', -180, 180, false),
      slots, leadMinutes: num(b.leadMinutes, 'booking gap', 0, 1440), riderPay: num(b.riderPay, 'rider pay', 0, 10000), payFeePct: num(b.payFeePct, 'payment fee', 0, 20, false),
      notice: str(b.notice ?? '', 'Announcement', 0, 140), slotMax: num(b.slotMax ?? 0, 'orders per delivery time', 0, 10000), satKey: str(b.satKey ?? '', 'Satellite key', 0, 1000),
      gullakPct: num(b.gullakPct ?? 0, 'Gullak percent', 0, 20, false), freshHours: num(b.freshHours ?? 0, 'freshness hours', 0, 72),
      galiMin: num(b.galiMin ?? 0, 'homes in a Gali order', 0, 20), stampEvery: num(b.stampEvery ?? 0, 'orders on a Sabzi card', 0, 50), stampGift: num(b.stampGift ?? 0, 'Sabzi card gift', 0, 5000), story: str(b.story ?? '', 'About your sabzi', 0, 400),
    };
    if (v.galiMin === 1) throw new Bad('A Gali order needs at least 2 homes'); if (!v.stampEvery !== !v.stampGift) throw new Bad('Fill both the number of orders and the gift for the Sabzi card');
    if ((v.lat === null) !== (v.lng === null)) throw new Bad('Please check: shop location');
    tx(() => { for (const k in v) setKey(k, v[k]); });
    return { ok: true };
  }, 'admin'],
];
