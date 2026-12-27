'use strict';
// Places a new order, and shows an order to its customer.
const crypto = require('crypto');
const { RZP } = require('../config');
const { customerOf, saved, putIn } = require('./customers');
const { galiOf, GALI_KM, galiOrders, homes, galiJoined } = require('./gali-orders');
const { limit, ipOf, Bad, str, phone, num, km, openSlots, slotFull } = require('../lib/helpers');
const { lowStock, newOrderNote, tellCustomer, rupees } = require('./notifications');
const { notify } = require('./live');
const { payInfo, couponOff, writeOrder, cancelOrder, itemsOf } = require('./orders');
const { settings, one, tx, run } = require('../db/connection');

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
  if (slotFull(s, b.slot)) throw new Bad('That delivery time just filled up. Please choose another.');
  if (!['cod', 'online'].includes(b.method)) throw new Bad('Choose how to pay');
  if (b.method === 'online' && !(RZP.id && RZP.secret)) throw new Bad('Online payment is not available');
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 60) throw new Bad('Your basket is empty');
  if (new Set(b.items.map((i) => i?.id)).size !== b.items.length) throw new Bad('Please refresh your basket');
  const g = b.gali ? galiOf(b.gali) : null;
  if (g) {
    if (b.slot !== g.slot) throw new Bad('Neighbours in a Gali order choose the same delivery time');
    if (b.method !== 'cod') throw new Bad('A Gali order is paid on delivery');
    if (km(g.lat, g.lng, c.lat, c.lng) > GALI_KM) throw new Bad(`This address is more than ${GALI_KM * 1000} m from ${g.place}. Start a Gali order for your own gali.`);
  }
  const who = customerOf(req), before = new Map();
  const o = tx(() => {
    let subtotal = 0, cost = 0;
    const lines = b.items.map((i) => {
      const qty = num(i?.qty, 'quantity', 1, 50), p = one('SELECT * FROM products WHERE id=? AND active=1', num(i.id, 'item', 1, 1e9));
      if (!p) throw new Bad('An item is no longer sold. Please refresh.', 409);
      before.set(p.id, p.stock);
      if (!run('UPDATE products SET stock=stock-? WHERE id=? AND stock>=?', qty, p.id, qty).changes) throw new Bad(p.stock ? `Only ${p.stock} left: ${p.name}` : `Out of stock: ${p.name}`, 409);
      subtotal += qty * p.price; cost += qty * p.cost;
      return [p, qty];
    });
    if (subtotal < s.minOrder) throw new Bad(`Minimum order is ₹${s.minOrder}`);
    const full = g && galiOrders(g.id), galiFree = g && (g.free || homes([...full, { phone: c.phone }]) >= g.need); // read inside tx, so two neighbours at once are both counted
    const delivery = galiFree || subtotal >= s.freeAbove ? 0 : s.fee, cp = b.coupon ? couponOff(b.coupon, subtotal, c.phone) : { code: null, off: 0 };
    const use = b.gullak ? num(b.gullak, 'Gullak amount', 1, 1e6) : 0;
    if (use && !who) throw new Bad('Log in to use your Gullak');
    if (use > (use ? saved(who.id) : 0) || use > subtotal + (g ? 0 : delivery) - cp.off - 1) throw new Bad('Your Gullak has changed. Please check your basket again.', 409);
    const total = subtotal + delivery - cp.off - use;
    // The customer must never be charged a different amount from the one they saw.
    if (b.total !== total) throw new Bad('Prices have changed. Please check your basket again.', 409);
    const online = b.method === 'online', token = crypto.randomBytes(18).toString('base64url');
    const id = writeOrder(c, lines, { token, reqId, slot: b.slot, subtotal, delivery, total, cost, method: b.method, status: online ? 'unpaid' : 'placed', off: cp.off, code: cp.code, customer: who?.id ?? null, weekly: null, gali: g?.id });
    if (use) { run('UPDATE orders SET gullak=? WHERE id=?', use, id); putIn(who.id, -use, `Used on order ${id}`, id); }
    return { id, token, total };
  });
  lowStock(before.keys(), before);
  if (b.method === 'cod') { newOrderNote({ ...o, name: c.name }); tellCustomer(o, 'placed', 'We got your order', `Order ${o.id}, ${rupees(o.total)}. Pay the rider on delivery.`); notify('admin'); }
  if (g) galiJoined(one('SELECT * FROM galis WHERE id=?', g.id), c);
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
  const g = o.gali_id && one('SELECT * FROM galis WHERE id=?', o.gali_id), n = g && homes(galiOrders(g.id));
  const r = o.rider_id && o.status === 'out' ? one('SELECT name,phone,lat,lng,loc_at FROM riders WHERE id=?', o.rider_id) : null;
  const bad = one('SELECT status,amount FROM issues WHERE order_id=?', o.id), until = o.delivered_at ? o.delivered_at + settings().freshHours * 36e5 : 0;
  return {
    gali: g ? { code: g.code, count: n, need: g.need, free: !!g.free } : null, gullak: o.gullak, earned: one('SELECT COALESCE(SUM(amount),0) n FROM gullak WHERE order_id=? AND amount>0', o.id).n, issue: bad || null, reportUntil: o.status === 'delivered' && !bad && until > Date.now() ? until : 0,
    id: o.id, status: o.status, created: o.created_at, packed: o.packed_at, out: o.out_at, delivered: o.delivered_at, cancelled: o.cancelled_at, slot: o.slot, address: o.address, lat: o.lat, lng: o.lng, subtotal: o.subtotal,
    delivery: o.delivery, discount: o.discount, stars: o.stars, total: o.total, method: o.pay_method, payStatus: o.pay_status, code: ['delivered', 'cancelled'].includes(o.status) ? null : o.code,
    items: itemsOf(o.id), review: o.review, pay: o.status === 'unpaid' && o.rzp_order ? payInfo(o) : null,
    rider: r && { name: r.name, phone: r.phone, ...(Date.now() - r.loc_at < 10 * 60e3 ? { lat: r.lat, lng: r.lng, at: r.loc_at } : {}) },
  };
}

module.exports = { createOrder, publicOrder };
