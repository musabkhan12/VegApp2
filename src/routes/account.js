'use strict';
const { DAY } = require('../config');
const { all, run, one, tx } = require('../db/connection');
const { otpOn, sendCode, checkCode, useUp } = require('../services/otp');
const { customerOf, mine, placeFrom, NO_PW } = require('../services/customers');
const { hashPw, checkPw, DUMMY } = require('../lib/passwords');
const { limit, ipOf, phone, str, Bad, login, logout } = require('../lib/helpers');
const { pushKeys, subjects, unfollow, follow } = require('../services/notifications');

module.exports = [
  ['GET', /^\/api\/push-key$/, () => ({ key: pushKeys.public })],
  ['POST', /^\/api\/notes$/, (req, res, b) => { // the customer's bell
    const ids = subjects(b); if (!ids.length) return { notes: [] };
    return { notes: all(`SELECT id,at,kind,title,body,link FROM notes WHERE who IN(SELECT value FROM json_each(?)) AND (who NOT LIKE 'item:%' OR at>?) ORDER BY id DESC LIMIT 60`, JSON.stringify(ids), Date.now() - 3 * DAY) };
  }],
  ['POST', /^\/api\/push$/, (req, res, b) => { limit('push:' + ipOf(req), 60, 36e5); if (b.stop) { unfollow(b, 'weekly:%'); unfollow(b, 'item:%'); return unfollow(b, 'order:%'); } if (Array.isArray(b.favs)) run("DELETE FROM push_topics WHERE endpoint=? AND who LIKE 'item:%'", String(b.endpoint)); return follow(b, subjects(b)); }],
  ['GET', /^\/api\/me$/, (req) => { const c = customerOf(req); return c ? mine(c) : { user: null }; }],
  ['POST', /^\/api\/me\/signup$/, (req, res, b) => {
    limit('signup:' + ipOf(req), 10, 36e5);
    const ph = phone(b.phone), name = str(b.name, 'name', 2, 60), pw = str(b.password, 'password (8 or more characters)', 8, 200);
    if (one('SELECT 1 x FROM customers WHERE phone=?', ph)) throw new Bad('This number already has an account. Log in instead.', 409);
    const id = Number(run('INSERT INTO customers(phone,name,pw,created_at) VALUES(?,?,?,?)', ph, name, hashPw(pw), Date.now()).lastInsertRowid);
    login(req, res, 'customer', id);
    return mine(one('SELECT * FROM customers WHERE id=?', id));
  }],
  ['POST', /^\/api\/me\/login$/, (req, res, b) => {
    const ph = phone(b.phone); limit('meip:' + ipOf(req), 30, 15 * 60e3); limit('me:' + ph, 8, 15 * 60e3);
    const c = one('SELECT * FROM customers WHERE phone=?', ph);
    if (!checkPw(String(b.password ?? '').trim().slice(0, 200), c ? c.pw : DUMMY) || !c) throw new Bad('Wrong number or password', 401);
    login(req, res, 'customer', c.id);
    return mine(c);
  }],
  ['GET', /^\/api\/me\/otp$/, (req) => ({ on: otpOn(ipOf(req)) })],
  ['POST', /^\/api\/me\/otp$/, (req, res, b) => sendCode(phone(b.phone), ipOf(req))],
  ['POST', /^\/api\/me\/otp\/check$/, (req, res, b) => {
    const ph = phone(b.phone); limit('otpc:' + ipOf(req), 40, 15 * 60e3); checkCode(ph, b.code);
    let c = one('SELECT * FROM customers WHERE phone=?', ph);
    if (!c && !b.name) return { isNew: true }; // the page asks for the name and sends the code once more
    if (!c) run('INSERT INTO customers(phone,name,pw,verified,created_at) VALUES(?,?,?,1,?)', ph, str(b.name, 'name', 2, 60), NO_PW, Date.now());
    else if (!c.verified) tx(() => { // someone else may have opened this account with the number, so the old password and logins stop here
      run('UPDATE customers SET verified=1,pw=?,reset=0 WHERE id=?', NO_PW, c.id); run("DELETE FROM sessions WHERE role='customer' AND user_id=?", c.id);
    });
    useUp(ph); c = one('SELECT * FROM customers WHERE phone=?', ph);
    login(req, res, 'customer', c.id);
    return mine(c);
  }],
  ['POST', /^\/api\/me\/logout$/, (req, res) => { logout(req, res, 'customer'); return { ok: true }; }],
  ['POST', /^\/api\/me\/places$/, (req, res, b, _, raw, c) => {
    if (!Array.isArray(b.places) || b.places.length > 20) throw new Bad('Too many addresses');
    run('UPDATE customers SET places=? WHERE id=?', JSON.stringify(b.places.map(placeFrom)), c.id);
    return { ok: true };
  }, 'customer'],
  ['POST', /^\/api\/me\/claim$/, (req, res, b, _, raw, c) => { // only this phone knows the secret links of its own orders
    for (const t of (Array.isArray(b.orders) ? b.orders : []).slice(0, 50)) run('UPDATE orders SET customer_id=? WHERE token=? AND customer_id IS NULL', c.id, String(t));
    for (const t of (Array.isArray(b.weekly) ? b.weekly : []).slice(0, 5)) run('UPDATE weekly SET customer_id=? WHERE token=? AND customer_id IS NULL', c.id, String(t));
    return mine(c);
  }, 'customer'],
  ['POST', /^\/api\/me\/profile$/, (req, res, b, _, raw, c) => {
    if (b.password !== undefined) {
      limit('mepw:' + c.id, 8, 15 * 60e3);
      if (!c.reset && c.pw !== NO_PW && !checkPw(String(b.old ?? '').trim().slice(0, 200), c.pw)) throw new Bad('The current password is wrong');
      run('UPDATE customers SET pw=?,reset=0 WHERE id=?', hashPw(str(b.password, 'password (8 or more characters)', 8, 200)), c.id);
      run("DELETE FROM sessions WHERE role='customer' AND user_id=?", c.id); login(req, res, 'customer', c.id); // other phones must log in again
    } else run('UPDATE customers SET name=? WHERE id=?', str(b.name, 'name', 2, 60), c.id);
    return mine(one('SELECT * FROM customers WHERE id=?', c.id));
  }, 'customer'],
  ['POST', /^\/api\/me\/delete$/, (req, res, b, _, raw, c) => {
    limit('mepw:' + c.id, 8, 15 * 60e3);
    if (c.pw !== NO_PW && !checkPw(String(b.password ?? '').trim().slice(0, 200), c.pw)) throw new Bad('Wrong password');
    tx(() => { run('UPDATE orders SET customer_id=NULL WHERE customer_id=?', c.id); run("DELETE FROM sessions WHERE role='customer' AND user_id=?", c.id); run('DELETE FROM customers WHERE id=?', c.id); });
    logout(req, res, 'customer');
    return { ok: true };
  }, 'customer'],
];
