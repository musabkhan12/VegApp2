'use strict';
// The data of the shop page, built once and reused until something changes.
const { RZP, DAY } = require('../config');
const { boughtTogether } = require('./suggestions');
const { facts, stories } = require('./stories');
const { openSlots, slotFull } = require('../lib/helpers');
const { rivalPrices, rivalFees } = require('./price-check');
const { settings, all } = require('../db/connection');

let shopCache = null;
function shopData() {
  if (shopCache && Date.now() - shopCache.at < 15000) return shopCache.data;
  const s = settings(), open = openSlots(s), full = open.filter((x) => slotFull(s, x));
  const rivals = rivalPrices();
  const data = {
    v: 7, days: s.days, facts: facts(), stories: stories(), galiMin: s.galiMin, stampEvery: s.stampEvery, stampGift: s.stampGift, story: s.story, ratesAt: s.ratesAt, rivalFees: rivalFees(s), gullakPct: s.gullakPct, freshHours: s.freshHours, name: s.name, times: s.slots.split(','), sat: !!s.satKey, phone: s.phone, open: s.open, minOrder: s.minOrder, fee: s.fee, freeAbove: s.freeAbove, radiusKm: s.radiusKm, lat: s.lat, lng: s.lng, notice: s.notice,
    slots: open.filter((x) => !full.includes(x)), full, online: !!(RZP.id && RZP.secret), together: boughtTogether(),
    coupons: all('SELECT code,kind,value,max_off,min_order,once FROM coupons WHERE active=1 AND shown=1 ORDER BY min_order'),
    banners: all('SELECT id,title,text,color,img,link FROM banners WHERE active=1 ORDER BY id DESC'),
    products: all(`SELECT p.id,p.name,hindi,category,emoji,img,p.size,p.unit,p.price,mrp,about,tip,MIN(stock,20) stock, r.rating, COALESCE(r.n,0) ratings, COALESCE(s.sold,0) sold FROM products p
      LEFT JOIN (SELECT product_id, ROUND(AVG(stars),1) rating, COUNT(*) n FROM item_ratings GROUP BY 1) r ON r.product_id=p.id
      LEFT JOIN (SELECT i.product_id, SUM(i.qty) sold FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.status='delivered' AND o.created_at>? GROUP BY 1) s ON s.product_id=p.id
      WHERE active=1 ORDER BY p.id`, Date.now() - 30 * DAY).map((p) => rivals[p.id] ? { ...p, rivals: rivals[p.id] } : p),
  };
  shopCache = { at: Date.now(), data };
  return data;
}
const dropCache = () => { shopCache = null; }; // after any change, the next visitor gets fresh data

module.exports = { shopData, dropCache };
