'use strict';
// The numbers on Admin > Today.
const { DAY } = require('../config');
const { dayStart, ymd } = require('../lib/helpers');
const { settings, one, all } = require('../db/connection');

function summary() {
  const s = settings(), d = dayStart();
  const r = one(`SELECT COUNT(*) n, COALESCE(SUM(total),0) sales, COALESCE(SUM(cost),0) cost,
    COALESCE(SUM(CASE WHEN pay_method='online' THEN total ELSE 0 END),0) online FROM orders WHERE status='delivered' AND delivered_at>=?`, d);
  const waste = one('SELECT COALESCE(SUM(cost),0) c FROM wastage WHERE at>=?', d).c;
  const rider = r.n * s.riderPay, fees = Math.round(r.online * s.payFeePct / 100);
  const week = [];
  for (let i = 6; i >= 0; i--) week.push({ day: ymd(d - i * DAY), sales: one("SELECT COALESCE(SUM(total),0) s FROM orders WHERE status='delivered' AND delivered_at>=? AND delivered_at<?", d - i * DAY, d - i * DAY + DAY).s });
  return {
    week, low: all('SELECT id,name,stock FROM products WHERE active=1 AND stock<6 ORDER BY stock LIMIT 12'), delivered: r.n, sales: r.sales, goods: r.cost, waste, rider, fees, profit: r.sales - r.cost - waste - rider - fees, cash: r.sales - r.online,
    mandi: all(`SELECT i.name,i.unit,SUM(i.qty*i.size) need FROM order_items i JOIN orders o ON o.id=i.order_id
      WHERE o.status='placed' GROUP BY i.product_id,i.name,i.unit ORDER BY i.name`),
  };
}

module.exports = { summary };
