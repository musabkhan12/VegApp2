'use strict';
// Updates in the bell, and alerts to devices that asked for them.
const push = require('../lib/push');
const { one, setKey, run, all, tx } = require('../db/connection');
const { str, Bad } = require('../lib/helpers');

// who is 'admin', 'rider:<id>' or 'order:<id>'
let pushKeys = one("SELECT value FROM settings WHERE key='pushKeys'");
pushKeys = pushKeys && JSON.parse(pushKeys.value);
if (!pushKeys) { pushKeys = push.newKeys(); setKey('pushKeys', pushKeys); }
const CONTACT = process.env.DOMAIN ? `https://${process.env.DOMAIN}` : 'mailto:shop@example.com';
function note(who, kind, title, body = '', link = '') {
  const id = Number(run('INSERT INTO notes(at,who,kind,title,body,link) VALUES(?,?,?,?,?,?)', Date.now(), who, kind, title, body, link).lastInsertRowid);
  for (const s of all('SELECT s.* FROM push_subs s JOIN push_topics t ON t.endpoint=s.endpoint WHERE t.who=? LIMIT 500', who)) {
    push.send(s, { id, title, body, kind, url: (who === 'admin' ? '/admin' : who.startsWith('rider:') ? '/rider' : '/') + link, tag: who === 'admin' ? 'note' + id : who }, pushKeys, CONTACT)
      .then((ok) => { if (!ok) run('DELETE FROM push_subs WHERE endpoint=?', s.endpoint); }).catch(() => {}); // a push service that is down never stops an order
  }
}
const tellCustomer = (o, kind, title, body) => note('order:' + o.id, kind, title, body, '#o/' + o.token);
function follow(b, topics) { // this browser wants alerts about these subjects
  const e = str(b.endpoint, 'alert address', 20, 1000), k = b.keys || {};
  if (!push.goodEndpoint(e) || !push.goodKeys(String(k.p256dh), String(k.auth))) throw new Bad('This browser cannot receive alerts');
  tx(() => {
    run('INSERT INTO push_subs VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,at=excluded.at', e, String(k.p256dh), String(k.auth), Date.now());
    for (const t of topics) run('INSERT OR IGNORE INTO push_topics VALUES(?,?)', e, t);
  });
  return { ok: true };
}
const unfollow = (b, like) => { run('DELETE FROM push_topics WHERE endpoint=? AND who LIKE ?', String(b.endpoint), like); run('DELETE FROM push_subs WHERE endpoint=? AND NOT EXISTS(SELECT 1 FROM push_topics t WHERE t.endpoint=push_subs.endpoint)', String(b.endpoint)); return { ok: true }; };
const ordersFrom = (b) => (Array.isArray(b.orders) ? b.orders : []).slice(0, 50).map((t) => one('SELECT id,token FROM orders WHERE token=?', String(t))).filter(Boolean); // only someone with the secret order link can follow it
const subjects = (b) => [...ordersFrom(b).map((o) => 'order:' + o.id), ...(Array.isArray(b.weekly) ? b.weekly : []).slice(0, 5).map((t) => one('SELECT id FROM weekly WHERE token=?', String(t))).filter(Boolean).map((w) => 'weekly:' + w.id), ...[...new Set(Array.isArray(b.favs) ? b.favs : [])].slice(0, 50).filter(Number.isSafeInteger).map((id) => 'item:' + id)];
function cheaper(id, was, now, name) { // tells people who saved this item, at most twice a day
  if (now > was * 0.95 || one("SELECT 1 x FROM notes WHERE who=? AND at>?", 'item:' + id, Date.now() - 12 * 36e5)) return;
  note('item:' + id, 'drop', `${name} is now ${rupees(now)}`, `It was ${rupees(was)}. You saved this item, so we are telling you first.`, '#saved');
}
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');
function lowStock(ids, before) { // one message when an item becomes low, not one for every order after that
  for (const id of ids) { const p = one('SELECT id,name,stock FROM products WHERE id=?', id), was = before.get(id); if (was >= 6 && p.stock < 6) note('admin', 'stock', p.stock ? `${p.name}: only ${p.stock} left` : `${p.name} is sold out`, 'Add stock or hide it from the shop.', '#items'); }
}
const newOrderNote = (o) => note('admin', 'order', `New order ${o.id}, ${rupees(o.total)}`, `${o.name}, ${one('SELECT COUNT(*) n FROM order_items WHERE order_id=?', o.id).n} items`, '#orders');

module.exports = { pushKeys, note, tellCustomer, follow, unfollow, subjects, cheaper, rupees, lowStock, newOrderNote };
