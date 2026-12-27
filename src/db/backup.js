'use strict';
// A copy of the data every day. The last 7 are kept.
const fs = require('fs');
const path = require('path');
const { DATA } = require('../config');
const { db } = require('./connection');
const { ymd } = require('../lib/helpers');

const BACKUPS = path.join(DATA, 'backups');
function dailyBackup() {
  try {
    fs.mkdirSync(BACKUPS, { recursive: true });
    const f = path.join(BACKUPS, `shop-${ymd(Date.now())}.db`);
    if (fs.existsSync(f)) return;
    db.prepare('VACUUM INTO ?').run(f + '.part'); fs.renameSync(f + '.part', f);
    fs.readdirSync(BACKUPS).filter((x) => /^shop-\d{4}-\d\d-\d\d\.db$/.test(x)).sort().slice(0, -7).forEach((x) => fs.unlinkSync(path.join(BACKUPS, x)));
  } catch (e) { console.error('Daily backup failed:', e.message); }
}

module.exports = { dailyBackup };
