'use strict';
// Admin > Places: check what customers sent, correct a place, close it, or add one.
const { Bad, str } = require('../lib/helpers');
const { all, one, run, tx } = require('../db/connection');
const P = require('../services/places');
const { placeForm } = require('./map');

const full = (b) => ({ ...placeForm(b), alt: str(b.alt ?? '', 'Other names', 0, 200).split(/[|,]/).map((x) => x.trim()).filter(Boolean).join('|'), hi: str(b.hi ?? '', 'Hindi or Marathi name', 0, 80), ur: str(b.ur ?? '', 'Urdu name', 0, 80) });
function write(v, { own, base, source, status, hidden = 0 }) { // own = a row of ours, base = the free map row it replaces
  const row = own ? one('SELECT * FROM map_names WHERE id=?', own) : base ? one('SELECT * FROM map_names WHERE base=?', base) : null; if (own && !row) throw new Bad('This place is not on the map any more', 404);
  if (row) run('UPDATE map_names SET name=?,alt=?,hi=?,ur=?,kind=?,address=?,pin=?,lat=?,lng=?,source=?,status=?,hidden=?,updated_at=? WHERE id=?', v.name, v.alt, v.hi, v.ur, v.kind, v.address, v.pin, v.lat, v.lng, source || row.source, status, hidden, Date.now(), row.id);
  else {
    if (one('SELECT COUNT(*) n FROM map_names').n >= 5000) throw new Bad('The map is full. Remove some places first.');
    run('INSERT INTO map_names(base,name,alt,hi,ur,kind,address,pin,lat,lng,source,status,hidden,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', base || null, v.name, v.alt, v.hi, v.ur, v.kind, v.address, v.pin, v.lat, v.lng, source || 'Shop', status, hidden, Date.now());
  }
  P.touch();
}
const which = (id) => String(id || '').startsWith('n:') ? { own: Number(id.slice(2)) } : id ? { base: id } : {}; // "n:12" is ours, everything else is from the free map
const state = (s) => { if (!['verified', 'community'].includes(s)) throw new Bad('Choose if you have checked this place'); return s; };

module.exports = [
  ['GET', /^\/api\/admin\/places$/, () => ({ counts: P.counts(), kinds: P.KINDS, closed: all('SELECT id,name,kind FROM map_names WHERE hidden=1 ORDER BY id DESC LIMIT 100'),
    tips: all("SELECT t.*,c.name who FROM place_tips t LEFT JOIN customers c ON c.id=t.customer_id WHERE t.status='open' ORDER BY t.id LIMIT 100").map((t) => ({ ...t, now: t.place_id ? P.byId(t.place_id) : null, twin: P.near(t.lat, t.lng, 60, (p) => p.kind === t.kind && p.id !== t.place_id).slice(0, 3).map((x) => P.show(x.p, x.m)) })),
    own: P.everything().filter((p) => p.own).slice(0, 300).map((p) => P.show(p)) }), 'admin'],
  ['POST', /^\/api\/admin\/places$/, (req, res, b) => { // add or correct
    const id = b.id ? String(b.id) : ''; if (id && !P.byId(id)) throw new Bad('This place is not on the map any more', 404);
    write(full(b), { ...which(id), source: 'Shop', status: state(b.status) }); return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/places\/close$/, (req, res, b) => { // closed, or never existed. A row of the free map is hidden, one of ours is deleted
    const p = P.byId(String(b.id)); if (!p) throw new Bad('This place is not on the map any more', 404); const w = which(p.id), row = w.own && one('SELECT base FROM map_names WHERE id=?', w.own);
    if (w.own && !row.base) { run('DELETE FROM map_names WHERE id=?', w.own); P.touch(); } else write({ ...p, alt: p.alt.join('|') }, { ...w, status: 'verified', hidden: 1 });
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/places\/open\/(\d+)$/, (req, res, b, id) => { run('DELETE FROM map_names WHERE id=? AND hidden=1', Number(id)); P.touch(); return { ok: true }; }, 'admin'],
  ['POST', /^\/api\/admin\/place-tips\/(\d+)$/, (req, res, b, id) => {
    const t = one("SELECT * FROM place_tips WHERE id=? AND status='open'", Number(id)); if (!t) throw new Bad('This tip is already answered', 404);
    tx(() => {
      if (b.do !== 'no') { const target = t.place_id && P.byId(t.place_id) ? which(t.place_id) : {}; write(full(b), { ...target, source: 'Customer', status: state(b.do) }); }
      run('UPDATE place_tips SET status=?,done_at=? WHERE id=?', b.do === 'no' ? 'no' : 'yes', Date.now(), t.id);
    });
    return { ok: true };
  }, 'admin'],
];
