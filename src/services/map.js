'use strict';
// The Nanded map: tiles, search, what is near a point, and the road to a door.
const { Bad, limit, ipOf, km } = require('../lib/helpers');
const { city } = require('./map-data');
const { findRoad, hasRoads } = require('./router');
const { all, settings, one } = require('../db/connection');

const places = new Map();
let placeTurn = Promise.resolve(), waiting = 0;
const GEO = process.env.GEOCODER_URL ?? 'https://nominatim.openstreetmap.org';
// The Nanded map is a file inside the app, so it opens fast, needs no outside service and works for as-you-type search.
const CITY = { w: 77.2, s: 19.05, e: 77.42, n: 19.25, name: 'Nanded' };
const inCity = (lat, lng) => lat >= CITY.s && lat <= CITY.n && lng >= CITY.w && lng <= CITY.e;
const tileOf = city?.prepare('SELECT data FROM tiles WHERE z=? AND x=? AND y=?');
const plain = (t) => String(t).toLowerCase().normalize('NFC').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/sh/g, 's').replace(/w/g, 'v').replace(/([a-z])\1/g, '$1').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim(); // so "shree nagar" also finds "Shri Nagar"
const spots = city ? city.prepare('SELECT name,kind,lat,lng,weight FROM places').all().map((p) => { const [name, hi = ''] = p.name.split('|'); return { ...p, name, hi, key: ' ' + plain(`${name} ${hi}`) }; }) : [];
const areaSpots = spots.filter((p) => p.kind === 'area' || p.kind === 'village'), marks = spots.filter((p) => p.weight > 80 || (!['area', 'village', 'road', 'shop', 'medical'].includes(p.kind) && p.weight >= 22 && /hospital|school|college|mandir|temple|gurud|masjid|church|station|stand|office|garden|park|stadium|police|statue|tower|bridge|hall|library/i.test(p.name))); // only names a rider will recognise
/* Every lane has our own gali number, "G12" in "Shri Nagar", because free map data has the lines but no names. Counted by tools/nanded-2-build.py. */
const M_LAT = 111000, M_LNG = 105000, CELL = .002, galis = [], grid = new Map();
if (city?.prepare("SELECT 1 x FROM sqlite_master WHERE name='galis'").get()) for (const g of city.prepare('SELECT * FROM galis').all()) {
  const line = JSON.parse(g.line), it = { area: g.area, no: g.no, len: g.len, homes: g.homes, joins: g.joins ? g.joins.split('|') : [], big: g.big, more: g.more ? g.more.split(',').map(Number) : [], lat: g.lat, lng: g.lng, line, key: ' ' + plain(`${g.area} g${g.no} gali ${g.no}`) };
  galis.push(it);
  for (const part of line) for (let i = 1; i < part.length; i++) { // every small square of the map remembers the pieces of lane inside it
    const [a, b] = [part[i - 1], part[i]], x0 = Math.floor(Math.min(a[0], b[0]) / CELL), x1 = Math.floor(Math.max(a[0], b[0]) / CELL), y0 = Math.floor(Math.min(a[1], b[1]) / CELL), y1 = Math.floor(Math.max(a[1], b[1]) / CELL);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ',' + y; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([it, a, b]); }
  }
}
function galiAt(lat, lng, max = 45) { // the lane nearest to a point
  let best = null, d = max; const cx = Math.floor(lng / CELL), cy = Math.floor(lat / CELL);
  for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const [it, a, b] of grid.get(x + ',' + y) || []) {
    const ax = (a[0] - lng) * M_LNG, ay = (a[1] - lat) * M_LAT, bx = (b[0] - lng) * M_LNG, by = (b[1] - lat) * M_LAT, dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(ax + t * dx, ay + t * dy);
    if (q < d) { d = q; best = it; }
  }
  return best;
}
const metres = (a, b, c, d) => Math.hypot((a - c) * 111000, (b - d) * 105000);
const nearestOf = (list, lat, lng, max) => list.reduce((best, p) => { const d = metres(lat, lng, p.lat, p.lng); return d < best.d ? { p, d } : best; }, { p: null, d: max }).p;
function sendTile(res, z, x, y) {
  const row = tileOf?.get(z, x, y);
  const head = { 'Content-Type': 'application/x-protobuf', 'Cache-Control': 'public, max-age=2592000' };
  if (!row) { res.writeHead(204, head); return res.end(); }
  res.writeHead(200, { ...head, 'Content-Encoding': 'gzip', 'Content-Length': row.data.length }); res.end(row.data);
}
const ownNames = () => all('SELECT * FROM map_names ORDER BY id DESC'); // names the shop added itself
const ownSpots = () => ownNames().map((n) => ({ ...n, kind: n.kind === 'gali' ? 'road' : n.kind, weight: 70, key: ' ' + plain(`${n.name} ${n.hi}`) }));
function around(lat, lng) { // what is at this point: colony, gali and what is close by
  if (!city || !inCity(lat, lng)) return { inside: false };
  const own = ownSpots(), list = [...own, ...spots], d = (p) => Math.round(metres(lat, lng, p.lat, p.lng)), pick = (l, max, n) => l.map((p) => ({ p, d: d(p) })).filter((x) => x.d <= max).sort((a, b) => a.d - b.d).slice(0, n);
  const area = pick(list.filter((p) => p.kind === 'area' || p.kind === 'village'), 1200, 1)[0]?.p, road = pick(list.filter((p) => p.kind === 'road'), 250, 1)[0]?.p, seen = new Set();
  const near = pick(list.filter((p) => !['area', 'village', 'road'].includes(p.kind)), 700, 60).filter((x) => !seen.has(x.p.name) && seen.add(x.p.name)), kinds = {};
  for (const x of near) if (!kinds[x.p.kind]) kinds[x.p.kind] = x;
  const close = [...near.slice(0, 3), ...['hospital', 'medical', 'school', 'temple', 'mosque', 'gurudwara', 'bank', 'bus'].map((k) => kinds[k]).filter(Boolean)];
  const g = galiAt(lat, lng, 90), shop = settings(), own1 = own.filter((p) => p.kind === 'road').map((p) => ({ p, d: d(p) })).sort((a, b) => a.d - b.d)[0];
  const gali = g && { no: g.no, area: g.area, len: g.len, homes: g.homes, joins: g.joins, more: g.more, line: g.line, name: own1 && own1.d < 90 ? own1.p.name : '' };
  return { inside: true, area: g?.area || area?.name || '', road: road?.name || '', gali: gali || null, km: shop.lat === null ? null : +km(shop.lat, shop.lng, lat, lng).toFixed(1), within: shop.lat === null ? null : km(shop.lat, shop.lng, lat, lng) <= shop.radiusKm, near: [...new Set(close)].sort((a, b) => a.d - b.d).slice(0, 8).map((x) => ({ name: x.p.name, hi: x.p.hi || '', kind: x.p.kind, m: x.d, lat: x.p.lat, lng: x.p.lng })) };
}
async function sendPhoto(req, res, z, x, y) { // satellite pictures from Esri with the shop's own key. The key stays on the server.
  const { satKey } = settings(); if (!satKey) throw new Bad('Not found', 404); limit('sat:' + ipOf(req), 1500, 10 * 60e3);
  const w = 360 / 2 ** z, west = x * w - 180, lat = (t) => Math.atan(Math.sinh(Math.PI * (1 - 2 * t / 2 ** z))) * 180 / Math.PI;
  if (z > 19 || west > CITY.e || west + w < CITY.w || lat(y) < CITY.s || lat(y + 1) > CITY.n) { res.writeHead(204); return res.end(); }
  const r = await fetch(`${process.env.SATELLITE_URL || 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer'}/tile/${z}/${y}/${x}?token=${encodeURIComponent(satKey)}`, { signal: AbortSignal.timeout(10000) }).catch(() => null), type = r?.headers.get('content-type') || '';
  if (!r?.ok || !/^image\/(jpeg|png|webp)$/.test(type)) throw new Bad('The satellite picture did not load', 502);
  const buf = Buffer.from(await r.arrayBuffer()); res.writeHead(200, { 'Content-Type': type, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=86400' }); res.end(buf);
}
function citySearch(text) {
  const words = plain(text).split(' ').filter((w) => w && w !== 'nanded'); if (!words.length) return [];
  const areaOf = (p) => { const a = p.kind === 'area' || p.kind === 'village' ? null : nearestOf(areaSpots, p.lat, p.lng, 1500); return a && a.name !== p.name ? a.name : ''; };
  const found = new Set(), num = /^g?(\d+)$/.exec(words.at(-1))?.[1];
  if (num && words.length > 1) { // "shri nagar g12" or "shrinagar gali 12"
    const where = words.slice(0, -1).filter((w) => !/^g(ali|alli)?$/.test(w)), hit = where.length ? galis.filter((g) => g.no === +num && where.every((w) => g.key.includes(' ' + w))).slice(0, 5) : [];
    if (hit.length) return hit.map((g) => ({ name: `Gali G${g.no}, ${g.area}`, hi: '', area: g.area, kind: 'road', lat: g.lat, lng: g.lng }));
  }
  return [...ownSpots(), ...spots].filter((p) => words.every((w) => p.key.includes(' ' + w))).sort((a, b) => b.weight - a.weight || a.name.length - b.name.length)
    .filter((p) => { const k = p.key + p.lat.toFixed(2); return found.has(k) ? false : found.add(k); }).slice(0, 8).map((p) => ({ name: p.name, hi: p.hi, area: areaOf(p), kind: p.kind, lat: p.lat, lng: p.lng }));
}
async function placeName(req, lat, lng) {
  if (city && inCity(lat, lng)) {
    const own = ownSpots(), a = nearestOf([...own.filter((p) => p.kind === 'area'), ...areaSpots], lat, lng, 1200), g = nearestOf(own.filter((p) => p.kind === 'road'), lat, lng, 90), m = nearestOf(marks, lat, lng, 220);
    const n = galiAt(lat, lng);
    return { text: [g?.name || (n && 'Gali G' + n.no), n?.area || a?.name, 'Nanded'].filter(Boolean).join(', '), near: m && m.name !== a?.name ? m.name : '', inside: true };
  }
  if (city) return { text: 'Outside Nanded', near: '', inside: false };
  return outsidePlace(req, lat, lng);
}
async function outsidePlace(req, lat, lng) { // the free service allows one request a second for the whole shop
  if (!GEO) return { text: '' };
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (places.has(key)) return { text: places.get(key) };
  limit('place:' + ipOf(req), 30, 10 * 60e3);
  if (waiting > 5) return { text: '' };
  waiting++;
  const mine = placeTurn.then(async () => {
    try {
      const r = await fetch(`${GEO}/reverse?format=jsonv2&zoom=17&lat=${lat}&lon=${lng}`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': `sabzi-app/3 (${process.env.DOMAIN || 'local test'})`, 'Accept-Language': 'en' } });
      const a = r.ok ? (await r.json()).address || {} : {};
      const text = [...new Set([a.road || a.neighbourhood, a.suburb || a.village, a.city || a.town || a.county])].filter(Boolean).join(', ');
      if (places.size > 5000) places.clear();
      if (r.ok) places.set(key, text);
      return { text };
    } catch { return { text: '' }; } finally { waiting--; }
  });
  placeTurn = mine.then(() => new Promise((ok) => setTimeout(ok, 1100)));
  return mine;
}
const ROUTER = process.env.ROUTER_URL || ''; // only if you want an outside road service instead of our own
const roads = new Map(); // order id -> the last road, so one delivery asks only a few times
async function roadFor(o) {
  const r = o.rider_id && o.status === 'out' ? one('SELECT lat,lng FROM riders WHERE id=? AND loc_at>?', o.rider_id, Date.now() - 10 * 60e3) : null;
  if (!r?.lat) return { line: null };
  if (!ROUTER) return (hasRoads && findRoad(r.lat, r.lng, o.lat, o.lng)) || { line: null };
  const had = roads.get(o.id); if (had && (Date.now() - had.at < 60e3)) return had.road;
  if (waiting > 5) return had?.road || { line: null };
  waiting++;
  const p = (n) => Number(n).toFixed(4); // about 10 metres: enough for a road, without giving away the exact door
  const mine = placeTurn.then(async () => {
    try {
      const a = await fetch(`${ROUTER}/route/v1/driving/${p(r.lng)},${p(r.lat)};${p(o.lng)},${p(o.lat)}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'sabzi-app/3' } });
      const j = await a.json(), w = j.routes?.[0]; if (!a.ok || !(w?.geometry?.coordinates?.length > 1)) throw new Error();
      const road = { line: w.geometry.coordinates, km: w.distance / 1000, mins: w.duration / 60 * 1.3 }; // city traffic is slower than the map thinks
      if (roads.size > 500) roads.clear(); roads.set(o.id, { at: Date.now(), road }); return road;
    } catch { roads.set(o.id, { at: Date.now(), road: { line: null } }); return { line: null }; } finally { waiting--; }
  });
  placeTurn = mine.then(() => new Promise((ok) => setTimeout(ok, 1100)));
  return mine;
}
async function findPlace(req, text) { // the customer types an area or street and the map goes there
  const own = citySearch(text); if (own.length || !GEO) return { places: own };
  limit('find:' + ipOf(req), 20, 10 * 60e3);
  if (waiting > 5) throw new Bad('The map search is busy. Try again in a moment.', 429);
  waiting++;
  const s = settings(), box = city ? `&bounded=1&viewbox=${CITY.w},${CITY.n},${CITY.e},${CITY.s}` : s.lat === null ? '' : `&viewbox=${s.lng - 0.4},${s.lat + 0.4},${s.lng + 0.4},${s.lat - 0.4}`; // nearby places first
  const mine = placeTurn.then(async () => {
    try {
      const r = await fetch(`${GEO}/search?format=jsonv2&limit=5&countrycodes=in${box}&q=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': `sabzi-app/3 (${process.env.DOMAIN || 'local test'})`, 'Accept-Language': 'en' } });
      if (!r.ok) throw new Error();
      return { places: (await r.json()).map((p) => ({ name: String(p.display_name), lat: Number(p.lat), lng: Number(p.lon) })) };
    } catch { throw new Bad('The map search did not answer. Move the map by hand instead.', 502); } finally { waiting--; }
  });
  placeTurn = mine.catch(() => {}).then(() => new Promise((ok) => setTimeout(ok, 1100)));
  return mine;
}

module.exports = { CITY, sendTile, ownNames, around, sendPhoto, citySearch, placeName, roadFor, findPlace };
