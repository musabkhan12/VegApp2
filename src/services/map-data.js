'use strict';
// The file with the Nanded map: tiles, places, galis and roads. Built by tools/nanded-*.py.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { ROOT } = require('../config');

const open = (name) => { const f = path.join(ROOT, 'map', name); return fs.existsSync(f) ? new DatabaseSync(f, { readOnly: true }) : null; };
const city = open('nanded.db'), places = open('places.db'); // places.db is the searchable list, built by tools/nanded-3-places.py

module.exports = { city, places };
