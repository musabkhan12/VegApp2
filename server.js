'use strict';
// Starts the shop. No npm packages needed: only Node.js 22.13 or newer. The code is in src/, see docs/ARCHITECTURE.md.
require('./src/db/migrations');
require('./src/web/server');
