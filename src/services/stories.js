'use strict';
// True numbers about the shop and today's mandi photos.
const { DAY } = require('../config');
const { all, one } = require('../db/connection');
const { slotEnd } = require('../lib/helpers');

function facts() {
  const d = all("SELECT delivered_at,slot,stars FROM orders WHERE status='delivered' ORDER BY id DESC LIMIT 500"), starred = d.filter((o) => o.stars), out = {};
  if (d.length >= 10) { out.delivered = one("SELECT COUNT(*) n FROM orders WHERE status='delivered'").n; out.onTime = Math.round(d.filter((o) => o.delivered_at <= slotEnd(o.slot)).length / d.length * 100); }
  if (starred.length >= 5) { out.stars = Math.round(starred.reduce((a, o) => a + o.stars, 0) / starred.length * 10) / 10; out.ratings = starred.length; }
  return out;
}
const STORY_MS = DAY; // today's mandi photos hide after a day, so an old photo is never shown as today's
const stories = () => all('SELECT id,at,img,text,product_id product FROM stories WHERE at>? ORDER BY id', Date.now() - STORY_MS);

module.exports = { facts, STORY_MS, stories };
