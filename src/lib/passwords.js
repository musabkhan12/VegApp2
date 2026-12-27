'use strict';
// Password hashing.
const crypto = require('crypto');
const { one, setKey, run } = require('../db/connection');

const hashPw = (pw) => { const s = crypto.randomBytes(16); return s.toString('hex') + ':' + crypto.scryptSync(pw, s, 32).toString('hex'); };
function checkPw(pw, stored) {
  const [s, h] = stored.split(':'); if (!h) return false; // no password on this account
  return crypto.timingSafeEqual(crypto.scryptSync(pw, Buffer.from(s, 'hex'), 32), Buffer.from(h, 'hex'));
}
const DUMMY = hashPw(crypto.randomBytes(8).toString('hex'));
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
{
  const saved = one("SELECT value FROM settings WHERE key='adminHash'");
  const env = process.env.ADMIN_PASSWORD;
  if (env) {
    if (env.length < 10) { console.error('ADMIN_PASSWORD must be at least 10 characters.'); process.exit(1); }
    if (!saved || !checkPw(env, JSON.parse(saved.value))) {
      setKey('adminHash', hashPw(env));
      run("DELETE FROM sessions WHERE role='admin'");
    }
  } else if (!saved) {
    const pw = crypto.randomBytes(9).toString('base64url');
    setKey('adminHash', hashPw(pw));
    console.log(`\n  Admin password (shown only once, note it down): ${pw}\n`);
  }
}

module.exports = { hashPw, checkPw, DUMMY, sha };
