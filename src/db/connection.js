'use strict';
// The SQLite database: tables, small query helpers and the shop settings.
const path = require('path');
const { DATA } = require('../config');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(path.join(DATA, 'shop.db'));
db.exec(`
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, hindi TEXT NOT NULL DEFAULT '', category TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '', img TEXT NOT NULL DEFAULT '', size REAL NOT NULL, unit TEXT NOT NULL,
  price INTEGER NOT NULL, cost INTEGER NOT NULL DEFAULT 0, stock INTEGER NOT NULL DEFAULT 0 CHECK(stock>=0),
  active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS riders(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, pin TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1, lat REAL, lng REAL, loc_at INTEGER);
CREATE TABLE IF NOT EXISTS orders(
  id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, req_id TEXT NOT NULL UNIQUE, code TEXT NOT NULL,
  created_at INTEGER NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL,
  lat REAL NOT NULL, lng REAL NOT NULL, slot TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  subtotal INTEGER NOT NULL, delivery INTEGER NOT NULL, total INTEGER NOT NULL, cost INTEGER NOT NULL,
  pay_method TEXT NOT NULL, pay_status TEXT NOT NULL, rzp_order TEXT, rzp_payment TEXT,
  status TEXT NOT NULL, rider_id INTEGER REFERENCES riders(id), delivered_at INTEGER,
  discount INTEGER NOT NULL DEFAULT 0, coupon TEXT, stars INTEGER, review TEXT);
CREATE TABLE IF NOT EXISTS coupons(
  code TEXT PRIMARY KEY, kind TEXT NOT NULL, value INTEGER NOT NULL, max_off INTEGER NOT NULL,
  min_order INTEGER NOT NULL, once INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS orders_rzp ON orders(rzp_order);
CREATE TABLE IF NOT EXISTS order_items(
  order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id),
  name TEXT NOT NULL, size REAL NOT NULL, unit TEXT NOT NULL, qty INTEGER NOT NULL,
  price INTEGER NOT NULL, cost INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS items_order ON order_items(order_id);
CREATE TABLE IF NOT EXISTS wastage(
  id INTEGER PRIMARY KEY, at INTEGER NOT NULL, product_id INTEGER NOT NULL REFERENCES products(id),
  qty INTEGER NOT NULL, cost INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS banners(
  id INTEGER PRIMARY KEY, title TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', color TEXT NOT NULL, img TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, role TEXT NOT NULL, user_id INTEGER, expires INTEGER NOT NULL);
`);
const stmts = new Map();
const q = (sql) => { let s = stmts.get(sql); if (!s) stmts.set(sql, s = db.prepare(sql)); return s; };
const all = (sql, ...a) => q(sql).all(...a);
const one = (sql, ...a) => q(sql).get(...a);
const run = (sql, ...a) => q(sql).run(...a);
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
const DEFAULTS = {
  name: 'Meri Sabzi', phone: '', open: true, minOrder: 149, fee: 25, freeAbove: 399, radiusKm: 4,
  lat: null, lng: null, slots: '07:00-10:00,17:00-20:00', leadMinutes: 60, riderPay: 25, payFeePct: 2, slotMax: 0, notice: '', satKey: '', gullakPct: 0, freshHours: 24, galiMin: 0, stampEvery: 0, stampGift: 0, story: '', ratesAt: 0, rivalFees: {}, days: { off: [], own: [] },
};
function settings() {
  const s = { ...DEFAULTS };
  for (const r of all('SELECT * FROM settings')) if (r.key in s) s[r.key] = JSON.parse(r.value);
  return s;
}
const setKey = (k, v) => run('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, JSON.stringify(v));

module.exports = { db, all, one, run, tx, settings, setKey };
