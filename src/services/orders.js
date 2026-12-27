'use strict';
// Orders: stock, payment, status.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { HOLD_MS, DAY, IMG, RZP } = require('../config');
const { STORY_MS } = require('./stories');
const { all, run, one, tx } = require('../db/connection');
const { dropCache } = require('./shop');
const { hits, Bad, str } = require('../lib/helpers');
const { newOrderNote, tellCustomer, rupees } = require('./notifications');
const { notify } = require('./live');
const { putIn } = require('./customers');

const itemsOf = (id) => all('SELECT i.product_id,i.name,i.size,i.unit,i.qty,i.price,p.img,p.emoji FROM order_items i JOIN products p ON p.id=i.product_id WHERE i.order_id=?', id);
const changed = (o) => notify('admin', 'order:' + o.id, ...(o.rider_id ? ['rider:' + o.rider_id] : []));
function cancelOrder(o) { // call inside tx
  for (const i of all('SELECT product_id,qty FROM order_items WHERE order_id=?', o.id)) run('UPDATE products SET stock=stock+? WHERE id=?', i.qty, i.product_id);
  const g = one('SELECT customer_id,gullak FROM orders WHERE id=?', o.id); if (g.gullak && g.customer_id) putIn(g.customer_id, g.gullak, `Back from cancelled order ${o.id}`, o.id);
  run("UPDATE orders SET status='cancelled', cancelled_at=?, pay_status=CASE pay_status WHEN 'paid' THEN 'refund_due' ELSE pay_status END WHERE id=?", Date.now(), o.id);
}
function sweep() {
  const late = all("SELECT id FROM orders WHERE status='unpaid' AND created_at<?", Date.now() - HOLD_MS);
  if (late.length) { tx(() => late.forEach(cancelOrder)); late.forEach(changed); dropCache(); }
  run('DELETE FROM sessions WHERE expires<?', Date.now()); run('DELETE FROM activity WHERE at<?', Date.now() - 180 * DAY); run('DELETE FROM notes WHERE at<?', Date.now() - 60 * DAY);
  for (const x of all('SELECT id,img FROM stories WHERE at<?', Date.now() - 2 * STORY_MS)) { run('DELETE FROM stories WHERE id=?', x.id); fs.rmSync(path.join(IMG, x.img), { force: true }); }
  for (const [k, v] of hits) if (Date.now() - v[v.length - 1] > 36e5) hits.delete(k);
}
function markPaid(rzpOrder, paymentId) {
  tx(() => {
    const o = one('SELECT * FROM orders WHERE rzp_order=?', rzpOrder);
    if (!o || o.pay_status !== 'pending') return;
    // Money that arrives after the order was cancelled must go back to the customer.
    if (o.status === 'cancelled') run("UPDATE orders SET pay_status='refund_due', rzp_payment=? WHERE id=?", paymentId, o.id);
    else run("UPDATE orders SET pay_status='paid', status='placed', rzp_payment=? WHERE id=?", paymentId, o.id);
    setImmediate(() => { changed(o); if (o.status !== 'cancelled') { newOrderNote(o); tellCustomer(o, 'paid', 'Payment received', `We got ${rupees(o.total)} for order ${o.id}. We will start packing soon.`); } });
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
  return { code, off: Math.max(0, Math.min(off, subtotal - 1)), rule: { kind: c.kind, value: c.value, max: c.max_off, min: c.min_order } };
}
function writeOrder(c, lines, o) { // call inside tx
  const id = Number(run(`INSERT INTO orders(token,req_id,code,created_at,name,phone,address,lat,lng,slot,note,subtotal,delivery,total,cost,pay_method,pay_status,status,discount,coupon,customer_id,weekly_id,gali_id)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, o.token, o.reqId, String(crypto.randomInt(1000, 10000)), Date.now(), c.name, c.phone, c.address, c.lat, c.lng,
  o.slot, c.note, o.subtotal, o.delivery, o.total, o.cost, o.method, 'pending', o.status, o.off, o.code, o.customer, o.weekly, o.gali ?? null).lastInsertRowid);
  for (const [p, qty] of lines) run('INSERT INTO order_items VALUES(?,?,?,?,?,?,?,?)', id, p.id, p.name, p.size, p.unit, qty, p.price, p.cost);
  return id;
}

module.exports = { itemsOf, changed, cancelOrder, sweep, markPaid, hmacOk, orderByToken, payInfo, couponOff, writeOrder };
