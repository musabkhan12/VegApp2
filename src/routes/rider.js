'use strict';
const { roadFor } = require('../services/map');
const { checkPw, DUMMY } = require('../lib/passwords');
const { itemsOf, changed } = require('../services/orders');
const { one, all, run, settings, tx } = require('../db/connection');
const { phone, limit, ipOf, Bad, login, logout, dayStart, num, km, str } = require('../lib/helpers');
const { putIn } = require('../services/customers');
const { stream, notify } = require('../services/live');
const { unfollow, follow, tellCustomer, note, rupees } = require('../services/notifications');

module.exports = [
  ['GET', /^\/api\/rider\/live$/, (req, res, b, _, raw, r) => stream(req, res, 'rider:' + r.id), 'rider'],
  ['POST', /^\/api\/rider\/push$/, (req, res, b, _, raw, r) => b.stop ? unfollow(b, 'rider:%') : follow(b, ['rider:' + r.id]), 'rider'],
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
      orders: all("SELECT id,name,phone,address,lat,lng,slot,note,total,pay_method,issue FROM orders WHERE rider_id=? AND status='out' ORDER BY slot,id", r.id).map((o) => ({ ...o, items: itemsOf(o.id) })),
    };
  }, 'rider'],
  ['GET', /^\/api\/rider\/orders\/(\d+)\/road$/, (req, res, b, id, raw, r) => { const o = one('SELECT * FROM orders WHERE id=? AND rider_id=?', id, r.id); if (!o) throw new Bad('Not found', 404); return roadFor(o); }, 'rider'],
  ['POST', /^\/api\/rider\/location$/, (req, res, b, _, raw, r) => {
    run('UPDATE riders SET lat=?,lng=?,loc_at=? WHERE id=?', num(b.lat, 'location', -90, 90, false), num(b.lng, 'location', -180, 180, false), Date.now(), r.id);
    const out = all("SELECT id,token,lat,lng FROM orders WHERE rider_id=? AND status='out'", r.id); notify(...out.map((o) => 'order:' + o.id));
    for (const o of out) if (km(b.lat, b.lng, o.lat, o.lng) < 0.4 && !one("SELECT 1 x FROM notes WHERE who=? AND kind='near'", 'order:' + o.id)) tellCustomer(o, 'near', 'Your rider is almost there', 'Keep your 4 digit code ready.');
    return { ok: true };
  }, 'rider'],
  ['POST', /^\/api\/rider\/orders\/(\d+)\/issue$/, (req, res, b, id, raw, r) => {
    const o = one("SELECT * FROM orders WHERE id=? AND rider_id=? AND status='out'", Number(id), r.id);
    if (!o) throw new Bad('Order not found', 404);
    run('UPDATE orders SET issue=? WHERE id=?', str(b.reason, 'reason', 3, 200), o.id);
    note('admin', 'trouble', `Problem with order ${o.id}`, `${r.name}: ${String(b.reason).slice(0, 120)}`, '#orders');
    changed(o);
    return { ok: true };
  }, 'rider'],
  ['POST', /^\/api\/rider\/orders\/(\d+)\/deliver$/, (req, res, b, id, raw, r) => {
    const o = one("SELECT * FROM orders WHERE id=? AND rider_id=? AND status='out'", Number(id), r.id);
    if (!o) throw new Bad('Order not found', 404);
    limit('code:' + o.id, 8, 36e5);
    if (String(b.code) !== o.code) throw new Bad('Wrong code. Ask the customer for the 4 digit code in their app.');
    const s = settings(), coins = o.customer_id ? Math.floor(o.total * s.gullakPct / 100) : 0; let gift = 0;
    tx(() => { run("UPDATE orders SET status='delivered',pay_status='paid',issue='',delivered_at=? WHERE id=?", Date.now(), o.id); if (coins) putIn(o.customer_id, coins, `Saved from order ${o.id}`, o.id);
      if (o.customer_id && s.stampEvery && s.stampGift && one("SELECT COUNT(*) n FROM orders WHERE customer_id=? AND status='delivered'", o.customer_id).n % s.stampEvery === 0) { gift = s.stampGift; putIn(o.customer_id, gift, 'Sabzi card is full', o.id); } });
    tellCustomer(o, 'delivered', 'Delivered. Enjoy your vegetables!', gift ? `Your Sabzi card is full! ${rupees(coins + gift)} went into your Gullak.` : coins ? `${rupees(coins)} went into your Gullak for next time.` : 'Tell us how it was. It takes ten seconds.');
    changed(o);
    return { ok: true };
  }, 'rider'],
];
