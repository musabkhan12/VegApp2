'use strict';
// Sends pages, scripts, pictures and map tiles, compressed and cached.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { Bad } = require('../lib/helpers');
const { IMG, PUBLIC } = require('../config');
const { sendTile, sendPhoto } = require('../services/map');
const { settings } = require('../db/connection');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mjs': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const PAGES = { '/': '/customer/index.html', '/admin': '/admin/index.html', '/rider': '/rider/index.html' };
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(self)',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://*.razorpay.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.razorpay.com; connect-src 'self' https://*.razorpay.com; worker-src 'self' blob:; frame-src https://*.razorpay.com; object-src 'none'; base-uri 'none'; form-action 'self' https://*.razorpay.com; frame-ancestors 'none'",
};
const APPS = { shop: ['/', ''], admin: ['/admin', ' Admin'], rider: ['/rider', ' Rider'] };
function serveFile(url, req, res) {
  const tile = /^\/tiles\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.pbf$/.exec(url);
  if (tile) return sendTile(res, +tile[1], +tile[2], +tile[3]);
  const sky = /^\/sat\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})$/.exec(url); if (sky) return sendPhoto(req, res, +sky[1], +sky[2], +sky[3]);
  const app = /^\/(shop|admin|rider)\.webmanifest$/.exec(url)?.[1];
  if (app) { // built from the shop name in Settings, so a new brand name reaches the phone icon too
    const name = settings().name + APPS[app][1];
    res.writeHead(200, { 'Content-Type': TYPES['.webmanifest'], 'Cache-Control': 'no-cache' });
    return res.end(JSON.stringify({ id: APPS[app][0], name, short_name: name, start_url: APPS[app][0], scope: '/', display: 'standalone', background_color: '#0b4a32', theme_color: '#0b4a32',
      icons: [192, 512].flatMap((s) => ['any', 'maskable'].map((purpose) => ({ src: `/icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }))) }));
  }
  const inImg = url.startsWith('/img/'), root = inImg ? IMG : PUBLIC;
  const file = path.join(root, inImg ? url.slice(4) : PAGES[url] || url);
  if (!file.startsWith(root + path.sep) || !TYPES[path.extname(file)]) throw new Bad('Not found', 404);
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const type = TYPES[path.extname(file)], tag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`;
    const head = { 'Content-Type': type, ETag: tag, 'Cache-Control': inImg || /^\/(vendor|products|photos|art)\//.test(url) ? 'public, max-age=604800' : 'no-cache', Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
    const how = SQUEEZE.test(type) && st.size > 1000 ? pickEncoding(req) : '';
    const send = (buf) => {
      if (how) head['Content-Encoding'] = how;
      head['Content-Length'] = buf.length; res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : buf);
    };
    const key = how + file, hit = squeezed.get(key);
    if (how && hit?.tag === tag) return send(hit.buf);
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      if (!how) return send(buf);
      squeeze(how, buf, (bad, small) => {
        if (bad) { res.writeHead(500); return res.end(); }
        squeezed.set(key, { tag, buf: small }); send(small);
      });
    });
  });
}
/* Text files go out compressed. Each one is compressed once and then kept in memory. */
const SQUEEZE = /text|json|svg/, squeezed = new Map();
const pickEncoding = (req) => { const a = String(req.headers['accept-encoding'] || ''); return /\bbr\b/.test(a) ? 'br' : /\bgzip\b/.test(a) ? 'gzip' : ''; };
const squeeze = (how, buf, cb) => how === 'br' ? zlib.brotliCompress(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }, cb) : zlib.gzip(buf, cb);

module.exports = { HEADERS, serveFile };
