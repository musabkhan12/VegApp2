'use strict';
// Alerts on phones and computers (Web Push, RFC 8030, 8291 and 8292). Free, no package and no account needed.
const crypto = require('crypto');
const b64 = (b) => Buffer.from(b).toString('base64url');

// Only the real push services of the browsers. Anything else is refused, so nobody can make this server call other addresses.
const HOSTS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com|([\w-]+\.)*push\.apple\.com)$/;
const TEST = process.env.PUSH_TEST_ORIGIN || ''; // used by the automatic tests only
function goodEndpoint(url) {
  let u; try { u = new URL(url); } catch { return false; }
  return (TEST && u.origin === TEST) || (u.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname) && url.length < 1000);
}

function newKeys() {
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), jwk = privateKey.export({ format: 'jwk' });
  return { jwk, public: b64(Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')])) };
}
function vapid(endpoint, keys, contact) { // proves to the push service that the message comes from this shop
  const head = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })), body = b64(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contact }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: crypto.createPrivateKey({ key: keys.jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${head}.${body}.${b64(sig)}, k=${keys.public}`;
}
function seal(text, p256dh, auth) { // only the customer's own browser can read the message
  const theirs = Buffer.from(p256dh, 'base64url'), secret = Buffer.from(auth, 'base64url'), me = crypto.createECDH('prime256v1'), mine = me.generateKeys(), salt = crypto.randomBytes(16);
  const hkdf = (key, s, info, n) => Buffer.from(crypto.hkdfSync('sha256', key, s, info, n));
  const ikm = hkdf(me.computeSecret(theirs), secret, Buffer.concat([Buffer.from('WebPush: info\0'), theirs, mine]), 32);
  const c = crypto.createCipheriv('aes-128-gcm', hkdf(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hkdf(ikm, salt, 'Content-Encoding: nonce\0', 12));
  const size = Buffer.alloc(4); size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([mine.length]), mine, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
function goodKeys(p256dh, auth) {
  try { const k = Buffer.from(p256dh, 'base64url'), a = Buffer.from(auth, 'base64url'); if (k.length !== 65 || k[0] !== 4 || a.length !== 16) return false; const e = crypto.createECDH('prime256v1'); e.generateKeys(); e.computeSecret(k); return true; } catch { return false; }
}
async function send(sub, message, keys, contact) { // true: sent or try later. false: this browser has turned alerts off
  const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { Authorization: vapid(sub.endpoint, keys, contact), 'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: '14400', Urgency: 'high' }, body: seal(JSON.stringify(message), sub.p256dh, sub.auth) });
  await r.arrayBuffer().catch(() => {});
  return r.status !== 404 && r.status !== 410;
}
module.exports = { goodEndpoint, goodKeys, newKeys, seal, send };
