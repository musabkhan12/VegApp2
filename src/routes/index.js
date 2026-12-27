'use strict';
// Every address of the API. One route is [method, address, function, who may call it].
module.exports = [
  ...require('./account'), // customer accounts, bell and alerts
  ...require('./admin'), // login, settings, reports
  ...require('./admin-catalog'), // items, prices, banners, coupons
  ...require('./admin-orders'), // orders, riders, customers, map names
  ...require('./admin-places'), // places on the map, tips from customers
  ...require('./gali-weekly'), // Gali orders and weekly baskets
  ...require('./map'), // map, address search
  ...require('./orders'), // orders and payment of a customer
  ...require('./rider'), // the rider app
  ...require('./shop'), // the shop page
];
