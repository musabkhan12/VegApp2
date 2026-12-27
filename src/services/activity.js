'use strict';
// The activity log: who changed what.
const { one, run } = require('../db/connection');

const yes = (x, a, b) => x ? a : b, itemName = (id) => one('SELECT name FROM products WHERE id=?', Number(id))?.name || 'an item';
const TOLD = [
  [/^\/api\/admin\/orders\/(\d+)\/refund$/, (b, id) => `Refunded order ${id} through Razorpay`],
  [/^\/api\/admin\/orders\/(\d+)$/, (b, id) => b.refunded ? `Marked order ${id} as refunded` : `Order ${id}: ${{ packed: 'packed', out: 'sent with a rider', cancelled: 'cancelled' }[b.status]}`],
  [/^\/api\/admin\/products\/(\d+)\/quick$/, (b, id) => 'stock' in b ? `${itemName(id)}: stock set to ${b.stock}` : `${itemName(id)}: ${yes(b.active, 'shown', 'hidden')}`],
  [/^\/api\/admin\/products(?:\/(\d+))?$/, (b, id) => `${yes(id, 'Changed', 'Added')} item ${String(b.name).slice(0, 60)}, ₹${b.price}`],
  [/^\/api\/admin\/rates$/, (b) => `Saved today's rates for ${b.rows.length} items`], [/^\/api\/admin\/wastage$/, (b) => `Wrote off ${b.qty} packs of ${itemName(b.id)}`],
  [/^\/api\/admin\/coupons$/, (b) => `Saved coupon ${String(b.code).slice(0, 20).toUpperCase()}`], [/^\/api\/admin\/banners/, (b) => yes(b.remove, 'Deleted a banner', `Saved banner ${String(b.title).slice(0, 50)}`)],
  [/^\/api\/admin\/riders/, (b) => `Saved rider ${String(b.name).slice(0, 60)}`], [/^\/api\/admin\/settings$/, () => 'Changed the shop settings'], [/^\/api\/admin\/password$/, () => 'Changed the admin password'],
  [/^\/api\/admin\/weekly\/(\d+)$/, (b, id) => `Weekly basket ${id}: ${{ pause: 'paused', resume: 'started again', stop: 'stopped' }[b.do]}`], [/^\/api\/admin\/places$/, (b) => `${yes(b.id, 'Corrected', 'Added')} the place ${String(b.name).slice(0, 60)}`], [/^\/api\/admin\/places\/close$/, () => 'Took a place off the map'], [/^\/api\/admin\/places\/open/, () => 'Put a place back on the map'],
  [/^\/api\/admin\/place-tips/, (b) => b.do === 'no' ? "Rejected a customer's map tip" : `Accepted a customer's map tip: ${String(b.name).slice(0, 60)}`], [/^\/api\/admin\/map-names/, (b) => yes(b.remove, 'Removed a map name', `Added ${String(b.name).slice(0, 60)} to the map`)],
  [/^\/api\/admin\/stories/, (b) => yes(b.remove, "Removed a photo of today's sabzi", "Added a photo of today's sabzi")], [/^\/api\/admin\/days$/, (b) => b.remove ? 'Deleted a day from the calendar' : b.key ? `Calendar: ${yes(b.on, 'showing', 'hid')} ${String(b.key).slice(0, 40)}` : `Added ${String(b.name).slice(0, 50)} to the calendar`], [/^\/api\/admin\/rival-fees$/, (b) => b.remove ? `Removed the charges of ${b.app}` : `Checked the charges of ${b.app}`], [/^\/api\/admin\/rivals$/, (b) => `Checked ${b.rows.length} prices in ${b.app}`], [/^\/api\/admin\/issues\/(\d+)$/, (b, id) => `Freshness report, order ${id}: ${{ credit: `gave ₹${b.amount}`, replace: 'sending fresh ones', no: 'closed' }[b.do]}`],
  [/^\/api\/admin\/customers\/(\d+)\/reset$/, (b, id) => `Made a new login code for customer ${id}`],
  [/^\/api\/rider\/orders\/(\d+)\/deliver$/, (b, id) => `Delivered order ${id}`], [/^\/api\/rider\/orders\/(\d+)\/issue$/, (b, id) => `Could not deliver order ${id}: ${String(b.reason).slice(0, 100)}`],
];
function tell(url, body, who) { for (const [re, say] of TOLD) { const m = re.exec(url); if (m) { run('INSERT INTO activity(at,who,what) VALUES(?,?,?)', Date.now(), who, say(body, m[1])); return; } } }

module.exports = { tell };
