'use strict';
// Input checks, dates, rate limits, cookies and sessions.
const crypto = require('crypto');
const { DAY, TRUST_PROXY } = require('../config');
const { one, run } = require('../db/connection');
const { sha } = require('./passwords');

class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
const str = (v, label, min, max) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length < min || s.length > max) throw new Bad(min ? `Please check: ${label}` : `${label} is too long`);
  return s;
};
const num = (v, label, min, max, int = true) => {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) throw new Bad(`Please check: ${label}`);
  return v;
};
const phone = (v) => {
  const d = String(v ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(d)) throw new Bad('Enter a valid 10 digit mobile number');
  return d;
};
const km = (a, b, c, d) => {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
const dayStart = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const slotFull = (s, slot) => s.slotMax > 0 && one("SELECT COUNT(*) n FROM orders WHERE slot=? AND status<>'cancelled'", slot).n >= s.slotMax;
const slotEnd = (slot) => new Date(slot.slice(0, 10) + 'T' + slot.split('-').at(-1)).getTime();
function openSlots(s) {
  const out = [];
  for (const day of [0, 1]) for (const slot of s.slots.split(',')) {
    const [h, m] = slot.split('-')[0].split(':').map(Number);
    const base = dayStart() + day * DAY;
    if (base + (h * 60 + m) * 60e3 > Date.now() + s.leadMinutes * 60e3) out.push(`${ymd(base)} ${slot}`);
  }
  return out;
}
const hits = new Map();
function limit(key, max, ms) {
  const now = Date.now(), h = (hits.get(key) || []).filter((t) => now - t < ms);
  if (h.length >= max) throw new Bad('Too many tries. Please wait and try again.', 429);
  h.push(now); hits.set(key, h);
}
const ipOf = (req) => {
  const f = TRUST_PROXY && req.headers['x-forwarded-for'];
  return f ? f.split(',').pop().trim() : req.socket.remoteAddress;
};
const isHttps = (req) => TRUST_PROXY && String(req.headers['x-forwarded-proto']).split(',').pop().trim() === 'https';
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c.length === 2));
function login(req, res, role, userId) {
  const t = crypto.randomBytes(32).toString('base64url'), days = role === 'admin' ? 7 : 30;
  run('INSERT INTO sessions VALUES(?,?,?,?)', sha(t), role, userId, Date.now() + days * DAY);
  res.setHeader('Set-Cookie', `${role}_sid=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${days * 86400}${isHttps(req) ? '; Secure' : ''}`);
}
function auth(req, role) {
  const t = cookies(req)[role + '_sid'];
  const s = t && one('SELECT * FROM sessions WHERE hash=? AND role=? AND expires>?', sha(t), role, Date.now());
  if (!s) throw new Bad('Please log in', 401);
  if (role === 'rider') {
    const r = one('SELECT * FROM riders WHERE id=? AND active=1', s.user_id);
    if (!r) throw new Bad('Please log in', 401);
    return r;
  }
  if (role === 'customer') { const c = one('SELECT * FROM customers WHERE id=?', s.user_id); if (!c) throw new Bad('Please log in', 401); return c; }
  return s;
}
function logout(req, res, role) {
  const t = cookies(req)[role + '_sid'];
  if (t) run('DELETE FROM sessions WHERE hash=?', sha(t));
  res.setHeader('Set-Cookie', `${role}_sid=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}

module.exports = { Bad, str, num, phone, km, dayStart, ymd, slotFull, slotEnd, openSlots, hits, limit, ipOf, isHttps, login, auth, logout };
