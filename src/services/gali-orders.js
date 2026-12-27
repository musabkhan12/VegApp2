'use strict';
// Gali order: neighbours share one delivery.
const { Bad, openSlots, slotFull } = require('../lib/helpers');
const { changed } = require('./orders');
const { notify } = require('./live');
const { one, all, settings, tx, run } = require('../db/connection');
const { tellCustomer } = require('./notifications');

const GALI_KM = 0.5;
const galiOf = (code) => { const g = one('SELECT * FROM galis WHERE code=?', String(code).toUpperCase()); if (!g) throw new Bad('This Gali order was not found', 404); return g; };
const galiOrders = (id) => all("SELECT id,token,name,phone,delivery,status FROM orders WHERE gali_id=? AND status NOT IN('cancelled','unpaid') ORDER BY id", id);
const homes = (l) => new Set(l.map((o) => o.phone)).size; // one house is counted once
function galiInfo(g) { const l = galiOrders(g.id), s = settings(); return { code: g.code, by: g.name.split(' ')[0], place: g.place, lat: g.lat, lng: g.lng, slot: g.slot, need: g.need, free: !!g.free, count: homes(l), who: [...new Map(l.map((o) => [o.phone, o.name.split(' ')[0]])).values()].slice(0, 20), open: openSlots(s).includes(g.slot) && !slotFull(s, g.slot), km: GALI_KM }; }
function galiJoined(g, o) { // after a neighbour ordered: free delivery starts, and everyone hears it
  const l = galiOrders(g.id), n = homes(l), now = !g.free && n >= g.need;
  if (now) tx(() => { run('UPDATE galis SET free=1 WHERE id=?', g.id); run("UPDATE orders SET total=total-delivery,delivery=0 WHERE gali_id=? AND status IN('placed','packed','out')", g.id); });
  const who = o.name.split(' ')[0];
  for (const x of l) if (x.phone !== o.phone) { const t = { id: x.id, token: x.token }; tellCustomer(t, 'gali', now ? 'Delivery is free now!' : `${who} joined your Gali order`, now ? `${n} homes are ordering together. Your new total is on the order page.` : g.free ? `${n} homes are ordering together.` : `${g.need - n} more ${g.need - n === 1 ? 'home' : 'homes'} for free delivery.`); changed(t); }
  notify('gali:' + g.id);
}

module.exports = { GALI_KM, galiOf, galiOrders, homes, galiInfo, galiJoined };
