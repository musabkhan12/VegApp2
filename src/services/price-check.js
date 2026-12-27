'use strict';
// Prices in other apps. The shop types them in, and they hide by themselves when old.
const { DAY } = require('../config');
const { all } = require('../db/connection');

const RIVALS = ['Blinkit', 'Instamart', 'JioMart', 'Local bazaar'], RIVAL_HOURS = 36, FEE_DAYS = 7;
const rivalFees = (s) => Object.fromEntries(Object.entries(s.rivalFees).filter(([, f]) => f.at > Date.now() - FEE_DAYS * DAY)); // what other apps add on top of the items
function rivalPrices() { // each price is changed to our pack size, so 250 g is never compared with 500 g
  const by = {};
  for (const x of all('SELECT r.*,p.size mine FROM rivals r JOIN products p ON p.id=r.product_id WHERE r.at>? ORDER BY r.app', Date.now() - RIVAL_HOURS * 36e5)) (by[x.product_id] ||= []).push({ app: x.app, price: Math.round(x.price / x.size * x.mine), raw: x.price, size: x.size, at: x.at });
  return by;
}

module.exports = { RIVALS, RIVAL_HOURS, rivalFees, rivalPrices };
