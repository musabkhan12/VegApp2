'use strict';
const { RZP } = require('../config');
const { createOrder, publicOrder } = require('../services/checkout');
const { note, rupees, tellCustomer } = require('../services/notifications');
const { orderByToken, hmacOk, markPaid, cancelOrder, changed, itemsOf, couponOff } = require('../services/orders');
const { roadFor } = require('../services/map');
const { str, Bad, num, limit, ipOf, phone } = require('../lib/helpers');
const { stream } = require('../services/live');
const { tx, run } = require('../db/connection');

module.exports = [
  ['POST', /^\/api\/orders$/, (req, res, b) => createOrder(req, b)],
  ['GET', /^\/api\/orders\/([\w-]{24})\/live$/, (req, res, b, t) => stream(req, res, 'order:' + orderByToken(t).id)],
  ['GET', /^\/api\/orders\/([\w-]{24})\/road$/, (req, res, b, t) => roadFor(orderByToken(t))],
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
      if (o.status === 'placed') { note('admin', 'cancelled', `Order ${o.id} was cancelled by the customer`, `${o.name}, ${rupees(o.total)}`, '#orders'); tellCustomer(o, 'cancelled', 'Your order is cancelled', o.pay_status === 'paid' ? `Your refund of ${rupees(o.total)} is being arranged.` : 'Nothing has to be paid.'); }
    });
    changed(orderByToken(t));
    return publicOrder(orderByToken(t));
  }],
  ['POST', /^\/api\/orders\/([\w-]{24})\/rate$/, (req, res, b, t) => {
    const o = orderByToken(t);
    if (o.status !== 'delivered' || o.stars) throw new Bad('This order cannot be rated now');
    const mine = new Set(itemsOf(o.id).map((i) => i.product_id)), items = Array.isArray(b.items) ? b.items.slice(0, 60) : [];
    tx(() => {
      run('UPDATE orders SET stars=?,review=? WHERE id=?', num(b.stars, 'stars', 1, 5), str(b.review ?? '', 'Review', 0, 300), o.id);
      for (const i of items) if (mine.has(i?.id)) run('INSERT OR REPLACE INTO item_ratings VALUES(?,?,?)', o.id, i.id, num(i.stars, 'stars', 1, 5));
    });
    changed(o);
    return { ok: true };
  }],
  ['POST', /^\/api\/orders\/([\w-]{24})\/issue$/, (req, res, b, t) => { // something in the bag was not fresh
    limit('issue:' + ipOf(req), 10, 36e5); const o = orderByToken(t), its = itemsOf(o.id), pick = its.filter((i) => Array.isArray(b.items) && b.items.includes(i.product_id));
    if (!publicOrder(o).reportUntil) throw new Bad('This order can no longer be reported here. Please message the shop.');
    if (!pick.length) throw new Bad('Choose what was not good');
    run('INSERT INTO issues(order_id,at,items,what) VALUES(?,?,?,?)', o.id, Date.now(), JSON.stringify(pick.map((i) => i.product_id)), str(b.what ?? '', 'Message', 0, 300));
    note('admin', 'trouble', `Order ${o.id}: ${pick.map((i) => i.name).join(', ')} not fresh`.slice(0, 120), `${o.name}. Decide what to give back.`, '#quality'); changed(o);
    return publicOrder(o);
  }],
  ['POST', /^\/api\/coupon$/, (req, res, b) => {
    limit('coupon:' + ipOf(req), 40, 15 * 60e3);
    return couponOff(b.code, num(b.subtotal, 'basket', 1, 1e7), b.phone ? phone(b.phone) : null);
  }],
  ['POST', /^\/api\/razorpay\/webhook$/, (req, res, b, _, raw) => {
    if (!RZP.hook || !hmacOk(RZP.hook, raw, req.headers['x-razorpay-signature'])) throw new Bad('Bad signature', 401);
    const p = b.payload?.payment?.entity;
    if (['payment.captured', 'order.paid'].includes(b.event) && p?.order_id) markPaid(p.order_id, String(p.id));
    const f = b.payload?.refund?.entity;
    if (f?.id && b.event === 'refund.processed') run("UPDATE orders SET pay_status='refunded' WHERE refund_id=? AND pay_status='refunding'", String(f.id));
    if (f?.id && b.event === 'refund.failed') run("UPDATE orders SET pay_status='refund_due',refund_id=NULL,refund_try=refund_try+1 WHERE refund_id=? AND pay_status='refunding'", String(f.id));
    return { ok: true };
  }],
];
