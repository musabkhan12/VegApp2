'use strict';
// The list of places in Nanded: search in four languages, what is near, and what is inside the part of the map on the screen.
// Base places come from free map data (map/places.db, all "unverified"). The table map_names holds what the shop added or corrected, and wins over the base.
const { all } = require('../db/connection');
const { places: file } = require('./map-data');
const { plain, sound, bones, far, read } = require('./words');

const M_LAT = 111000, M_LNG = 105000, CELL = .005; // one grid square is about 550 metres
const metres = (a, b, c, d) => Math.hypot((a - c) * M_LAT, (b - d) * M_LNG);
const SIGHTS = new Set(['hospital', 'school', 'college', 'temple', 'mosque', 'gurudwara', 'church', 'vihara', 'train', 'bus', 'park', 'stadium', 'police', 'statue', 'hall', 'market', 'vegmarket', 'cinema', 'monument', 'fort', 'ghat', 'air']); // names a rider will recognise
const KINDS = ['gali', 'road', 'area', 'village', 'society', 'market', 'vegmarket', 'hall', 'mosque', 'temple', 'gurudwara', 'church', 'vihara', 'hospital', 'medical', 'school', 'college', 'food', 'hotel', 'grocery', 'shop', 'bus', 'train', 'public', 'office', 'police', 'bank', 'fuel', 'park'];
const cellOf = (lat, lng) => Math.floor(lng / CELL) + ',' + Math.floor(lat / CELL);
const base = file ? file.prepare('SELECT * FROM places').all().map((p) => ({ ...p, status: 'unverified' })) : [];

/* ---------- the index: every word of every name, and a grid for "near" ---------- */
let index = null;
function touch() { index = null; answers.clear(); } // after the shop changed a place
function build() {
  const own = all('SELECT * FROM map_names ORDER BY id DESC'), over = new Set(own.map((n) => n.base).filter(Boolean));
  const list = [...own.filter((n) => !n.hidden).map((n) => ({ ...n, id: 'n:' + n.id, own: n.id, kind: n.kind === 'gali' ? 'road' : n.kind, area: '', weight: 70, updated: n.updated_at ? new Date(n.updated_at).toISOString().slice(0, 10) : '' })), ...base.filter((p) => !over.has(p.id)).map((p) => ({ ...p }))];
  const vocab = new Map(), grid = new Map(), put = (m, k, v) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
  list.forEach((p, i) => {
    put(grid, cellOf(p.lat, p.lng), p); p.names = [p.name, p.hi, p.ur, ...String(p.alt || '').split('|')].filter(Boolean);
    const words = new Set(); for (const n of p.names) { const w = plain(n).split(' ').filter(Boolean); w.forEach((x, j) => { words.add(sound(x)); if (w[j + 1]) words.add(sound(x + w[j + 1])); }); }
    p.count = plain(p.name).split(' ').filter((w) => w !== 'nanded').length; for (const w of words) put(vocab, w, i);
  });
  index = { list, vocab, grid, byId: new Map(list.map((p) => [p.id, p])) };
  const zones = list.filter((p) => p.kind === 'area' || p.kind === 'village');
  for (const p of list) if (p.own) p.area = p.kind === 'area' ? p.name : nearest(zones, p.lat, p.lng, 1000)?.name || '';
  return index;
}
const get = () => index || build();
const nearest = (list, lat, lng, max) => { let b = null, d = max; for (const p of list) { const m = metres(lat, lng, p.lat, p.lng); if (m < d) { d = m; b = p; } } return b; };
function near(lat, lng, max, test) { // places within max metres, nearest first
  const { grid } = get(), r = Math.ceil(max / (CELL * M_LNG)), cx = Math.floor(lng / CELL), cy = Math.floor(lat / CELL), out = [];
  for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) for (const p of grid.get(x + ',' + y) || []) { if (test && !test(p)) continue; const m = metres(lat, lng, p.lat, p.lng); if (m <= max) out.push({ p, m }); }
  return out.sort((a, b) => a.m - b.m);
}
function closest(lat, lng, n, test) { let l = []; for (const max of [600, 1500, 4000, 12000, 30000]) { l = near(lat, lng, max, test); if (l.length >= n) break; } return l.slice(0, n); }
function pinAt(lat, lng) { // the PIN code that most places around here have. Only a suggestion: the customer checks it
  const l = near(lat, lng, 600, (p) => p.pin).slice(0, 15), n = {}; for (const x of l) n[x.p.pin] = (n[x.p.pin] || 0) + 1;
  const [pin, votes] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || ['', 0]; return votes >= 3 && votes / l.length >= .7 ? pin : '';
}
const show = (p, m) => ({ id: p.id, name: p.name, hi: p.hi || '', ur: p.ur || '', alt: p.alt ? p.alt.split('|').filter(Boolean) : [], kind: p.kind, area: p.area && p.area !== p.name ? p.area : '', address: p.address || '', pin: p.pin || '', lat: p.lat, lng: p.lng, status: p.status, source: p.source, updated: p.updated, ...(m === undefined ? {} : { m: Math.round(m) }) });

/* ---------- search ---------- */
const answers = new Map(); // the last 500 answers
function wordHits(w, bone, short) { // short: a long word that became two letters says too little to match on 
  const { vocab } = get(), hits = new Map(), max = w.length > 7 ? 2 : w.length > 3 ? 1 : 0, wb = bone || w.length > 4 ? bones(w) : ''; if (short) return hits;
  for (const [v, list] of vocab) {
    let s = 0;
    if (v === w) s = 1; else if (v.startsWith(w) && w.length > 1) s = .9 - Math.min(.2, (v.length - w.length) * .02);
    else if (max && v[0] === w[0]) { const d = far(w, v, max); if (d <= max) s = d === 1 ? (w.length > 5 ? .76 : .64) : .6; else if (w.length > 4 && v.length > w.length && far(w, v.slice(0, w.length), 1) <= 1) s = .62; }
    if (bone && s < .74 && wb.length > 1 && bones(v) === wb) s = .74;
    if (s) for (const i of list) if (s > (hits.get(i) || 0)) hits.set(i, s);
  }
  return hits;
}
function match(input, bone) { // [{ p, s }], best first. Every word must fit
  if (!input.length) return []; const words = input.map((x) => x.s);
  const { list } = get(), per = input.map((x) => wordHits(x.s, bone, x.s.length < 3 && x.w.length > 3)), join = words.slice(1).map((w, i) => wordHits(words[i] + w, bone)), total = new Map();
  for (const h of [...per, ...join]) for (const i of h.keys()) if (!total.has(i)) {
    let sum = 0, low = 1; for (let k = 0; k < words.length; k++) { const one = per[k].get(i) || 0, two = join[k]?.get(i) || 0; if (two > .7 && two + .01 > (one + (per[k + 1]?.get(i) || 0)) / 2) { sum += two * 2; low = Math.min(low, two); k++; } else { if (!one) { sum = 0; break; } sum += one; low = Math.min(low, one); } }
    total.set(i, sum ? [sum / words.length, low] : [0, 0]);
  }
  return [...total].filter(([, [s]]) => s > 0).map(([i, [s, low]]) => { const p = list[i]; return { p, low, s: s + Math.min(.12, p.weight / 800) + (words.length >= p.count ? .08 : 0) }; }).sort((a, b) => b.s - a.s || a.p.name.length - b.p.name.length);
}
const isZone = (p) => ['area', 'village', 'road', 'society'].includes(p.kind);
const TYPE_KINDS = { area: ['area', 'village', 'society'], hospital: ['hospital'], public: ['public', 'office'], food: ['food'], medical: ['medical'], vegmarket: ['vegmarket'], market: ['market', 'vegmarket'] };
function search(text, at, n = 10) {
  const key = plain(text) + '|' + String(text).trim().toLowerCase() + '|' + (at ? at.map((x) => x.toFixed(3)) : '') + '|' + n; if (answers.has(key)) return answers.get(key);
  const r = find(text, at, n); if (answers.size >= 500) answers.delete(answers.keys().next().value); answers.set(key, r); return r;
}
/* Answer: places (best first), type (a kind, when the customer asked for one), missing (nothing has this name), more (others of that type, never shown as the answer), needPlace (we need to know where they are) */
function find(text, at, n) {
  const q = read(text), kinds = q.type ? TYPE_KINDS[q.type] || [q.type] : null, ofType = (p) => kinds.includes(p.kind), out = (l, more = {}) => ({ places: l, type: q.type, missing: false, more: [], ...more });
  const seen = new Set(), tidy = (l) => l.filter(({ p }) => { const k = sound(plain(p.name).replace(/ /g, '')) + '|' + p.kind + cellOf(p.lat, p.lng); return seen.has(k) ? false : seen.add(k); }).slice(0, n).map(({ p, m }) => show(p, m ?? (at && q.near ? metres(at[0], at[1], p.lat, p.lng) : undefined)));
  if (q.here) return at ? out([], { here: true }) : out([], { needPlace: true, here: true });
  if (q.pin && !q.words.length) { const l = get().list.filter((p) => (p.kind === 'area' || p.kind === 'society' || p.kind === 'village') && (p.pin || pinAt(p.lat, p.lng)) === q.pin).sort((a, b) => b.weight - a.weight); return out(tidy(l.map((p) => ({ p })))); }
  const best = () => get().list.filter(ofType).sort((a, b) => b.weight - a.weight).map((p) => ({ p }));
  if (q.type && !q.rest.length) return q.near && !at ? out(tidy(best()), { needPlace: true }) : out(tidy(q.near ? closest(at[0], at[1], n * 2, ofType) : best()));
  const rest = q.rest.map((x) => x.s); if (!q.words.length) return out([]);
  let hits = match(q.words, q.bone).map((x) => ({ ...x, s: x.s + (q.type && ofType(x.p) ? .1 : 0) }));
  if (q.type) { // "mk function hall": halls called mk. "hospital shri nagar": hospitals close to Shri Nagar
    const named = match(q.rest, q.bone), have = new Set(hits.map((x) => x.p.id));
    hits = [...hits, ...named.filter((x) => ofType(x.p) && !have.has(x.p.id)).map((x) => ({ ...x, s: x.s - .05 }))].sort((a, b) => b.s - a.s);
    const zone = named.find((x) => isZone(x.p) && x.s > .85); if (zone && !['area', 'road', 'society'].includes(q.type) && !(hits[0]?.s > 1.1)) { const l = near(zone.p.lat, zone.p.lng, 1200, ofType); if (l.length) return out(tidy([...hits.filter((x) => x.s > .9 && ofType(x.p)).slice(0, 3), ...l.map(({ p }) => ({ p }))]), { around: zone.p.name }); }
  }
  const top = hits[0]?.s || 0, sure = hits.some((x) => x.low >= .7); if (sure) hits = hits.filter((x) => x.low >= .7); hits = hits.filter((x) => x.s > top - .42);
  if (q.near && at) hits.sort((a, b) => metres(at[0], at[1], a.p.lat, a.p.lng) - metres(at[0], at[1], b.p.lat, b.p.lng));
  if (sure) return out(tidy(hits));
  const guess = hits.length > 0, more = q.type && !guess ? tidy((at ? closest(at[0], at[1], 5, ofType) : best().slice(0, 5))) : tidy(hits.slice(0, 5));
  const inAddress = get().list.filter((p) => p.address && rest.length && rest.every((w) => (' ' + (p.sounds ??= plain(p.address).split(' ').map(sound).join(' ')) + ' ').includes(' ' + w + ' ')) && (!q.type || ofType(p))).slice(0, 5).map((p) => ({ p }));
  return out([], { missing: true, guess, inAddress: rest.join('').length > 3 ? tidy(inAddress) : [], more });
}
function inBox(w, s, e, n, kinds, max = 1500) { // only what is on the screen
  const out = [], { grid } = get();
  for (let x = Math.floor(w / CELL); x <= Math.floor(e / CELL); x++) for (let y = Math.floor(s / CELL); y <= Math.floor(n / CELL); y++) for (const p of grid.get(x + ',' + y) || []) if (p.lng >= w && p.lng <= e && p.lat >= s && p.lat <= n && (!kinds || kinds.includes(p.kind))) out.push(p);
  return out.sort((a, b) => b.weight - a.weight).slice(0, max);
}
const byId = (id) => { const p = get().byId.get(id); return p ? show(p) : null; };
const counts = () => { const c = { all: 0, verified: 0, community: 0, unverified: 0 }; for (const p of get().list) { c.all++; c[p.status]++; } return c; };
const everything = () => get().list;
const hidden = () => { const m = new Map(base.map((p) => [p.id, p.name])); return all('SELECT base FROM map_names WHERE base IS NOT NULL').map((n) => m.get(n.base)).filter(Boolean); }; // names on the drawn map that the shop has replaced or closed

module.exports = { KINDS, SIGHTS, metres, touch, search, near, closest, nearest, pinAt, inBox, byId, counts, everything, hidden, show, base };
