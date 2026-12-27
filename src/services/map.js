'use strict';
// The Nanded map: tiles, search, what is near a point, and the road to a door.
const { Bad, limit, ipOf, km } = require('../lib/helpers');
const { city } = require('./map-data');
const { findRoad, hasRoads } = require('./router');
const { settings, one } = require('../db/connection');
const P = require('./places');
const { plain, sound } = require('./words');

const places = new Map();
let placeTurn = Promise.resolve(), waiting = 0;
const GEO = process.env.GEOCODER_URL ?? 'https://nominatim.openstreetmap.org';
// The Nanded map is a file inside the app, so it opens fast, needs no outside service and works for as-you-type search.
const CITY = { w: 77.2, s: 19.05, e: 77.42, n: 19.25, name: 'Nanded' };
const inCity = (lat, lng) => lat >= CITY.s && lat <= CITY.n && lng >= CITY.w && lng <= CITY.e;
const tileOf = city?.prepare('SELECT data FROM tiles WHERE z=? AND x=? AND y=?');
/* Every lane has our own gali number, "G12" in "Shri Nagar", because free map data has the lines but no names. Counted by tools/nanded-2-build.py. */
const M_LAT = 111000, M_LNG = 105000, CELL = .002, galis = [], grid = new Map();
if (city?.prepare("SELECT 1 x FROM sqlite_master WHERE name='galis'").get()) for (const g of city.prepare('SELECT * FROM galis').all()) {
  const line = JSON.parse(g.line), it = { area: g.area, no: g.no, len: g.len, homes: g.homes, joins: g.joins ? g.joins.split('|') : [], big: g.big, more: g.more ? g.more.split(',').map(Number) : [], lat: g.lat, lng: g.lng, line, key: plain(g.area).split(' ').map(sound).join('') };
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
const metres = P.metres;
function sendTile(res, z, x, y) {
  const row = tileOf?.get(z, x, y);
  const head = { 'Content-Type': 'application/x-protobuf', 'Cache-Control': 'public, max-age=2592000' };
  if (!row) { res.writeHead(204, head); return res.end(); }
  res.writeHead(200, { ...head, 'Content-Encoding': 'gzip', 'Content-Length': row.data.length }); res.end(row.data);
}
const isArea = (p) => p.kind === 'area' || p.kind === 'village', isRoad = (p) => p.kind === 'road', ownRoad = (lat, lng) => P.near(lat, lng, 90, (p) => p.own && isRoad(p))[0]?.p;
const ownNames = () => P.everything().filter((p) => p.own); // names the shop added or corrected itself
const hiddenNames = () => P.hidden();
const mark = (p) => P.SIGHTS.has(p.kind) && (p.own || p.weight >= 26) && p.name.length < 42; // only names a rider will recognise
function around(lat, lng) { // what is at this point: colony, gali and what is close by
  if (!city || !inCity(lat, lng)) return { inside: false };
  const area = P.near(lat, lng, 1200, isArea)[0]?.p, road = P.near(lat, lng, 250, isRoad)[0]?.p, seen = new Set();
  const near = P.near(lat, lng, 700, (p) => !isArea(p) && !isRoad(p)).filter((x) => !seen.has(x.p.name) && seen.add(x.p.name)).slice(0, 60), kinds = {};
  for (const x of near) if (!kinds[x.p.kind]) kinds[x.p.kind] = x;
  const close = [...near.slice(0, 3), ...['hospital', 'medical', 'school', 'temple', 'mosque', 'gurudwara', 'church', 'vihara', 'bank', 'bus'].map((k) => kinds[k]).filter(Boolean)];
  const g = galiAt(lat, lng, 90), shop = settings(), own = ownRoad(lat, lng), away = shop.lat === null ? null : km(shop.lat, shop.lng, lat, lng);
  const gali = g && { no: g.no, area: g.area, len: g.len, homes: g.homes, joins: g.joins, more: g.more, line: g.line, name: own?.name || '' };
  return { inside: true, area: g?.area || area?.name || '', road: road?.name || '', pin: P.pinAt(lat, lng), gali: gali || null, km: away === null ? null : +away.toFixed(1), within: away === null ? null : away <= shop.radiusKm, near: [...new Set(close)].sort((a, b) => a.m - b.m).slice(0, 8).map((x) => P.show(x.p, x.m)) };
}
async function sendPhoto(req, res, z, x, y) { // satellite pictures from Esri with the shop's own key. The key stays on the server.
  const { satKey } = settings(); if (!satKey) throw new Bad('Not found', 404); limit('sat:' + ipOf(req), 1500, 10 * 60e3);
  const w = 360 / 2 ** z, west = x * w - 180, lat = (t) => Math.atan(Math.sinh(Math.PI * (1 - 2 * t / 2 ** z))) * 180 / Math.PI;
  if (z > 19 || west > CITY.e || west + w < CITY.w || lat(y) < CITY.s || lat(y + 1) > CITY.n) { res.writeHead(204); return res.end(); }
  const r = await fetch(`${process.env.SATELLITE_URL || 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer'}/tile/${z}/${y}/${x}?token=${encodeURIComponent(satKey)}`, { signal: AbortSignal.timeout(10000) }).catch(() => null), type = r?.headers.get('content-type') || '';
  if (!r?.ok || !/^image\/(jpeg|png|webp)$/.test(type)) throw new Bad('The satellite picture did not load', 502);
  const buf = Buffer.from(await r.arrayBuffer()); res.writeHead(200, { 'Content-Type': type, 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=86400' }); res.end(buf);
}
function citySearch(text, at) {
  const words = plain(text).split(' ').filter((w) => w && w !== 'nanded'), num = /^g?(\d{1,3})$/.exec(words.at(-1))?.[1]; if (!words.length && !plain(text)) return { places: [], type: '', missing: false, more: [] };
  if (num && words.length > 1) { // "shri nagar g12" or "shrinagar gali 12"
    const where = words.slice(0, -1).filter((w) => !/^g(ali|alli)?$/.test(w)).map(sound).join(''), hit = where ? galis.filter((g) => g.no === +num && g.key.startsWith(where)).slice(0, 5) : [];
    if (hit.length) return { places: hit.map((g) => ({ id: '', name: `Gali G${g.no}, ${g.area}`, hi: '', ur: '', alt: [], area: g.area, address: '', pin: P.pinAt(g.lat, g.lng), kind: 'road', lat: g.lat, lng: g.lng, status: 'numbered', source: 'Our own gali number' })), type: 'road', missing: false, more: [] };
  }
  return P.search(text, at);
}
async function placeName(req, lat, lng) {
  if (city && inCity(lat, lng)) {
    const n = galiAt(lat, lng), a = n?.area || P.near(lat, lng, 1200, isArea)[0]?.p.name || '', own = ownRoad(lat, lng), road = P.near(lat, lng, 60, isRoad)[0]?.p, m = P.near(lat, lng, 220, mark)[0]?.p;
    const street = own?.name || (n && 'Gali G' + n.no) || road?.name || '';
    return { text: [street, a, 'Nanded'].filter(Boolean).join(', '), near: m && m.name !== a ? m.name : '', street, area: a, pin: P.pinAt(lat, lng), inside: true };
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
  const own = citySearch(text); if (own.places.length || !GEO) return own;
  const key = 'find:' + plain(text); if (places.has(key)) return { ...own, places: places.get(key) }; // the free service asks us to keep its answers
  limit('find:' + ipOf(req), 20, 10 * 60e3);
  if (waiting > 5) throw new Bad('The map search is busy. Try again in a moment.', 429);
  waiting++;
  const s = settings(), box = city ? `&bounded=1&viewbox=${CITY.w},${CITY.n},${CITY.e},${CITY.s}` : s.lat === null ? '' : `&viewbox=${s.lng - 0.4},${s.lat + 0.4},${s.lng + 0.4},${s.lat - 0.4}`; // nearby places first
  const mine = placeTurn.then(async () => {
    try {
      const r = await fetch(`${GEO}/search?format=jsonv2&limit=5&countrycodes=in${box}&q=${encodeURIComponent(text)}`, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': `sabzi-app/3 (${process.env.DOMAIN || 'local test'})`, 'Accept-Language': 'en' } });
      if (!r.ok) throw new Error();
      const l = (await r.json()).map((p) => { const [name, ...rest] = String(p.display_name).split(', '); return { id: '', name, hi: '', ur: '', alt: [], kind: 'place', area: '', address: rest.join(', '), pin: String(p.address?.postcode || ''), lat: Number(p.lat), lng: Number(p.lon), status: 'unverified', source: 'OpenStreetMap search' }; });
      if (places.size > 5000) places.clear(); places.set(key, l); return { ...own, places: l };
    } catch { throw new Bad('The map search did not answer. Move the map by hand instead.', 502); } finally { waiting--; }
  });
  placeTurn = mine.catch(() => {}).then(() => new Promise((ok) => setTimeout(ok, 1100)));
  return mine;
}

module.exports = { CITY, inCity, sendTile, ownNames, hiddenNames, around, sendPhoto, citySearch, placeName, roadFor, findPlace };
