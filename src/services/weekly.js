'use strict';
// Weekly baskets.
const crypto = require('crypto');
const { customerOf } = require('./customers');
const { dropCache } = require('./shop');
const { note, rupees, lowStock, newOrderNote } = require('./notifications');
const { notify } = require('./live');
const { settings, one, all, run, tx } = require('../db/connection');
const { writeOrder } = require('./orders');
const { ymd, Bad, num, str, phone, km, limit, ipOf, openSlots } = require('../lib/helpers');

const EVENING = 4 * 36e5; // the order is made at 8 PM the evening before, at that day's prices
const madeAt = (next) => new Date(next + 'T00:00').getTime() - EVENING;
const addDays = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return ymd(x.getTime()); };
const dayName = (d) => new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long' });
const dayText = (d) => new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
function firstDate(weekday, from = Date.now()) { let d = addDays(ymd(from), 1); while (new Date(d + 'T12:00').getDay() !== weekday || madeAt(d) <= from) d = addDays(d, 1); return d; }
function after(w, from = Date.now()) { let d = addDays(w.next, 7 * w.every); while (madeAt(d) <= from) d = addDays(d, 7 * w.every); return d; }
const slotFor = (s, slot) => { const l = s.slots.split(','); return l.includes(slot) ? slot : l[0]; };
function weeklyPrice(w, s = settings()) { // what it would cost today, with what can be delivered
  const lines = [], missing = []; let subtotal = 0, cost = 0;
  for (const i of JSON.parse(w.items)) {
    const p = one('SELECT * FROM products WHERE id=?', i.id), qty = p?.active ? Math.min(i.qty, p.stock) : 0;
    if (qty) { lines.push([p, qty]); subtotal += qty * p.price; cost += qty * p.cost; }
    if (qty < i.qty) missing.push(p?.name || 'An item');
  }
  const delivery = subtotal >= s.freeAbove ? 0 : s.fee;
  return { lines, missing, subtotal, cost, delivery, total: subtotal + delivery };
}
const weeklyItems = (v) => {
  if (!Array.isArray(v) || !v.length || v.length > 60 || new Set(v.map((i) => i?.id)).size !== v.length) throw new Bad('Choose what goes in the basket');
  return v.map((i) => { const id = num(i.id, 'item', 1, 1e9), qty = num(i.qty, 'quantity', 1, 50); if (!one('SELECT 1 x FROM products WHERE id=? AND active=1', id)) throw new Bad('An item is no longer sold. Please refresh.', 409); return { id, qty }; });
};
function weeklyFrom(b, s) { // checks everything a customer can choose
  const v = { name: str(b.name, 'name', 2, 60), phone: phone(b.phone), address: str(b.address, 'house number and address', 8, 300), note: str(b.note ?? '', 'Note', 0, 200), lat: num(b.lat, 'map location', -90, 90, false), lng: num(b.lng, 'map location', -180, 180, false),
    items: weeklyItems(b.items), day: num(b.day, 'day', 0, 6), slot: String(b.slot), every: num(b.every, 'how often', 1, 2) };
  if (s.lat !== null && km(s.lat, s.lng, v.lat, v.lng) > s.radiusKm) throw new Bad(`Sorry, we deliver only within ${s.radiusKm} km of the shop`);
  if (!s.slots.split(',').includes(v.slot)) throw new Bad('Choose a delivery time');
  const sum = v.items.reduce((a, i) => a + i.qty * one('SELECT price FROM products WHERE id=?', i.id).price, 0);
  if (sum < s.minOrder) throw new Bad(`The basket must be at least ₹${s.minOrder}`);
  return v;
}
const weeklyByToken = (t) => { const w = one('SELECT * FROM weekly WHERE token=?', t); if (!w) throw new Bad('Weekly basket not found', 404); return w; };
function publicWeekly(w) {
  const s = settings(), e = weeklyPrice(w, s);
  return { token: w.token, status: w.status, next: w.next, day: new Date(w.next + 'T12:00').getDay(), slot: slotFor(s, w.slot), every: w.every, name: w.name, phone: w.phone, address: w.address, lat: w.lat, lng: w.lng, note: w.note, madeAt: madeAt(w.next),
    items: JSON.parse(w.items), total: e.total, delivery: e.delivery, missing: e.missing, orders: all('SELECT token FROM orders WHERE weekly_id=? ORDER BY id DESC LIMIT 10', w.id).map((o) => o.token) };
}
const tellWeekly = (w, title, body) => note('weekly:' + w.id, 'weekly', title, body, '#weekly');
function saveWeekly(req, b) {
  limit('weekly:' + ipOf(req), 20, 36e5);
  const s = settings(), v = weeklyFrom(b, s);
  if (one("SELECT COUNT(*) n FROM weekly WHERE phone=? AND status<>'ended'", v.phone).n >= 3) throw new Bad('This number already has 3 weekly baskets. Change one of them instead.');
  const token = crypto.randomBytes(18).toString('base64url'), next = firstDate(v.day);
  const id = Number(run('INSERT INTO weekly(token,created_at,customer_id,name,phone,address,lat,lng,note,items,slot,every,next) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', token, Date.now(), customerOf(req)?.id ?? null, v.name, v.phone, v.address, v.lat, v.lng, v.note, JSON.stringify(v.items), v.slot, v.every, next).lastInsertRowid), w = one('SELECT * FROM weekly WHERE id=?', id);
  tellWeekly(w, 'Your weekly basket is set', `The first one comes on ${dayText(next)}. You can skip or change it until 8 PM the evening before.`);
  note('admin', 'weekly', `New weekly basket, every ${v.every === 2 ? 'second ' : ''}${dayName(next)}`, `${v.name}, ${v.items.length} items, first on ${dayText(next)}`, '#weekly'); notify('admin');
  return publicWeekly(w);
}
function changeWeekly(w, b) { // skip, pause, resume, stop, or a full change
  if (w.status === 'ended') throw new Bad('This weekly basket was stopped');
  if (b.do === 'skip') { if (w.status !== 'on') throw new Bad('Start the basket again first'); run("UPDATE weekly SET next=?,told='' WHERE id=?", after(w), w.id); }
  else if (b.do === 'pause') run("UPDATE weekly SET status='paused' WHERE id=?", w.id);
  else if (b.do === 'resume') run("UPDATE weekly SET status='on',told='',next=? WHERE id=?", madeAt(w.next) > Date.now() ? w.next : firstDate(new Date(w.next + 'T12:00').getDay()), w.id);
  else if (b.do === 'stop') run("UPDATE weekly SET status='ended' WHERE id=?", w.id);
  else if (b.do === 'change') {
    const v = weeklyFrom(b, settings()), same = new Date(w.next + 'T12:00').getDay() === v.day && madeAt(w.next) > Date.now();
    run('UPDATE weekly SET name=?,phone=?,address=?,lat=?,lng=?,note=?,items=?,slot=?,every=?,next=?,told=? WHERE id=?', v.name, v.phone, v.address, v.lat, v.lng, v.note, JSON.stringify(v.items), v.slot, v.every, same ? w.next : firstDate(v.day), same ? w.told : '', w.id);
  } else throw new Bad('Please try again');
  notify('admin'); return one('SELECT * FROM weekly WHERE id=?', w.id);
}
function runWeekly(now = Date.now()) { // every minute: remind in the morning, make the order in the evening
  const s = settings();
  for (const w of all("SELECT * FROM weekly WHERE status='on' AND next<=? ORDER BY next,id LIMIT 200", addDays(ymd(now), 1))) try {
    const due = madeAt(w.next), slot = `${w.next} ${slotFor(s, w.slot)}`, when = dayText(w.next);
    if (now < due) {
      if (now >= due - 10 * 36e5 && w.told !== w.next) { run('UPDATE weekly SET told=? WHERE id=?', w.next, w.id); const e = weeklyPrice(w, s); tellWeekly(w, 'Your weekly basket comes tomorrow', `About ${rupees(e.total)} today. Skip or change it before 8 PM.`); }
      continue;
    }
    const e = weeklyPrice(w, s), why = !s.open ? 'the shop is closed' : !openSlots(s).includes(slot) ? 'the delivery time had already passed' : e.subtotal < s.minOrder ? 'too few of its items are in stock' : s.lat !== null && km(s.lat, s.lng, w.lat, w.lng) > s.radiusKm ? 'the address is outside our delivery area' : '';
    const next = after(w, now);
    if (why) {
      run('UPDATE weekly SET next=? WHERE id=?', next, w.id); tellWeekly(w, `No weekly basket on ${dayName(w.next)}`, `We are sorry: ${why}. The next one comes on ${dayText(next)}.`);
      note('admin', 'trouble', `Weekly basket for ${w.name} was not made`, `${when}: ${why}.`, '#weekly'); continue;
    }
    const before = new Map(e.lines.map(([p]) => [p.id, p.stock])), token = crypto.randomBytes(18).toString('base64url');
    const id = tx(() => { // one order for one date, even if the server restarts in the middle
      for (const [p, qty] of e.lines) run('UPDATE products SET stock=stock-? WHERE id=?', qty, p.id);
      run('UPDATE weekly SET next=? WHERE id=?', next, w.id);
      return writeOrder(w, e.lines, { token, reqId: `weekly-${w.id}-${w.next}`, slot, subtotal: e.subtotal, delivery: e.delivery, total: e.total, cost: e.cost, method: 'cod', status: 'placed', off: 0, code: null, customer: w.customer_id, weekly: w.id });
    });
    dropCache(); lowStock(before.keys(), before); newOrderNote({ id, total: e.total, name: `${w.name} (weekly basket)` }); notify('admin');
    tellWeekly(w, 'Your weekly basket is ordered', `Order ${id}, ${rupees(e.total)}, for ${when}.${e.missing.length ? ` Not available this time: ${e.missing.join(', ')}.` : ''}`);
  } catch (e) { console.error('Weekly basket', w.id, e.message); }
}

module.exports = { dayName, dayText, weeklyPrice, weeklyByToken, publicWeekly, tellWeekly, saveWeekly, changeWeekly, runWeekly };
