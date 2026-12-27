'use strict';
const crypto = require('crypto');
const P = require('../services/places');
const { Bad, num, str, phone } = require('../lib/helpers');
const { CITY } = require('../services/map');
const { changeWeekly, tellWeekly, dayText } = require('../services/weekly');
const { hashPw } = require('../lib/passwords');
const { itemsOf, changed, cancelOrder } = require('../services/orders');
const { notify } = require('../services/live');
const { one, tx, run, all } = require('../db/connection');
const { putIn } = require('../services/customers');
const { refund } = require('../services/refunds');
const { tellCustomer, rupees, note } = require('../services/notifications');

const FLOW = { placed: ['packed', 'cancelled'], packed: ['out', 'cancelled'], out: ['packed', 'cancelled'] };
module.exports = [
  ['POST', /^\/api\/admin\/issues\/(\d+)$/, (req, res, b, id) => {
    const x = one('SELECT * FROM issues WHERE order_id=?', Number(id)), o = x && one('SELECT * FROM orders WHERE id=?', x.order_id); if (!x) throw new Bad('Report not found', 404);
    if (x.status !== 'open') throw new Bad('This report is already answered', 409);
    if (!['credit', 'replace', 'no'].includes(b.do)) throw new Bad('Please try again');
    const items = JSON.parse(x.items), most = itemsOf(o.id).filter((i) => items.includes(i.product_id)).reduce((a, i) => a + i.qty * i.price, 0);
    if (b.do === 'credit' && !o.customer_id) throw new Bad('This customer has no account, so there is no Gullak. Choose Send fresh ones instead.');
    const amount = b.do === 'credit' ? num(b.amount, 'amount', 1, most) : 0;
    tx(() => { run('UPDATE issues SET status=?,amount=? WHERE order_id=?', b.do, amount, o.id); if (amount) putIn(o.customer_id, amount, `Not fresh in order ${o.id}`, o.id); });
    tellCustomer(o, b.do === 'no' ? 'order' : 'refund', { credit: `${rupees(amount)} added to your Gullak`, replace: 'Fresh ones are coming with your next order', no: 'We looked at your report' }[b.do], { credit: 'Sorry about that. Use it on your next order.', replace: 'Sorry about that. We have noted it for your next order.', no: 'Please message the shop so we can talk about it.' }[b.do]);
    changed(o); return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/map-names(?:\/(\d+))?$/, (req, res, b, id) => {
    if (b.remove) { run('DELETE FROM map_names WHERE id=?', Number(id)); P.touch(); return { ok: true }; }
    const v = [str(b.name, 'name', 2, 60), str(b.hi ?? '', 'Marathi or Hindi name', 0, 60), String(b.kind), num(b.lat, 'map location', CITY.s, CITY.n, false), num(b.lng, 'map location', CITY.w, CITY.e, false)];
    if (!['gali', 'area', 'shop', 'temple', 'mosque', 'school', 'hospital', 'office', 'hall', 'food', ...P.KINDS].includes(v[2])) throw new Bad('Choose what it is');
    if (one('SELECT COUNT(*) n FROM map_names').n >= 3000) throw new Bad('The map is full. Remove some names first.');
    run('INSERT INTO map_names(name,hi,kind,lat,lng,updated_at) VALUES(?,?,?,?,?,?)', ...v, Date.now()); P.touch(); return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/weekly\/(\d+)$/, (req, res, b, id) => {
    const w = one('SELECT * FROM weekly WHERE id=?', Number(id)); if (!w) throw new Bad('Weekly basket not found', 404); if (!['pause', 'resume', 'stop'].includes(b.do)) throw new Bad('Please try again');
    const n = changeWeekly(w, b); tellWeekly(w, b.do === 'resume' ? 'Your weekly basket is on again' : `The shop ${b.do === 'stop' ? 'stopped' : 'paused'} your weekly basket`, b.do === 'resume' ? `The next one comes on ${dayText(n.next)}.` : 'Please message the shop if you have a question.'); return { ok: true };
  }, 'admin'],
  ['GET', /^\/api\/admin\/riders-live$/, () => ({ riders: all('SELECT r.id,r.name,r.phone,r.lat,r.lng,r.loc_at at,(SELECT COUNT(*) FROM orders o WHERE o.rider_id=r.id AND o.status=\'out\') orders FROM riders r WHERE active=1 AND lat IS NOT NULL AND loc_at>?', Date.now() - 12 * 36e5) }), 'admin'],
  ['POST', /^\/api\/admin\/customers\/(\d+)\/reset$/, (req, res, b, id) => { // a one-time code the shop reads out to the customer
    const code = String(crypto.randomInt(10000000, 100000000));
    if (!run('UPDATE customers SET pw=?,reset=1 WHERE id=?', hashPw(code), Number(id)).changes) throw new Bad('Customer not found', 404);
    run("DELETE FROM sessions WHERE role='customer' AND user_id=?", Number(id));
    return { code };
  }, 'admin'],
  ['POST', /^\/api\/admin\/orders\/(\d+)\/refund$/, (req, res, b, id) => refund(id), 'admin'],
  ['GET', /^\/api\/admin\/orders$/, (req) => { // every order ever, newest first, 30 at a time
    const u = new URL(req.url, 'http://x').searchParams, t = (u.get('q') || '').trim().slice(0, 60), like = `%${t.replace(/[\\%_]/g, '\\$&')}%`;
    const rows = all(`SELECT * FROM orders WHERE id<? AND status<>'unpaid' AND (?='' OR name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR address LIKE ? ESCAPE '\\' OR id=?) ORDER BY id DESC LIMIT 31`,
      Number(u.get('before')) || 1e15, t, like, like, like, /^#?\d{1,9}$/.test(t) ? Number(t.replace('#', '')) : -1);
    return { more: rows.length > 30, orders: rows.slice(0, 30).map(({ token, req_id, code, ...o }) => ({ ...o, items: itemsOf(o.id) })) };
  }, 'admin'],
  ['GET', /^\/api\/admin\/customers$/, () => ({
    customers: all(`SELECT phone, (SELECT name FROM orders x WHERE x.phone=o.phone ORDER BY id DESC LIMIT 1) name, (SELECT address FROM orders x WHERE x.phone=o.phone ORDER BY id DESC LIMIT 1) address,
      SUM(status='delivered') orders, SUM(status='cancelled') cancelled, SUM(CASE WHEN status='delivered' THEN total ELSE 0 END) spent, MAX(created_at) last, (SELECT id FROM customers c WHERE c.phone=o.phone) account FROM orders o WHERE status<>'unpaid' GROUP BY phone ORDER BY last DESC LIMIT 1000`),
  }), 'admin'],
  ['POST', /^\/api\/admin\/orders\/(\d+)$/, (req, res, b, id) => { const had = one('SELECT packed_at FROM orders WHERE id=?', Number(id)), done = tx(() => {
    const o = one('SELECT * FROM orders WHERE id=?', Number(id));
    if (!o) throw new Bad('Order not found', 404);
    if (b.refunded) {
      if (!['refund_due', 'refunding'].includes(o.pay_status)) throw new Bad('No refund is due');
      run("UPDATE orders SET pay_status='refunded' WHERE id=?", o.id);
      return { ok: true };
    }
    if (!FLOW[o.status]?.includes(b.status)) throw new Bad('This order has already moved on. Please refresh.', 409);
    if (b.status === 'cancelled') cancelOrder(o);
    else if (b.status === 'out') {
      const r = one('SELECT id FROM riders WHERE id=? AND active=1', num(b.riderId, 'rider', 1, 1e9));
      if (!r) throw new Bad('Choose a rider');
      run("UPDATE orders SET status='out', rider_id=?, out_at=?, issue='' WHERE id=?", r.id, Date.now(), o.id);
    } else run("UPDATE orders SET status='packed', packed_at=COALESCE(packed_at,?), rider_id=NULL, out_at=NULL WHERE id=?", Date.now(), o.id);
    if (o.rider_id) setImmediate(notify, 'rider:' + o.rider_id);
    return { ok: true };
  });
    const o = one('SELECT * FROM orders WHERE id=?', Number(id)); changed(o);
    if (b.refunded) tellCustomer(o, 'refund', `Refund of ${rupees(o.total)} sent`, 'Your bank can take a few days to show it.');
    else if (b.status === 'cancelled') tellCustomer(o, 'cancelled', 'Your order was cancelled by the shop', o.pay_status === 'refund_due' ? `Your refund of ${rupees(o.total)} is being arranged.` : 'Nothing has to be paid.');
    else if (b.status === 'out') { const r = one('SELECT name FROM riders WHERE id=?', o.rider_id); tellCustomer(o, 'out', 'Your order is on the way', `${r.name} is bringing it. Follow the scooter on the map.`); note('rider:' + o.rider_id, 'order', `New delivery: order ${o.id}`, `${o.name}, ${o.address}`.slice(0, 160)); }
    else if (b.status === 'packed' && !had?.packed_at) tellCustomer(o, 'packed', 'Your order is packed', 'It leaves for your home soon.');
    return done; }, 'admin'],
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
];
