'use strict';
// Saves a picture sent by the admin page.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Bad } = require('./helpers');
const { IMG } = require('../config');

function saveImage(dataUrl) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  const buf = m && Buffer.from(m[1], 'base64');
  if (!buf || buf.length > 4e5 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Bad('Photo could not be used');
  const f = crypto.randomBytes(12).toString('hex') + '.jpg';
  fs.writeFileSync(path.join(IMG, f), buf);
  return f;
}

module.exports = { saveImage };
