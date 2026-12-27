'use strict';
// Refunds through Razorpay.
const { Bad } = require('../lib/helpers');
const { RZP } = require('../config');
const { changed } = require('./orders');
const { one, run } = require('../db/connection');
const { tellCustomer, rupees } = require('./notifications');

async function refund(id) { // safe to press twice: Razorpay keeps one refund for one key
  const o = one('SELECT * FROM orders WHERE id=?', Number(id));
  if (!o || !['refund_due', 'refunding'].includes(o.pay_status)) throw new Bad('No refund is due');
  if (!RZP.id || !RZP.secret || !o.rzp_payment) throw new Bad('Razorpay is not connected for this payment. Send the refund yourself, then mark it as sent.');
  const at = `${RZP.base}/v1/payments/${encodeURIComponent(o.rzp_payment)}/refund`, Authorization = 'Basic ' + Buffer.from(`${RZP.id}:${RZP.secret}`).toString('base64');
  let j;
  try {
    const r = o.refund_id ? await fetch(`${at}s/${encodeURIComponent(o.refund_id)}`, { signal: AbortSignal.timeout(15000), headers: { Authorization } })
      : await fetch(at, { method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', Authorization, 'X-Refund-Idempotency': `order-refund-${o.id}-${o.rzp_payment}-${o.refund_try}`.replace(/[^\w-]/g, '') }, body: JSON.stringify({ amount: o.total * 100 }) });
    j = await r.json();
    if (!r.ok) throw new Bad('Razorpay said: ' + String(j.error?.description || r.status).slice(0, 200), 502);
  } catch (e) { if (e instanceof Bad) throw e; throw new Bad('Razorpay did not answer. Press Refund again in a minute. The money cannot go twice.', 502); }
  if (j.status === 'failed') { run("UPDATE orders SET pay_status='refund_due',refund_id=NULL,refund_try=refund_try+1 WHERE id=?", o.id); throw new Bad('Razorpay could not complete this refund. Check it in your Razorpay dashboard.', 502); }
  run('UPDATE orders SET pay_status=?,refund_id=? WHERE id=?', j.status === 'processed' ? 'refunded' : 'refunding', String(j.id), o.id);
  changed(one('SELECT * FROM orders WHERE id=?', o.id));
  if (o.pay_status === 'refund_due') tellCustomer(o, 'refund', `Refund of ${rupees(o.total)} sent`, 'Your bank can take a few days to show it.');
  return { ok: true, done: j.status === 'processed' };
}

module.exports = { refund };
