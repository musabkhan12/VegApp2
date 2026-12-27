'use strict';
// Items that are often bought together.
const { DAY } = require('../config');
const { all } = require('../db/connection');

let pairs = { at: 0, map: {} };
function boughtTogether() { // refreshed every 10 minutes, from real orders only
  if (Date.now() - pairs.at > 6e5) {
    const map = {};
    for (const r of all(`SELECT a.product_id a,b.product_id b,COUNT(*) n FROM order_items a JOIN order_items b ON a.order_id=b.order_id AND a.product_id<>b.product_id
      JOIN orders o ON o.id=a.order_id WHERE o.status<>'cancelled' AND o.created_at>? GROUP BY 1,2 HAVING n>1 ORDER BY n DESC LIMIT 2000`, Date.now() - 90 * DAY)) {
      (map[r.a] ??= []).length < 8 && map[r.a].push(r.b);
    }
    pairs = { at: Date.now(), map };
  }
  return pairs.map;
}

module.exports = { boughtTogether };
