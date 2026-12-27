'use strict';
const { num, limit, ipOf } = require('../lib/helpers');
const { placeName, citySearch, findPlace, ownNames, around } = require('../services/map');

module.exports = [
  ['GET', /^\/api\/place\/(-?[\d.]+,-?[\d.]+)$/, (req, res, b, at) => {
    const [lat, lng] = at.split(',').map(Number);
    return placeName(req, num(lat, 'location', -90, 90, false), num(lng, 'location', -180, 180, false));
  }],
  ['GET', /^\/api\/city-search\/(.{2,80})$/, (req, res, b, t) => { limit('city:' + ipOf(req), 300, 10 * 60e3); return { places: citySearch(t) }; }],
  ['GET', /^\/api\/find-place\/(.{3,80})$/, (req, res, b, t) => findPlace(req, t)],
  ['GET', /^\/api\/map-names$/, () => ({ type: 'FeatureCollection', features: ownNames().map((n) => ({ type: 'Feature', properties: { id: n.id, name: n.name, hi: n.hi, kind: n.kind }, geometry: { type: 'Point', coordinates: [n.lng, n.lat] } })) })],
  ['GET', /^\/api\/around\/(-?[\d.]+,-?[\d.]+)$/, (req, res, b, at) => { limit('around:' + ipOf(req), 300, 10 * 60e3); const [lat, lng] = at.split(',').map(Number); return around(num(lat, 'location', -90, 90, false), num(lng, 'location', -180, 180, false)); }],
];
