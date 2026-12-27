'use strict';
// The Nanded map: search, what is near a point, what is on the screen, and tips from customers.
const { Bad, num, str, limit, ipOf } = require('../lib/helpers');
const { one, run } = require('../db/connection');
const { placeName, citySearch, findPlace, ownNames, hiddenNames, around, inCity } = require('../services/map');
const P = require('../services/places');
const { customerOf } = require('../services/customers');
const { note } = require('../services/notifications');

const point = (at) => { const [lat, lng] = at.split(',').map(Number); return [num(lat, 'location', -90, 90, false), num(lng, 'location', -180, 180, false)]; };
const pinCode = (v) => { const s = str(v ?? '', 'PIN code', 0, 6); if (s && !/^\d{6}$/.test(s)) throw new Bad('A PIN code has 6 digits'); return s; };
const placeForm = (b) => { // the same checks for a customer's tip and for the shop
  const v = { name: str(b.name, 'name', 2, 80), kind: String(b.kind), address: str(b.address ?? '', 'Address', 0, 200), pin: pinCode(b.pin), lat: num(b.lat, 'map location', -90, 90, false), lng: num(b.lng, 'map location', -180, 180, false) };
  if (!P.KINDS.includes(v.kind)) throw new Bad('Choose what it is'); if (!inCity(v.lat, v.lng)) throw new Bad('Please check: map location. Our map covers only Nanded.'); return v;
};

module.exports = [
  ['GET', /^\/api\/place\/(-?[\d.]+,-?[\d.]+)$/, (req, res, b, at) => placeName(req, ...point(at))],
  ['GET', /^\/api\/city-search\/([^/]{2,80}(?:\/-?[\d.]+,-?[\d.]+)?)$/, (req, res, b, all) => { // "masjid near me/19.17,77.30": the words, then where the customer is
    limit('city:' + ipOf(req), 300, 10 * 60e3); const [t, at] = all.split('/'); return citySearch(t, at ? point(at) : null);
  }],
  ['GET', /^\/api\/find-place\/([^/]{3,80})$/, (req, res, b, t) => findPlace(req, t)],
  ['GET', /^\/api\/map-names$/, () => ({ type: 'FeatureCollection', hide: hiddenNames(), features: ownNames().map((n) => ({ type: 'Feature', properties: { id: n.own, name: n.name, hi: n.hi, kind: n.kind === 'road' ? 'gali' : n.kind, status: n.status }, geometry: { type: 'Point', coordinates: [n.lng, n.lat] } })) })],
  ['GET', /^\/api\/around\/(-?[\d.]+,-?[\d.]+)$/, (req, res, b, at) => { limit('around:' + ipOf(req), 300, 10 * 60e3); return around(...point(at)); }],
  ['GET', /^\/api\/places\/box\/((?:-?[\d.]+,){3}-?[\d.]+\/[a-z,]{2,200})$/, (req, res, b, all) => { // only what is on the screen
    limit('box:' + ipOf(req), 600, 10 * 60e3); const [area, kinds] = all.split('/'), box = area.split(',').map((x) => num(Number(x), 'location', -180, 180, false)); if (!inCity(box[1], box[0]) || !inCity(box[3], box[2])) throw new Bad('Please check: location');
    return { type: 'FeatureCollection', features: P.inBox(...box, kinds.split(',')).map((p) => ({ type: 'Feature', properties: { id: p.id, name: p.name, kind: p.kind }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) };
  }],
  ['GET', /^\/api\/places\/one\/([\w:. '’&()-]{2,90})$/u, (req, res, b, id) => { limit('around:' + ipOf(req), 300, 10 * 60e3); const p = P.byId(id); if (!p) throw new Bad('This place is not on our map any more', 404); return p; }],
  ['POST', /^\/api\/places\/tip$/, (req, res, b) => { // a customer adds a missing place or corrects one. Nothing changes on the map until the shop has checked it
    limit('tip:' + ipOf(req), 8, 60 * 60e3); const v = placeForm(b), what = b.what === 'fix' ? 'fix' : 'add', id = what === 'fix' ? str(b.id, 'place', 2, 90) : null;
    if (id && !P.byId(id)) throw new Bad('This place is not on our map any more', 404); if (one("SELECT COUNT(*) n FROM place_tips WHERE status='open'").n >= 500) throw new Bad('Many tips are waiting. Please try again in a few days.', 429);
    run('INSERT INTO place_tips(at,what,place_id,name,kind,address,pin,lat,lng,note,customer_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)', Date.now(), what, id, v.name, v.kind, v.address, v.pin, v.lat, v.lng, str(b.note ?? '', 'Note', 0, 300), customerOf(req)?.id ?? null);
    note('admin', 'map', what === 'fix' ? `A customer corrected ${v.name}` : `A customer added ${v.name}`, 'Check it on the Places page.', '#places'); return { ok: true };
  }],
];
module.exports.placeForm = placeForm;
