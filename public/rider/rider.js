'use strict';
const app = $('#app');
let D, off = null, watch = null, sent = 0, lock, map = null, meAt = null, mePin = null, drawn = '', movedAt = 0, touched = 0, lines = null, asked = 0, way = null;

function loginPage() {
  off?.(); off = null; stopGps(); map?.remove?.(); map = mePin = null; D = null; drawn = '';
  app.innerHTML = `<main class="login"><img src="/art/c-bag.webp" alt=""><h1>Rider login</h1><form class="card stack"><label class="f">Mobile number${tel('', 'autocomplete="username" required')}</label><label class="f">6 digit PIN${secret('pin', 'inputmode="numeric" maxlength="6" pattern="\\d{6}" autocomplete="current-password" required')}</label><button class="btn">Log in</button></form>${langButtons()}</main>`;
  $('form').onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('.btn'), async () => { await api('/api/rider/login', { phone: f.phone.value, pin: f.pin.value }); app.innerHTML = ''; await start(); }); };
}
function stopGps() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; lock?.release().catch(() => {}); lock = null; }
const stayAwake = () => navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
function gps() { // location is shared only while there is an order to deliver
  if (!D.orders.length) return stopGps();
  if (watch !== null || !navigator.geolocation) return;
  watch = navigator.geolocation.watchPosition((p) => {
    const first = !meAt; meAt = [p.coords.latitude, p.coords.longitude];
    if (map?.ml) { if (mePin) { const now = Date.now(); drive(mePin, [[meAt[1], meAt[0]]], Math.min(4000, Math.max(900, now - movedAt))); movedAt = now; if (Date.now() - touched > 15000) map.easeTo({ center: [meAt[1], meAt[0]], duration: 900 }); } else showMe(); }
    showRoad();
    if (first) draw();
    if (Date.now() - sent < 3000) return; sent = Date.now();
    api('/api/rider/location', { lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => {});
  }, () => toast('Turn on location so customers can see you coming', null, 'info'), { enableHighAccuracy: true });
  stayAwake();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && watch !== null) stayAwake(); }); // phones drop the lock when the screen changes
async function load() {
  const had = D && new Set(D.orders.map((o) => o.id)); let n;
  try { n = await api('/api/rider/orders'); } catch (e) { if (e.code === 401) loginPage(); throw e; }
  D = n; if (had && D.orders.some((o) => !had.has(o.id))) { navigator.vibrate?.([80, 60, 80]); toast('You have a new delivery', null, 'bell'); }
  gps(); draw();
}
const far = (o) => meAt ? kmBetween(...meAt, o.lat, o.lng) : 0;
const route = () => [...D.orders].sort((a, b) => a.slot.localeCompare(b.slot) || far(a) - far(b)); // earliest time first, then the nearest door
function showMe() { mePin = riderPin(map, ...meAt); movedAt = Date.now(); frame(); }
async function showRoad(now) { // the blue road to the first door, found on our own server
  const o = route()[0]; if (!o || !lines || !meAt || (!now && Date.now() - asked < 12000)) return; asked = Date.now();
  const r = await api(`/api/rider/orders/${o.id}/road`).catch(() => null); if (!r?.line || !lines) return; way = r; lines([[meAt[1], meAt[0]], ...r.line, [o.lng, o.lat]]);
  const el = $('#nextgo'); if (el) el.innerHTML = `${icon('navigation')}<span><b>${esc(o.name)}</b>, ${r.km.toFixed(1)} km, about ${Math.round(r.mins)} min</span>`;
}
function frame() {
  const pts = [...D.orders.map((o) => [o.lat, o.lng]), ...(meAt ? [meAt] : [])], la = pts.map((p) => p[0]), ln = pts.map((p) => p[1]);
  map.fitBounds([[Math.min(...ln), Math.min(...la)], [Math.max(...ln), Math.max(...la)]], { padding: 60, maxZoom: 16, duration: 600 });
}
function draw() {
  const list = route();
  paint(app, `<header class="rhead"><div class="in row between flat"><div><h1>Hello ${esc(D.name.split(' ')[0])}</h1><p>${list.length ? `${list.length} ${list.length === 1 ? 'delivery' : 'deliveries'} to do` : 'You are free right now'}</p></div><button class="icon" id="out" aria-label="Log out">${icon('log-out')}</button></div></header>
  <main class="rpage"><section class="card tot"><div><b>${list.length}</b><span class="soft small">To deliver</span></div><div><b>${D.done}</b><span class="soft small">Done today</span></div><div><b>${rs(D.cash)}</b><span class="soft small">Cash with you</span></div></section>
  ${canAlert && !store.get('riderAlerts', 0) && Notification.permission !== 'denied' ? `<section class="alertcard" data-key="ac"><i class="ncoin haldi">${icon('bell-ring')}</i><span class="grow"><b>Get an alert for each new delivery</b><br><span class="small">Even when the phone is locked.</span></span><button class="btn sm" id="alerts">Turn on alerts</button></section>` : ''}
  ${list.length ? '<div class="map" data-key="map" data-keep></div><p class="nextgo" id="nextgo" data-key="ng" data-keep></p><p class="soft small">Keep this screen open while riding, so the customer can see you on the map.</p>' : '<div class="empty"><img src="/art/c-carrot.webp" alt=""><h2>No deliveries yet</h2><p>New ones appear here by themselves.</p></div>'}
  ${list.map((o, n) => `<article class="card stop" data-key="s${o.id}"><div class="row between flat"><span class="row flat"><span class="n">${n + 1}</span><span><b style="font-size:18px">${esc(o.name)}</b><br><span class="soft small">Order ${o.id}, ${esc(slotText(o.slot))}${meAt ? `, ${far(o).toFixed(1)} km` : ''}</span></span></span><b class="tag ${o.pay_method === 'cod' ? 'placed' : 'delivered'}" style="font-size:16px">${o.pay_method === 'cod' ? 'Take ' + rs(o.total) : 'Paid'}</b></div>
    <address>${esc(o.address)}</address>${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}${o.issue ? `<p class="trouble">${icon('triangle-alert')}You told the shop: ${esc(o.issue)}</p>` : ''}
    <details><summary>${o.items.length} items in the bag</summary>${o.items.map((i) => `<div class="need2" style="--t:${tint(i)}">${i.img ? `<img src="${esc(photo(i.img))}" alt="">` : '<span></span>'}<span>${esc(i.name)}, ${esc(pack(i.size, i.unit))}</span><b>× ${i.qty}</b></div>`).join('')}</details>
    <div class="two"><a class="btn plain" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}">${icon('navigation')}Directions</a><a class="btn plain" href="tel:+91${o.phone}">${icon('phone')}Call</a></div>
    <button class="btn wide" data-deliver="${o.id}" style="min-height:56px;font-size:18px">Deliver</button><button class="btn plain sm" data-issue="${o.id}">Can't deliver?</button></article>`).join('')}<section class="stack" style="margin-top:20px"><h3 class="lh">${icon('languages')}<span>Language</span></h3>${langButtons()}</section></main>`);
  const key = list.map((o) => o.id).join();
  if (key !== drawn) { map?.remove?.(); map = mePin = lines = null; drawn = key; const el = $('.map'); if (el) { el.replaceChildren(); const m0 = map = {}; makeMap(el, list[0].lat, list[0].lng, 14).then((m) => { if (!m) return; if (map !== m0) return m.remove(); map = m; ['dragstart', 'wheel', 'touchstart'].forEach((e) => m.on(e, () => { touched = Date.now(); })); m.on('load', () => { lines = roadLayer(m, 'g'); showRoad(true); }); list.forEach((o, n) => { const e = mapPin(m, o.lat, o.lng, 'house').getElement(); e.title = `${n + 1}. ${o.name}`; e.innerHTML = `<b>${n + 1}</b>`; }); meAt ? showMe() : frame(); }); } }
}
function deliver(o) {
  openSheet(`<form>${`<div class="sheethead"><h2>${esc(o.name)}</h2><button type="button" class="icon" data-close aria-label="Close">${icon('x')}</button></div>`}<div class="stack" style="padding-bottom:20px">
    ${o.pay_method === 'cod' ? `<label class="cash"><span>I have taken<b>${rs(o.total)}</b></span><input type="checkbox" name="cash" required></label>` : `<p class="save" style="margin:0">Already paid online. Do not take money.</p>`}
    <label class="f">Customer's 4 digit code<input class="pin4" name="code" inputmode="numeric" maxlength="4" pattern="\\d{4}" required autocomplete="off" placeholder="••••"></label></div><div class="foot"><button class="btn grow" id="ok" style="min-height:56px;font-size:18px">Delivered</button></div></form>`);
  $('form', sheet).onsubmit = (e) => { e.preventDefault(); busy($('#ok'), async () => { await api(`/api/rider/orders/${o.id}/deliver`, { code: e.target.code.value }); navigator.vibrate?.(60); closeSheet(); toast('Delivered. Well done!'); await load(); }); };
}
function issue(o) {
  openSheet(`<div class="sheethead"><h2>What is the problem?</h2><button class="icon" data-close aria-label="Close">${icon('x')}</button></div><p class="soft">The shop is told at once. The order stays with you until they decide.</p><div class="stack" style="gap:10px;padding:14px 0">${['Customer does not answer', 'Address not found', 'Customer refused the order', 'Vehicle problem'].map((r) => `<button class="btn plain wide" data-why="${r}">${r}</button>`).join('')}</div>`);
  sheet.querySelectorAll('[data-why]').forEach((b) => { b.onclick = () => busy(b, async () => { await api(`/api/rider/orders/${o.id}/issue`, { reason: b.dataset.why }); closeSheet(); toast('The shop has been told'); await load(); }); });
}
app.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || !D) return; const o = D.orders.find((x) => x.id === +(b.dataset.deliver || b.dataset.issue));
  if (b.dataset.deliver) deliver(o); else if (b.dataset.issue) issue(o);
  else if (b.id === 'alerts') busy(b, async () => { await alertsStart('/api/rider/push'); store.set('riderAlerts', 1); toast('Alerts are on', null, 'bell'); draw(); });
  else if (b.id === 'out' && await ask('Log out?', '', 'Log out')) { await alertsStop('/api/rider/push'); store.set('riderAlerts', 0); await api('/api/rider/logout', {}).catch(() => {}); loginPage(); }
});
async function start() { await load(); off?.(); off = live('/api/rider/live', () => load().catch(() => {})); }
start().catch((e) => { if (e.code !== 401) { app.innerHTML = `<div class="empty"><h2>Could not open</h2><p>${esc(e.message)}</p><button class="btn">Try again</button></div>`; $('.btn').onclick = () => location.reload(); } });
