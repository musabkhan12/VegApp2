'use strict';
// Finds the way through Nanded on our own copy of the road network (map/nanded.db). No outside service is asked.
const { city } = require('./map-data');

const nodes = [], M_LAT = 111000, M_LNG = 105000, TOP = 38 / 3.6; // metres in a degree here, and the fastest road in metres per second
const gap = (a, b) => Math.hypot((a[0] - b[0]) * M_LNG, (a[1] - b[1]) * M_LAT);
const hasRoads = !!city?.prepare("SELECT 1 x FROM sqlite_master WHERE name='roads'").get();
if (hasRoads) for (const r of city.prepare('SELECT * FROM roads').all()) {
  const line = JSON.parse(r.line), secs = r.m / (r.speed / 3.6);
  (nodes[r.a] ??= { at: line[0], out: [] }).out.push({ to: r.b, m: r.m, secs, line, back: false });
  (nodes[r.b] ??= { at: line.at(-1), out: [] }).out.push({ to: r.a, m: r.m, secs: secs * (r.oneway ? 6 : 1), line, back: true }); // a scooter may still have to use a one way piece near the door
}
/* The biggest connected part of the network. Starting on a loose piece would find no way at all. */
const part = new Int32Array(nodes.length).fill(-1); let main = 0;
{ const size = []; for (let i = 0, k = 0; i < nodes.length; i++) { if (part[i] >= 0 || !nodes[i]) continue; const todo = [i]; part[i] = k; let n = 0; while (todo.length) { n++; for (const e of nodes[todo.pop()].out) if (part[e.to] < 0) { part[e.to] = k; todo.push(e.to); } } size[k++] = n; } main = size.indexOf(Math.max(...size)); }
const nearest = (p) => { let best = -1, d = 900; for (let i = 0; i < nodes.length; i++) if (part[i] === main) { const x = gap(nodes[i].at, p); if (x < d) { d = x; best = i; } } return best; };

function findRoad(lat1, lng1, lat2, lng2) { // A star. Answers { line: [[lng,lat]...], km, mins } or null
  const a = [lng1, lat1], b = [lng2, lat2], from = nearest(a), to = nearest(b); if (from < 0 || to < 0) return null;
  const cost = new Float64Array(nodes.length).fill(Infinity), via = new Array(nodes.length), done = new Uint8Array(nodes.length), heap = [[0, from]]; cost[from] = 0;
  const push = (x) => { let i = heap.push(x) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  while (heap.length) { const [, i] = pop(); if (done[i]) continue; if (i === to) break; done[i] = 1; for (const e of nodes[i].out) { const c = cost[i] + e.secs; if (c < cost[e.to]) { cost[e.to] = c; via[e.to] = [i, e]; push([c + gap(nodes[e.to].at, nodes[to].at) / TOP, e.to]); } } }
  if (from !== to && !via[to]) return null;
  const steps = []; for (let i = to; i !== from; i = via[i][0]) steps.push(via[i][1]);
  const line = [nodes[from].at]; let m = 0, secs = 0;
  for (const e of steps.reverse()) { const pts = e.back ? [...e.line].reverse() : e.line; line.push(...pts.slice(1)); m += e.m; secs += e.m / Math.max(1, e.m / e.secs); }
  const walk = gap(a, line[0]) + gap(b, line.at(-1)); // from the road to the door
  return { line, km: Math.max(.01, (m + walk) / 1000), mins: Math.max(1, (secs + walk / 4) / 60 * 1.2) };
}
module.exports = { findRoad, hasRoads };
