'use strict';
// Customer accounts.
const { all, one, run } = require('../db/connection');
const { auth, str, phone, num } = require('../lib/helpers');

const NO_PW = 'otp'; // this customer logs in with a code and has no password
const customerOf = (req) => { try { return auth(req, 'customer'); } catch { return null; } }; // null = shopping without an account
const mine = (c) => ({ user: { name: c.name, phone: c.phone, reset: !!c.reset, noPw: c.pw === NO_PW, verified: !!c.verified }, places: JSON.parse(c.places),
  orders: all("SELECT token FROM orders WHERE customer_id=? AND status<>'unpaid' ORDER BY id DESC LIMIT 50", c.id).map((o) => o.token),
  weekly: all("SELECT token FROM weekly WHERE customer_id=? AND status<>'ended' ORDER BY id DESC LIMIT 5", c.id).map((w) => w.token),
  stamps: one("SELECT COUNT(*) n FROM orders WHERE customer_id=? AND status='delivered'", c.id).n,
  gullak: { balance: saved(c.id), rows: all('SELECT at,amount,why FROM gullak WHERE customer_id=? ORDER BY id DESC LIMIT 30', c.id) } });
/* Gullak: savings a customer earns on delivered orders and spends on the next one. The balance is always the sum of its rows. */
const saved = (id) => one('SELECT COALESCE(SUM(amount),0) n FROM gullak WHERE customer_id=?', id).n;
const putIn = (customer, amount, why, order) => run('INSERT INTO gullak(customer_id,at,amount,why,order_id) VALUES(?,?,?,?,?)', customer, Date.now(), amount, why, order);
const placeFrom = (a) => ({ id: str(a?.id, 'address', 1, 64), label: str(a.label ?? 'Home', 'Label', 0, 20), name: str(a.name, 'name', 2, 60), phone: phone(a.phone),
  address: str(a.address, 'house number and address', 8, 300), lat: num(a.lat, 'map location', -90, 90, false), lng: num(a.lng, 'map location', -180, 180, false),
  ...Object.fromEntries(Object.entries({ house: 160, street: 80, area: 80, mark: 80, pin: 6, tell: 160 }).map(([k, n]) => [k, str(a[k] ?? '', 'address', 0, n)])), sure: a.sure ? 1 : 0 }); // the parts of the address, and if the customer confirmed the gate

module.exports = { NO_PW, customerOf, mine, saved, putIn, placeFrom };
