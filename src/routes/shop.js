'use strict';
const { shopData } = require('../services/shop');

module.exports = [
  ['GET', /^\/api\/health$/, () => ({ ok: true, v: 7, app: '11.0' })],
  ['GET', /^\/api\/shop$/, () => shopData()],
];
