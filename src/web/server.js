'use strict';
// The web server: finds the route, checks who is asking, answers in JSON.
const http = require('http');
const routes = require('../routes');
const zlib = require('zlib');
const { Bad, isHttps, auth } = require('../lib/helpers');
const { HEADERS, serveFile } = require('./static');
const { PORT, RZP } = require('../config');
const { dailyBackup } = require('../db/backup');
const { db } = require('../db/connection');
const { dropCache } = require('../services/shop');
const { runWeekly } = require('../services/weekly');
const { sweep } = require('../services/orders');
const { tell } = require('../services/activity');

function readBody(req) {
  return new Promise((ok, no) => {
    const parts = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > 7e5) { no(new Bad('Too large', 413)); req.destroy(); } else parts.push(c); });
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', no);
  });
}
const server = http.createServer(async (req, res) => {
  for (const k in HEADERS) res.setHeader(k, HEADERS[k]);
  if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  try {
    const url = decodeURIComponent(req.url.split('?')[0]);
    if (!url.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('Not allowed', 405);
      return await serveFile(url, req, res);
    }
    for (const [method, re, fn, role] of routes) {
      const m = method === req.method && re.exec(url);
      if (!m) continue;
      const user = role ? auth(req, role) : null;
      let raw = null, body = {};
      if (method === 'POST') {
        const origin = req.headers.origin;
        if (origin && new URL(origin).host !== req.headers.host) throw new Bad('Not allowed', 403);
        if (!String(req.headers['content-type']).startsWith('application/json')) throw new Bad('Not allowed', 415);
        raw = await readBody(req);
        try { body = JSON.parse(raw.toString() || '{}'); } catch { throw new Bad('Bad request'); }
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Bad('Bad request');
      }
      const result = await fn(req, res, body, m[1], raw, user);
      if (method === 'POST' && !/^\/api\/(notes|push|rider\/(push|location))$/.test(url)) dropCache();
      if (method === 'POST' && (role === 'admin' || role === 'rider')) tell(url, body, role === 'rider' ? user.name : 'Shop');
      if (result.streaming) return;
      if (result.download) {
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename="${result.name}"`, 'Cache-Control': 'no-store' });
        return res.end(result.download);
      }
      const out = JSON.stringify(result);
      const head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Accept-Encoding' };
      if (out.length > 1400 && /\bgzip\b/.test(String(req.headers['accept-encoding']))) {
        zlib.gzip(out, (e, z) => { if (e) { res.writeHead(200, head); res.end(out); } else { res.writeHead(200, { ...head, 'Content-Encoding': 'gzip' }); res.end(z); } });
        return;
      }
      res.writeHead(200, head);
      return res.end(out);
    }
    throw new Bad('Not found', 404);
  } catch (e) {
    const known = e instanceof Bad || e instanceof URIError;
    if (!known) console.error(e);
    if (res.headersSent) return res.end();
    res.writeHead(known ? e.code > 99 ? e.code : 400 : 500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: known ? e.message : 'Something went wrong. Please try again.' }));
  }
});
server.on('error', (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.error(`\n  An older copy of the shop is still running on port ${PORT}.\n  Close its window first (or double click start.bat, it does this for you), then start again.\n`);
  process.exit(1);
});
sweep();
dailyBackup();
runWeekly();
setInterval(sweep, 60e3).unref();
setInterval(runWeekly, 60e3).unref();
setInterval(dailyBackup, 36e5).unref();
server.listen(PORT, () => console.log(`Shop: http://localhost:${PORT}   Admin: /admin   Rider: /rider   Online payment: ${RZP.id && RZP.secret ? 'on' : 'off (cash only)'}`));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(); server.closeAllConnections(); db.close(); process.exit(0); });
