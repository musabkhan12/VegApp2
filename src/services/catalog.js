'use strict';
// Checks an item sent by the admin page.
const { str, num } = require('../lib/helpers');

function productFrom(b) {
  return [str(b.name, 'name', 1, 60), str(b.hindi ?? '', 'Local name', 0, 60), str(b.category, 'category', 1, 30), str(b.emoji ?? '', 'Emoji', 0, 16),
    num(b.size, 'pack size', 0.01, 1000, false), str(b.unit, 'unit', 1, 12), num(b.price, 'price', 1, 100000), num(b.cost, 'buying cost', 0, 100000),
    num(b.stock, 'stock', 0, 100000), b.active ? 1 : 0,
    num(b.mrp || 0, 'market price', 0, 100000), str(b.about ?? '', 'Description', 0, 300), str(b.tip ?? '', 'Storage tip', 0, 200)];
}

module.exports = { productFrom };
