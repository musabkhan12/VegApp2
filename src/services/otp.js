'use strict';
// Log in with a code sent to the phone.
// OTP_PROVIDER=fast2sms sends a real SMS (paid, needs OTP_API_KEY). Without it, a code is made only for a browser on
// this same computer and is written in the server window, so the shop can try the login for free.
const crypto = require('crypto');
const { OTP } = require('../config');
const { Bad, limit } = require('../lib/helpers');

const LIFE = 5 * 60e3, WAIT = 30e3, TRIES = 5;
const codes = new Map(); // phone -> { hash, salt, until, sent, tries }
const mix = (code, salt) => crypto.createHmac('sha256', salt).update(code).digest();
const isLocal = (ip) => /^(::1|(::ffff:)?127\.\d+\.\d+\.\d+)$/.test(ip || '');
const otpOn = (ip) => OTP.provider === 'fast2sms' ? !!OTP.key : isLocal(ip);

async function sendSms(phone, code) { // https://www.fast2sms.com, Quick SMS route
  let r, j;
  try {
    r = await fetch(OTP.base + '/dev/bulkV2', { method: 'POST', signal: AbortSignal.timeout(12000), headers: { authorization: OTP.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ route: 'q', message: `${code} is your login code. It works for 5 minutes. Do not share it with anyone.`, numbers: phone }) });
    j = await r.json();
  } catch { j = null; }
  if (!r?.ok || j?.return !== true) { console.error('SMS not sent:', r?.status || 'no answer', String(j?.message || '').slice(0, 200)); throw new Bad('The code could not be sent. Try again, or log in with your password.', 502); }
}

async function sendCode(phone, ip) {
  if (!otpOn(ip)) throw new Bad('Login by code is not available. Use your password.', 503);
  const now = Date.now(), had = codes.get(phone);
  if (had && now - had.sent < WAIT) throw new Bad('Please wait half a minute before asking for a new code.', 429);
  limit('otpip:' + ip, 10, 36e5); limit('otp:' + phone, 5, 36e5); limit('otpall', OTP.perDay, 864e5); // every SMS costs money
  for (const [k, v] of codes) if (v.until < now) codes.delete(k);
  const code = String(crypto.randomInt(1e6)).padStart(6, '0'), salt = crypto.randomBytes(16);
  if (OTP.provider === 'fast2sms') await sendSms(phone, code); else console.log(`\n  Login code for ${phone}: ${code}\n`);
  codes.set(phone, { hash: mix(code, salt), salt, until: now + LIFE, sent: now, tries: 0 });
  return { ok: true, test: OTP.provider !== 'fast2sms', wait: WAIT / 1000 };
}
function checkCode(phone, code) {
  const c = codes.get(phone);
  if (!c || c.until < Date.now()) { codes.delete(phone); throw new Bad('This code is too old. Ask for a new one.', 410); }
  if (++c.tries > TRIES) { codes.delete(phone); throw new Bad('Too many wrong codes. Ask for a new one.', 429); }
  if (!/^\d{6}$/.test(String(code)) || !crypto.timingSafeEqual(mix(String(code), c.salt), c.hash)) throw new Bad('Wrong code. Please check it again.', 401);
  c.tries--; // a right code is not a wrong try, for example when we still ask for the name
}
const useUp = (phone) => codes.delete(phone);

module.exports = { otpOn, sendCode, checkCode, useUp };
