'use strict';
// The file with the Nanded map: tiles, places, galis and roads. Built by tools/nanded-*.py.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { ROOT } = require('../config');

const MAP = path.join(ROOT, 'map', 'nanded.db');
const city = fs.existsSync(MAP) ? new DatabaseSync(MAP, { readOnly: true }) : null;

module.exports = { city };
