'use strict';
const app = $('#app');
let D, timer, watch = null, sent = 0, lock;

function loginPage() {
  clearInterval(timer); stopGps();
  app.innerHTML = `<main class="page"><h2>Rider login</h2><form class="card stack"><label class="f">Mobile number<input name="phone" type="tel" inputmode="numeric" autocomplete="username" required></label><label class="f">6 digit PIN<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label><button class="btn">Log in</button></form></main>`;
  $('form').onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('.btn'), async () => { await api('/api/rider/login', { phone: f.phone.value, pin: f.pin.value }); await start(); }); };
}
function stopGps() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; lock?.release().catch(() => {}); lock = null; }
function gps() { // location is shared only while there is an order to deliver
  if (!D.orders.length) return stopGps();
  if (watch !== null || !navigator.geolocation) return;
  watch = navigator.geolocation.watchPosition((p) => {
    if (Date.now() - sent < 8000) return; sent = Date.now();
    api('/api/rider/location', { lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => {});
  }, () => toast('Turn on location so customers can see you coming'), { enableHighAccuracy: true });
  navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
}
async function load(force) {
  let n;
  try { n = await api('/api/rider/orders'); } catch (e) { if (e.code === 401) loginPage(); throw e; }
  const same = D && JSON.stringify(n) === JSON.stringify(D); D = n; gps();
  if (force || !same) draw();
}
function draw() {
  const typed = Object.fromEntries([...document.querySelectorAll('[data-code]')].map((i) => [i.dataset.code, i.value]));
  app.innerHTML = `<header class="board"><div class="wrap"><div class="top"><h1>Hello ${esc(D.name)}</h1><button class="link" id="out">Log out</button></div><p class="sub">Today: ${D.done} delivered, ${rs(D.cash)} cash to hand over</p></div></header>
  <main class="page">${D.orders.length ? '<p class="soft">Keep this screen open while riding, so the customer can see you on the map.</p>' : '<p class="empty">No orders for you right now. New ones appear here.</p>'}
  ${D.orders.map((o) => `<article class="card stack"><div class="row between"><h3>Order ${o.id}</h3><b>${o.pay_method === 'cod' ? 'Take ' + rs(o.total) : 'Already paid'}</b></div>
    <p><b>${esc(o.name)}</b>, ${esc(slotText(o.slot))}<br>${esc(o.address)}</p>${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
    <p class="soft">${o.items.map((i) => `${i.qty} × ${esc(i.name)} ${esc(pack(i.size, i.unit))}`).join(', ')}</p>
    <div class="two"><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}">Show the way</a><a class="btn plain" href="tel:+91${o.phone}">Call</a></div>
    <form class="row" data-deliver="${o.id}"><label class="f" style="flex:1">Customer's 4 digit code<input data-code="${o.id}" inputmode="numeric" maxlength="4" pattern="\\d{4}" required autocomplete="off" value="${esc(typed[o.id])}"></label><button class="btn" style="align-self:end">Delivered</button></form></article>`).join('')}</main>`;
  $('#out').onclick = async () => { await api('/api/rider/logout', {}).catch(() => {}); D = null; loginPage(); };
}
app.addEventListener('submit', (e) => {
  const id = e.target.dataset.deliver; if (!id) return; e.preventDefault();
  const o = D.orders.find((x) => x.id === +id);
  if (o.pay_method === 'cod' && !confirm(`Have you taken ${rs(o.total)}?`)) return;
  busy($('button', e.target), async () => { await api(`/api/rider/orders/${id}/deliver`, { code: $('[data-code]', e.target).value }); toast('Delivered. Well done!'); await load(true); });
});
async function start() { await load(true); clearInterval(timer); timer = setInterval(() => load().catch(() => {}), 12000); }
start().catch((e) => { if (e.code !== 401) app.innerHTML = `<p class="empty">${esc(e.message)}</p>`; });
