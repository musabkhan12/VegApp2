'use strict';
// Live updates to open pages (server-sent events).
const { ipOf, Bad } = require('../lib/helpers');

const streams = new Set();
function notify(...keys) { for (const s of streams) if (keys.includes(s.key)) s.res.write('data: change\n\n'); }
function stream(req, res, key) {
  const ip = ipOf(req);
  if (streams.size >= 2000 || [...streams].filter((s) => s.ip === ip).length >= 30) throw new Bad('Too many open screens', 429);
  const s = { res, key, ip };
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  res.write('retry: 4000\n\n'); streams.add(s);
  res.on('close', () => streams.delete(s));
  return { streaming: true };
}
setInterval(() => { for (const s of streams) s.res.write(': still here\n\n'); }, 25e3).unref();

module.exports = { notify, stream };
