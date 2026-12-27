'use strict';
const crypto = require('crypto');
const { galiInfo, galiOf } = require('../services/gali-orders');
const { limit, ipOf, Bad, openSlots, slotFull, num, km, str } = require('../lib/helpers');
const { note } = require('../services/notifications');
const { saveWeekly, publicWeekly, weeklyByToken, changeWeekly, dayName } = require('../services/weekly');
const { settings, run } = require('../db/connection');
const { stream } = require('../services/live');

module.exports = [
  ['GET', /^\/api\/gali\/([A-Za-z0-9]{6})$/, (req, res, b, code) => { limit('gali:' + ipOf(req), 300, 36e5); return galiInfo(galiOf(code)); }],
  ['GET', /^\/api\/gali\/([A-Za-z0-9]{6})\/live$/, (req, res, b, code) => stream(req, res, 'gali:' + galiOf(code).id)],
  ['POST', /^\/api\/gali$/, (req, res, b) => {
    limit('newgali:' + ipOf(req), 10, 36e5); const s = settings(); if (!s.galiMin || !s.open) throw new Bad('Gali orders are not open right now');
    if (!openSlots(s).includes(b.slot) || slotFull(s, b.slot)) throw new Bad('That delivery time has closed. Please choose another.');
    const lat = num(b.lat, 'map location', -90, 90, false), lng = num(b.lng, 'map location', -180, 180, false); if (s.lat !== null && km(s.lat, s.lng, lat, lng) > s.radiusKm) throw new Bad(`Sorry, we deliver only within ${s.radiusKm} km of the shop`);
    const code = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[crypto.randomInt(31)]).join('');
    run('INSERT INTO galis(code,at,name,place,lat,lng,slot,need) VALUES(?,?,?,?,?,?,?,?)', code, Date.now(), str(b.name, 'name', 2, 60), str(b.place, 'building or gali name', 3, 60), lat, lng, b.slot, s.galiMin);
    return galiInfo(galiOf(code));
  }],
  ['POST', /^\/api\/weekly$/, (req, res, b) => saveWeekly(req, b)],
  ['GET', /^\/api\/weekly\/([\w-]{24})$/, (req, res, b, t) => publicWeekly(weeklyByToken(t))],
  ['POST', /^\/api\/weekly\/([\w-]{24})$/, (req, res, b, t) => { limit('weekly:' + ipOf(req), 60, 36e5); const w = weeklyByToken(t), n = changeWeekly(w, b); if (['pause', 'stop'].includes(b.do)) note('admin', 'weekly', `${w.name} ${b.do === 'stop' ? 'stopped' : 'paused'} the weekly basket`, `Every ${dayName(w.next)}`, '#weekly'); return publicWeekly(n); }],
];
