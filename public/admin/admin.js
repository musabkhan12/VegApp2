'use strict';
const app = $('#app');
let D, off = null, newest = 0, audio, map = null, lane = 'placed', history1 = { q: '', rows: [], more: false }, people = null, find = '', only = 'all', redraw = () => {}, leave = () => {}, myAlerts = false;
const PAGES = { today: ['Today', 'house'], orders: ['Orders', 'package'], map: ['Live map', 'map-pinned'], places: ['Places', 'compass'], notes: ['Updates', 'bell'], weekly: ['Weekly baskets', 'calendar-sync'], rates: ["Today's rates", 'trending-up'], prices: ['Bhaav check', 'scale'], mandi: ['Aaj ki mandi', 'camera'], grow: ['Grow', 'rocket'], quality: ['Freshness reports', 'badge-check'], items: ['Items', 'leaf'], customers: ['Customers', 'users'], riders: ['Riders', 'bike'], days: ['Tyohaar calendar', 'calendar-days'], banners: ['Banners', 'image'], activity: ['Activity', 'history'], coupons: ['Coupons', 'ticket-percent'], report: ['Report', 'chart-column'], settings: ['Settings', 'settings'] };
const tab = () => { const h = location.hash.slice(1).split('/')[0]; return PAGES[h] ? h : 'today'; };
const signed = (n) => (n < 0 ? '−' : '') + rs(Math.abs(n));
const face = (p) => p.img ? `<img src="${esc(photo(p.img))}" alt="" loading="lazy">` : `<span class="ph" style="display:grid;place-items:center">${esc(p.emoji || p.name[0])}</span>`;

function loginPage() {
  off?.(); off = null; D = null; if (sheet.open) shutSheet();
  app.innerHTML = `<main class="login"><img src="/art/c-haul.webp" alt=""><h1>Shop admin</h1><form class="card stack"><label class="f">Password${secret('password', 'autocomplete="current-password" required autofocus')}</label><button class="btn" id="in">Log in</button></form></main>`;
  $('form').onsubmit = (e) => { e.preventDefault(); busy($('#in'), async () => { await api('/api/admin/login', { password: e.target.password.value }); await start(); }); };
}
async function load() { try { const n = await api('/api/admin/all'); if (!n.stories) throw new Error('The old server is still running. Close it, double click start.bat, then open this page again.'); D = n; } catch (e) { if (e.code === 401) loginPage(); throw e; } }
function beep() {
  try { audio = audio || new AudioContext(); [[0, 740], [0.18, 990], [0.5, 740], [0.68, 990]].forEach(([t, f]) => { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(0.25, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.3); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.3); }); } catch { /* sound is optional */ }
}
const topOrder = () => Math.max(0, ...D.orders.map((o) => o.id));
async function refresh() {
  try {
    const troubled = new Set(D?.orders.filter((o) => o.issue).map((o) => o.id)); await load();
    if (topOrder() > newest) {
      newest = topOrder(); beep(); const o = D.orders.find((x) => x.id === newest);
      toast(`New order from ${o.name}, ${rs(o.total)}`, ['See', () => { lane = 'placed'; location.hash = '#orders'; }], 'bell');
      if (document.hidden && !myAlerts && window.Notification?.permission === 'granted') try { new Notification('New order', { body: `${o.name}, ${rs(o.total)}`, icon: '/icons/icon-192.png' }); } catch { /* some phones allow only sound */ }
    }
    const bad = D.orders.find((o) => o.issue && !troubled.has(o.id)); if (bad) { beep(); oops(`Problem with order ${bad.id}: ${bad.issue}`); }
    badges(); if (['today', 'orders', 'rates', 'items', 'map', 'notes', 'weekly', 'quality'].includes(tab())) redraw();
  } catch { /* the next update tries again */ }
}
async function start() { await load(); newest = topOrder(); shell(); off?.(); off = live('/api/admin/live', refresh); alertsOn().then(async (on) => { myAlerts = on && store.get('adminAlerts', 0); if (myAlerts) await alertsStart('/api/admin/push', {}, true); }).catch(() => {}); }
const waiting = () => D.orders.filter((o) => o.status === 'placed').length;
function badges() { const n = waiting(); document.title = (n ? `(${n}) ` : '') + D.settings.name + ' admin'; document.querySelectorAll('.new').forEach((e) => { e.hidden = !n; e.textContent = n; }); document.querySelectorAll('.tipn').forEach((e) => { e.hidden = !D.placeTips; e.textContent = D.placeTips; }); const u = D.notes.filter((x) => x.id > store.get('adminSeen', 0)).length; document.querySelectorAll('.news').forEach((e) => { e.hidden = !u; e.textContent = u > 9 ? '9+' : u; }); }
function shell() {
  const nav = (k, small) => `<button class="nav" data-tab="${k}">${icon(PAGES[k][1])}${small ? PAGES[k][0].replace("Today's rates", 'Rates') : PAGES[k][0]}${k === 'orders' ? '<em class="new" hidden></em>' : k === 'notes' ? '<em class="news" hidden></em>' : k === 'places' ? '<em class="tipn" hidden></em>' : ''}</button>`;
  app.innerHTML = `<div class="shell"><aside class="side0"><div class="logo">${esc(D.settings.name)}</div>${Object.keys(PAGES).map((k) => nav(k)).join('')}<span style="flex:1"></span><a class="nav" href="/" target="_blank" rel="noopener">${icon('store')}Open my shop</a><button class="nav" data-out>${icon('log-out')}Log out</button></aside><main class="view" id="view"></main></div>
    <nav class="tabbar" aria-label="Main">${['today', 'orders', 'rates', 'items'].map((k) => nav(k, 1)).join('')}<button class="nav" data-more>${icon('ellipsis')}More</button></nav>`;
  badges(); route();
}
function route() {
  map?.remove?.(); map = null; leave(); leave = () => {}; const t = tab(); redraw = () => {};
  document.querySelectorAll('[data-tab]').forEach((b) => b.dataset.tab === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const m = $('[data-more]'); if (m) ['today', 'orders', 'rates', 'items'].includes(t) ? m.removeAttribute('aria-current') : m.setAttribute('aria-current', 'page');
  $('#view').innerHTML = ''; find = ''; ({ today, orders, rates, items, customers, riders, banners, coupons, report, activity, settings, days, weekly, prices, quality, mandi, grow, map: liveMap, places: placesPage, notes: notesPage })[t]();
}
const show = (html) => paint($('#view'), html);
const save = async (url, body, msg) => { await api(url, body); await load(); badges(); if (msg) toast(msg); };
const top0 = (h, extra = '') => `<div class="head"><h1>${h}</h1>${extra}</div>`;
const none = (img, h, p) => `<div class="empty"><img src="${/^(crate|bag|daily)$/.test(img) ? `/art/c-${img === 'crate' ? 'haul' : img}.webp` : `/products/${img}.webp`}" alt=""><h2>${h}</h2><p>${p}</p></div>`;

/* ---------- charts: one colour, today darker, exact numbers on hover or tap ---------- */
function bars(days, label, tip, every = 1) {
  const max = Math.max(1, ...days.map((d) => d.sales)), best = days.reduce((a, d, i) => d.sales > days[a].sales ? i : a, 0), last = days.length - 1;
  return `<div class="chart" role="group" aria-label="Sales by day">${days.map((d, i) => `<button type="button" class="${i === last ? 'now' : ''}" aria-label="${esc(tip(d).replace(/<br>/g, ', '))}"><span class="tip">${tip(d)}</span>${d.sales && (i === best || i === last) ? `<span class="top">${rs(d.sales)}</span>` : ''}<i style="height:${d.sales ? Math.max(3, Math.round(d.sales / max * 138)) : 0}px"></i></button>`).join('')}</div>
    <div class="xaxis" aria-hidden="true">${days.map((d, i) => `<span class="${i === last ? 'now' : ''}">${(last - i) % every === 0 ? label(d, i === last) : ''}</span>`).join('')}</div>`;
}

/* ---------- today ---------- */
function today() {
  redraw = () => {
    const s = D.summary, w = waiting(), out = D.orders.filter((o) => o.status === 'out').length, refunds = D.orders.filter((o) => o.pay_status === 'refund_due').length, trouble = D.orders.filter((o) => o.issue);
    show(`${top0(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }), `<label class="toggle"><b>${D.settings.open ? 'Shop is open' : 'Shop is closed'}</b><input type="checkbox" class="switch" id="openshop" ${D.settings.open ? 'checked' : ''} aria-label="Shop open"></label>`)}
    ${D.settings.lat === null ? '<p class="note">Set your shop location in <a href="#settings">Settings</a>. Until then, orders are accepted from any distance.</p>' : ''}
    ${askAlerts()}
    ${!D.settings.galiMin && !D.settings.gullakPct && !D.settings.stampEvery ? `<button class="growcall" data-tab="grow">${icon('rocket')}<span class="grow"><b>Give customers a reason to come back</b><br>Gali order, Gullak and Sabzi card are off. See what each one costs.</span>${icon('chevron-right')}</button>` : ''}
    ${D.stories.length ? '' : `<button class="open" data-tab="mandi">${icon('camera')}<span class="grow"><b>Show today's sabzi</b><br><span class="small soft">Take a photo at the mandi. Customers see it for 24 hours.</span></span>${icon('chevron-right')}</button>`}
    ${trouble.map((o) => `<button class="trouble" style="border:0;text-align:left" data-order="${o.id}">${icon('triangle-alert')}<span>Order ${o.id}, ${esc(o.name)}: ${esc(o.issue)}</span></button>`).join('')}
    <section class="money"><div><span class="soft">Profit today (estimate)</span><div class="big">${signed(s.profit)}</div></div><div class="kpis">${[['Sales', rs(s.sales)], ['Delivered', s.delivered], ['Cash collected', rs(s.cash)], ['Item cost', rs(s.goods)], ['Waste', rs(s.waste)], ['Rider pay', rs(s.rider)], ...(s.fees ? [['Payment fee', rs(s.fees)]] : [])].map(([a, b]) => `<div><span class="soft small">${a}</span><b>${b}</b></div>`).join('')}</div></section>
    <div class="split"><section class="card stack"><h3>What needs you now</h3><div>${[[w, 'new order to pack', 'new orders to pack', 'placed'], [D.orders.filter((o) => o.status === 'packed').length, 'packed order needs a rider', 'packed orders need a rider', 'packed'], [out, 'order is on the way', 'orders are on the way', 'out'], [refunds, 'refund to send', 'refunds to send', 'done'], [D.issues.filter((x) => x.status === 'open').length, 'freshness report to answer', 'freshness reports to answer', 'quality'], [D.placeTips, 'map tip to check', 'map tips to check', 'places']].filter((x) => x[0]).map(([n, a, b, l]) => `<button class="rowcard" data-lane="${l}" style="padding-inline:0"><span><b class="num" style="font-size:22px">${n}</b>&ensp;${n === 1 ? a : b}</span><span></span>${icon('chevron-right')}</button>`).join('') || '<p class="soft">All done. New orders arrive here with a sound.</p>'}</div></section>
      <section class="card"><h3>Sales, last 7 days</h3>${bars(s.week, (d, now) => now ? 'Today' : new Date(d.day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short' }), (d) => `${day(d.day + 'T00:00')}<br><b>${rs(d.sales)}</b>`)}</section></div>
    ${stockCard()}
    ${s.mandi.length || s.low.length ? `<div class="split">${s.mandi.length ? `<section class="card"><h3>To pack for new orders</h3>${s.mandi.map((m) => { const p = D.products.find((x) => x.name === m.name) || m; return `<div class="need2" style="--t:${tint(p)}">${face(p)}<span>${esc(m.name)}</span><b>${esc(pack(m.need, m.unit))}</b></div>`; }).join('')}</section>` : ''}${s.low.length ? `<section class="card"><h3>Running out</h3>${s.low.map((m) => { const p = D.products.find((x) => x.id === m.id); return `<div class="need2" style="--t:${tint(p)}">${face(p)}<span>${esc(m.name)}</span><b class="${m.stock ? '' : 'red'}">${m.stock ? m.stock + ' left' : 'Sold out'}</b></div>`; }).join('')}</section>` : ''}</div>` : ''}`);
    $('#openshop').onchange = async (e) => { const v = e.target.checked; try { await save('/api/admin/settings', { ...D.settings, open: v }, v ? 'The shop is open' : 'The shop is closed for new orders'); } catch (x) { oops(x.message); } redraw(); };
  };
  redraw();
}

/* ---------- updates ---------- */
const askAlerts = () => canAlert && !store.get('adminAlerts', 0) && Notification.permission !== 'denied' ? `<section class="alertcard" data-key="ac"><i class="ncoin haldi">${icon('bell-ring')}</i><span class="grow"><b>Hear about new orders everywhere</b><br><span class="small">An alert on this device for every order and problem, even when this page is closed.</span></span><button class="btn sm" data-alerts>Turn on alerts</button></section>` : '';
function notesPage() {
  const seen = store.get('adminSeen', 0);
  redraw = () => { show(`${top0('Updates')}${askAlerts()}${D.notes.length ? noteList(D.notes, seen) : none('bag', 'No updates yet', 'New orders, problems on the road and items running out will show here.')}${store.get('adminAlerts', 0) ? `<div class="row between"><span class="row flat soft">${icon('bell-ring')}Alerts are on for this device</span><button class="btn plain sm" data-noalerts>Turn off</button></div>` : ''}`); store.set('adminSeen', Math.max(0, ...D.notes.map((n) => n.id))); badges(); };
  redraw();
}

/* ---------- live map: every open order and every rider on one screen ---------- */
function liveMap() {
  let team = [], pins = new Map(), fitted = false; const s = D.settings, here = {}; map = here;
  const open = () => D.orders.filter((o) => ['placed', 'packed', 'out'].includes(o.status)), nameOf = (id) => D.riders.find((r) => r.id === id)?.name || '';
  show(`${top0('Live map', `<button class="btn plain sm" id="addname">${icon('plus')}Add a name to the map</button>`)}<p class="note" id="addhint" hidden>Zoom in and tap the exact place on the map.</p><div class="lmap"><div class="map" data-keep data-key="lm"></div><aside class="lside" id="lside"></aside></div>`);
  const pin = (key, lat, lng, make, cls) => { let m = pins.get(key); if (!m) { const e = document.createElement('button'); e.type = 'button'; m = new map.ml.Marker({ element: e }).setLngLat([lng, lat]).addTo(map); pins.set(key, m); } else { const w = m.getLngLat(); if (kmBetween(w.lat, w.lng, lat, lng) > 0.003) glide(m, lat, lng, 4500); } const e = m.getElement(); for (const c of [...e.classList]) if (!c.startsWith('maplibregl')) e.classList.remove(c); e.classList.add(...cls.split(' ')); if (e.dataset.h !== make) { e.innerHTML = make; e.dataset.h = make; } return e; };
  redraw = () => {
    const l = open(), n = (st) => l.filter((o) => o.status === st).length;
    paint($('#lside'), `<div class="lcount">${[['placed', 'New'], ['packed', 'Packed'], ['out', 'On the way']].map(([k, t]) => `<div><i class="ldot ${k}"></i><b>${n(k)}</b><span>${t}</span></div>`).join('')}</div>
      <section><h3>Riders</h3>${D.riders.filter((r) => r.active).map((r) => { const t = team.find((x) => x.id === r.id), out = l.filter((o) => o.rider_id === r.id && o.status === 'out').length, now = t && Date.now() - t.at < 12e4; return `<button class="lrow" data-fly="r${r.id}" ${t ? '' : 'disabled'}><span class="avatar">${esc(r.name[0])}</span><span class="grow"><b>${esc(r.name)}</b><br><span class="soft small">${out ? plural0(out, 'order') + ' with them' : 'Free'}${t ? `, ${now ? 'live now' : 'seen ' + ago(t.at).toLowerCase()}` : ', location off'}</span></span>${now ? '<i class="livedot"></i>' : ''}</button>`; }).join('') || '<p class="soft">Add a rider first.</p>'}</section>
      <section><h3>Open orders</h3>${l.map((o) => `<button class="lrow" data-fly="o${o.id}"><i class="lnum ${o.status}">${o.id}</i><span class="grow cut"><b>${esc(o.name)}</b>, ${rs(o.total)}<br><span class="soft small">${esc(slotText(o.slot))}${o.rider_id ? `, ${esc(nameOf(o.rider_id))}` : ''}</span></span></button>`).join('') || '<p class="soft">No open orders right now.</p>'}</section>
      ${D.mapNames.length ? `<section><h3>Names you added</h3>${D.mapNames.slice(0, 60).map((n) => `<div class="lrow"><button class="nm grow" data-name="${n.id}"><b>${esc(n.name)}</b>${n.hi ? ` <span class="soft">${esc(n.hi)}</span>` : ''}<br><span class="soft small">${NAMEKINDS[n.kind] || ''}</span></button><button class="icon" data-unname="${n.id}" aria-label="Remove ${esc(n.name)}">${icon('trash-2')}</button></div>`).join('')}</section>` : ''}`);
    if (!map?.ml) return; const keep = new Set();
    for (const o of l) { const k = 'o' + o.id; keep.add(k); const e = pin(k, o.lat, o.lng, String(o.id), 'opin ' + o.status + (o.issue ? ' bad' : '')); e.title = `Order ${o.id}, ${o.name}`; e.onclick = () => orderSheet(o.id); }
    for (const r of team) { const k = 'r' + r.id; keep.add(k); pin(k, r.lat, r.lng, `<i class="scootface">${SCOOTER}</i><span>${esc(r.name.split(' ')[0])}</span>`, 'rpin' + (Date.now() - r.at < 12e4 ? '' : ' old')); }
    for (const [k, m] of pins) if (!keep.has(k)) { m.remove(); pins.delete(k); }
    if (!fitted && keep.size) { fitted = true; const pts = [...l.map((o) => [o.lng, o.lat]), ...team.map((r) => [r.lng, r.lat]), ...(s.lat === null ? [] : [[s.lng, s.lat]])], x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); map.fitBounds([[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]], { padding: 70, maxZoom: 15.5, duration: 0 }); }
  };
  const look = async () => { const r = await api('/api/admin/riders-live').catch(() => null); if (r && tab() === 'map') { team = r.riders; redraw(); } };
  redraw(); makeMap($('.lmap .map'), s.lat, s.lng, 14, { flat: true }).then(async (m) => { if (!m) return; if (map !== here) return m.remove(); map = m; if (s.lat !== null) { zone(m, s.lat, s.lng, s.radiusKm); const e = document.createElement('div'); e.className = 'shoppin'; e.innerHTML = icon('store'); new m.ml.Marker({ element: e }).setLngLat([s.lng, s.lat]).addTo(m); } m.on('click', (e) => { if (adding) nameForm(e.lngLat); }); await look(); });
  let adding = false; const add = (on) => { adding = on; $('#addhint').hidden = !on; $('.lmap .map').classList.toggle('adding', on); $('#addname').setAttribute('aria-pressed', on); }, fresh = () => map?.getSource?.('own')?.setData(location.origin + '/api/map-names');
  $('#addname').onclick = () => { add(!adding); if (adding && map?.getZoom?.() < 16) map.easeTo({ zoom: 16.5 }); };
  const nameForm = (at) => {
    openSheet(`${formHead('Add a name')}<form class="stack" id="nf" style="padding-bottom:16px"><label class="f">Name<input name="name" required minlength="2" maxlength="60" placeholder="Ganesh Mandir gali" autofocus></label><label class="f">Marathi or Hindi name (optional)<input name="hi" maxlength="60" placeholder="गणेश मंदिर गल्ली"></label><label class="f">What is it?<select name="kind">${Object.entries(NAMEKINDS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label><p class="soft small">Customers see it on the map and can find it in search.</p><button class="btn">Add to the map</button></form>`);
    $('#nf').onsubmit = (e) => { e.preventDefault(); const f = e.target.elements; busy($('#nf .btn'), async () => { await save('/api/admin/map-names', { name: f.name.value, hi: f.hi.value, kind: f.kind.value, lat: at.lat, lng: at.lng }, 'Added to the map'); closeSheet(); add(false); fresh(); redraw(); }); };
  };
  $('#lside').onclick = async (e) => {
    const go = e.target.closest('[data-name]'), un = e.target.closest('[data-unname]'), one = D.mapNames.find((n) => n.id === +(go?.dataset.name || un?.dataset.unname));
    if (go && one) return map?.flyTo?.({ center: [one.lng, one.lat], zoom: 17.5, duration: calm() ? 0 : 900 });
    if (un && one) { if (await ask(`Remove ${one.name}?`, 'Customers will no longer see this name on the map.', 'Remove', true)) busy(un, async () => { await save(`/api/admin/map-names/${one.id}`, { remove: true }, 'Name removed'); fresh(); redraw(); }); return; }
     const b = e.target.closest('[data-fly]'), m = b && pins.get(b.dataset.fly); if (m) { map.flyTo({ center: m.getLngLat(), zoom: 16.5, duration: calm() ? 0 : 900 }); const el = m.getElement(); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); } };
  const t = setInterval(() => { if (!document.hidden) look(); }, 5000); leave = () => clearInterval(t);
}
const NAMEKINDS = Object.fromEntries(FORMKINDS.map((k) => [k, KINDNAME[k]]));

/* ---------- Places: tips from customers, and every place the shop can check, correct or close ---------- */
function placesPage() {
  let W = null, hitsNow = [], text = '', wait, turn = 0; const inPage = () => tab() === 'places';
  const get = async () => { W = await api('/api/admin/places').catch((e) => { oops(e.message); return W; }); if (inPage()) redraw(); }, after = async (msg) => { closeSheet(); toast(msg); await Promise.all([get(), load()]); badges(); if (text) look(); };
  const extra = (p) => `<label class="f">Other names, with commas between them<input name="alt" maxlength="200" value="${esc((p.alt || []).join(', '))}" placeholder="MK Banquet Hall"></label><div class="two"><label class="f">Hindi or Marathi name<input name="hi" maxlength="80" value="${esc(p.hi || '')}"></label><label class="f">Urdu name<input name="ur" maxlength="80" dir="rtl" value="${esc(p.ur || '')}"></label></div>`;
  const level = (v) => `<label class="toggle"><b>I have checked this place</b><input type="checkbox" class="switch" name="ok" ${v ? 'checked' : ''}></label><p class="soft small">Without this, customers see “not checked yet”.</p>`;
  const edit = (p) => placeForm({ title: p.id ? 'Correct this place' : 'Add a place', p, intro: p.id ? statusLine(p) : '', more: extra(p) + level(p.status === 'verified' || !p.id), foot: `${p.id ? '<button type="button" class="btn danger" id="pclose">Closed or wrong</button>' : '<button type="button" class="btn plain" data-close>Close</button>'}<button class="btn grow">Save</button>`,
    send: async ({ ok, ...v }) => { await api('/api/admin/places', { ...v, id: p.id, status: ok ? 'verified' : 'community' }); await after('Place saved'); } });
  const open = (p) => { edit(p); if ($('#pclose')) $('#pclose').onclick = async (e) => { const b = e.currentTarget; if (await ask(`Take ${p.name} off the map?`, 'Customers will no longer find it. You can put it back later.', 'Take it off', true)) busy(b, async () => { await api('/api/admin/places/close', { id: p.id }); await after('Taken off the map'); }); }; };
  const tip = (t) => { const p = { ...(t.now || {}), id: t.place_id, name: t.name, kind: t.kind, address: t.address || t.now?.address, pin: t.pin || t.now?.pin, lat: t.lat, lng: t.lng };
    placeForm({ title: t.what === 'fix' ? 'Check a correction' : 'Check a new place', p, intro: `<div class="note">${t.note ? `“${esc(t.note)}”<br>` : ''}<span class="small">${esc(t.who || 'A customer without an account')}, ${ago(t.at)}</span></div>${t.now ? `<p class="soft small">On the map now: <b>${esc(t.now.name)}</b>, ${KINDNAME[t.now.kind]}, ${awayText(kmBetween(t.lat, t.lng, t.now.lat, t.now.lng) * 1000)} from this pin</p>` : ''}${t.twin.length ? `<p class="note">Already on the map close by: ${t.twin.map((x) => esc(x.name)).join(', ')}</p>` : ''}`, more: extra(p) + level(false), foot: '<button type="button" class="btn danger" id="tno">Reject</button><button class="btn grow">Put it on the map</button>',
      send: async ({ ok, ...v }) => { await api(`/api/admin/place-tips/${t.id}`, { ...v, do: ok ? 'verified' : 'community' }); await after('It is on the map now'); } });
    $('#tno').onclick = (e) => busy(e.currentTarget, async () => { await api(`/api/admin/place-tips/${t.id}`, { do: 'no' }); await after('Tip rejected'); }); };
  const look = async () => { const n = ++turn; if (text.length < 2) { hitsNow = []; return redraw(); } const r = await api('/api/city-search/' + encodeURIComponent(text.replace(/[/?#%]/g, ' '))).catch(() => ({ places: [], more: [] })); if (n !== turn || !inPage()) return; hitsNow = r.places.filter((p) => p.id); redraw(); };
  redraw = () => {
    const c = W?.counts;
    show(`${top0('Places', `<button class="btn sm" id="padd">${icon('plus')}Add a place</button>`)}
      ${c ? `<div class="kpis pkpi">${[['On the map', c.all], ['Checked by you', c.verified], ['From customers', c.community], ['Not checked yet', c.unverified]].map(([a, b]) => `<div><span class="soft small">${a}</span><b class="num">${b.toLocaleString('en-IN')}</b></div>`).join('')}</div>` : ''}
      <section class="card stack"><h3>Tips from customers</h3>${W?.tips.map((t) => `<button class="rowcard" data-tip="${t.id}" style="padding-inline:0"><span><b>${esc(t.name)}</b><br><span class="soft small">${t.what === 'fix' ? 'Correction' : 'New place'}, ${KINDNAME[t.kind] || 'Place'}, ${ago(t.at)}</span></span><span></span>${icon('chevron-right')}</button>`).join('') || `<p class="soft">${W ? 'No tips are waiting. Customers can send one from the map.' : 'Loading'}</p>`}</section>
      <section class="card stack"><h3>Find a place to check</h3><label class="f">Name, area or PIN code<input id="pfind" type="search" value="${esc(text)}" autocomplete="off" placeholder="Golden Function Hall"></label>${hitsNow.map((p, i) => `<button class="rowcard" data-hitp="${i}" style="padding-inline:0"><span><b>${esc(p.name)}</b> <span class="tag ${p.status}">${{ verified: 'Checked', community: 'From a customer', unverified: 'Not checked' }[p.status]}</span><br><span class="soft small">${esc([KINDNAME[p.kind], p.area, p.pin].filter(Boolean).join(', '))}</span></span><span></span>${icon('pencil')}</button>`).join('') || (text.length > 1 ? '<p class="soft">Nothing found. Add it with the button above.</p>' : '')}</section>
      ${W?.own.length ? `<section class="card stack"><h3>Places you added or corrected</h3>${W.own.map((p) => `<button class="rowcard" data-ownp="${esc(p.id)}" style="padding-inline:0"><span><b>${esc(p.name)}</b> <span class="tag ${p.status}">${p.status === 'verified' ? 'Checked' : 'From a customer'}</span><br><span class="soft small">${esc([KINDNAME[p.kind], p.area].filter(Boolean).join(', '))}</span></span><span></span>${icon('pencil')}</button>`).join('')}</section>` : ''}
      ${W?.closed.length ? `<section class="card stack"><h3>Off the map</h3>${W.closed.map((p) => `<div class="row between"><span><b>${esc(p.name)}</b><br><span class="soft small">${KINDNAME[p.kind] || 'Place'}</span></span><button class="btn plain sm" data-back1="${p.id}">Put back</button></div>`).join('')}</section>` : ''}`);
  };
  const v = $('#view');
  v.oninput = (e) => { if (e.target.id !== 'pfind') return; text = e.target.value.trim(); clearTimeout(wait); wait = setTimeout(look, 200); };
  v.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (b.id === 'padd') open({ name: hitsNow.length ? '' : text, kind: 'hall', lat: D.settings.lat ?? 19.16, lng: D.settings.lng ?? 77.31 });
    else if (d.tip) tip(W.tips.find((t) => t.id === +d.tip)); else if (d.hitp) open(hitsNow[+d.hitp]); else if (d.ownp) open(W.own.find((p) => p.id === d.ownp));
    else if (d.back1) busy(b, async () => { await api(`/api/admin/places/open/${d.back1}`, {}); await Promise.all([get(), load()]); toast('It is back on the map'); }); };
  leave = () => { clearTimeout(wait); turn++; v.oninput = v.onclick = null; }; redraw(); get();
}

/* ---------- Bhaav check: type what other apps charge today ---------- */
const LOOK = { Blinkit: 'https://blinkit.com/s/?q=', Instamart: 'https://www.swiggy.com/instamart/search?query=', JioMart: 'https://www.jiomart.com/search/' };
let rivalApp = 'Blinkit', dearOpen = false;
function prices() {
  const of = (id, app) => D.rivals.find((x) => x.product_id === id && x.app === app), fresh = (x) => x && Date.now() - x.at < D.rivalHours * 36e5, same = (x, p) => Math.round(x.price / x.size * p.size);
  redraw = () => {
    const l = D.products.filter((p) => p.active), low = (p) => D.rivals.filter((x) => x.product_id === p.id && fresh(x)).map((x) => ({ app: x.app, price: same(x, p) })).sort((a, b) => a.price - b.price)[0], known = l.filter(low), win = known.filter((p) => p.price < low(p).price), dear = known.filter((p) => p.price > low(p).price);
    show(`<div><h1>Bhaav check</h1><p class="soft" style="margin-top:6px">Open the other app, look at today's price for your area, and type it here with its pack size. Customers see it for ${D.rivalHours} hours with the time you checked. After that it hides by itself.</p></div>
    ${known.length ? `<div class="kpis3"><section class="card"><b class="num">${win.length}</b><span>cheaper with you</span></section><section class="card"><b class="num">${known.length - win.length - dear.length}</b><span>the same price</span></section><section class="card"><b class="num ${dear.length ? 'red' : ''}">${dear.length}</b><span>cheaper somewhere else</span></section></div>` : ''}
    ${dear.length ? `<details class="card" data-key="dear" ${dearOpen ? 'open' : ''}><summary><b>${plural0(dear.length, 'item')} ${dear.length > 1 ? 'are' : 'is'} cheaper somewhere else. See what you can match.</b></summary>${dear.map((p) => { const x = low(p), want = x.price - 1, ok = want > p.cost; return `<div class="need2" style="--t:${tint(p)}">${face(p)}<span><b>${esc(p.name)}</b><br><span class="soft small">You ${rs(p.price)}, ${esc(x.app)} ${rs(x.price)}. You paid ${rs(p.cost)}.</span></span>${ok ? `<button class="btn sm" data-match="${p.id}" data-to="${want}">Sell at ${rs(want)}</button>` : '<span class="soft small">Below your cost</span>'}</div>`; }).join('')}</details>` : ''}
    <div class="cats">${D.rivalApps.map((a) => `<button class="chip" data-rapp="${esc(a)}" aria-pressed="${a === rivalApp}">${esc(a)} <b>${l.filter((p) => fresh(of(p.id, a))).length}</b></button>`).join('')}</div>
    ${rivalApp === 'Local bazaar' ? '' : (() => { const x = D.settings.rivalFees[rivalApp], ok = x && Date.now() - x.at < 7 * 864e5; return `<form id="feef" class="card stack" data-key="fee${esc(rivalApp)}"><div><h3>What ${esc(rivalApp)} adds to the bill</h3><p class="soft small">Open a basket there and copy the charges. Customers then see both full bills side by side for 7 days.</p></div><div class="feerow"><label class="f"><span>Delivery ₹</span><input name="fee" type="number" inputmode="numeric" min="0" required value="${ok ? x.fee : ''}"></label><label class="f"><span>Free delivery above ₹ (0 = never)</span><input name="above" type="number" inputmode="numeric" min="0" required value="${ok ? x.above : ''}"></label><label class="f"><span>Handling and other charges ₹</span><input name="extra" type="number" inputmode="numeric" min="0" required value="${ok ? x.extra : ''}"></label><button class="btn">Save charges</button></div>${ok ? `<p class="small soft">Saved ${esc(day(x.at))}. <button type="button" class="link" id="feeoff">Remove</button></p>` : ''}</form>`; })()}
    <form id="pcf" class="stack"><section class="card list">${l.map((p) => { const x = of(p.id, rivalApp), live = fresh(x); return `<div class="pcrow" data-key="${esc(rivalApp)}${p.id}" data-id="${p.id}" style="--t:${tint(p)}"><div class="who">${face(p)}<span><b>${esc(p.name)}</b><br><span class="soft small">You: ${rs(p.price)} for ${esc(pack(p.size, p.unit))}</span></span></div>${LOOK[rivalApp] ? `<a class="btn plain sm" target="_blank" rel="noopener noreferrer" href="${LOOK[rivalApp]}${encodeURIComponent(p.name)}" aria-label="Look for ${esc(p.name)} in ${esc(rivalApp)}">${icon('external-link')}Look</a>` : '<span></span>'}
      <label class="f"><span>Their price ₹</span><input name="price" type="number" inputmode="numeric" min="0" value="${live ? x.price : ''}" placeholder="${x ? 'was ' + x.price : ''}"></label><label class="f"><span>Their pack (${esc(p.unit)})</span><input name="size" type="number" inputmode="decimal" min="0.01" step="any" required value="${x ? x.size : p.size}"></label><span class="gain" data-keep></span></div>`; }).join('')}</section><div class="savebar"><b>Type only prices you really saw today</b><button class="btn">Save ${esc(rivalApp)} prices</button></div></form>`);
    calc();
  };
  const rows = () => [...document.querySelectorAll('.pcrow')].map((r) => ({ r, p: D.products.find((x) => x.id === +r.dataset.id), price: +$('[name=price]', r).value || 0, size: +$('[name=size]', r).value }));
  const calc = () => { for (const { r, p, price, size } of rows()) { const g = $('.gain', r), d = price && size ? same({ price, size }, p) - p.price : null; g.textContent = d === null ? '' : d > 0 ? `You are ${rs(d)} less` : d < 0 ? `You are ${rs(-d)} more` : 'Same'; g.className = 'gain ' + (d > 0 ? 'green' : d < 0 ? 'red' : 'soft'); } };
  redraw(); const v = $('#view');
  v.oninput = (e) => { if (e.target.closest('.pcrow')) calc(); };
  v.onsubmit = (e) => { if (e.target.id === 'feef') { e.preventDefault(); const f = e.target.elements; return busy($('#feef .btn'), async () => { await save('/api/admin/rival-fees', { app: rivalApp, fee: +f.fee.value, above: +f.above.value, extra: +f.extra.value }, `${rivalApp} charges saved`); redraw(); }); } if (e.target.id !== 'pcf') return; e.preventDefault(); const list = rows().filter((x) => x.price || of(x.p.id, rivalApp)); if (!list.length) return toast('Type at least one price first', null, 'info'); busy($('.savebar .btn'), async () => { await save('/api/admin/rivals', { app: rivalApp, rows: list.map((x) => ({ id: x.p.id, price: x.price, size: x.size })) }, `${rivalApp} prices saved`); redraw(); }); };
  v.onclick = async (e) => { if (e.target.id === 'feeoff') return busy(e.target, async () => { await save('/api/admin/rival-fees', { app: rivalApp, remove: true }, 'Charges removed'); redraw(); }); const a = e.target.closest('[data-rapp]'), m = e.target.closest('[data-match]'); if (a) { if (rows().some((x) => x.price !== (fresh(of(x.p.id, rivalApp)) ? of(x.p.id, rivalApp).price : 0)) && !await ask('Leave without saving?', `The ${rivalApp} prices you typed are not saved yet.`, 'Leave')) return; rivalApp = a.dataset.rapp; redraw(); } else if (m) { const p = D.products.find((x) => x.id === +m.dataset.match); const typed = rows().map((x) => [x.p.id, x.price || '', x.size]); busy(m, async () => { await save('/api/admin/rates', { one: true, rows: [{ id: p.id, price: +m.dataset.to, cost: p.cost }] }, `${p.name} now sells at ${rs(+m.dataset.to)}`); dearOpen = true; redraw(); for (const [id, price, size] of typed) { const r = $(`.pcrow[data-id="${id}"]`); if (r) { $('[name=price]', r).value = price; $('[name=size]', r).value = size; } } calc(); }); } };
  leave = () => { v.oninput = v.onsubmit = v.onclick = null; };
}

/* ---------- freshness reports ---------- */
function quality() {
  const DONE = { credit: (x) => `Gave ${rs(x.amount)} in Gullak`, replace: () => 'Send fresh ones with the next order', no: () => 'Closed' };
  redraw = () => show(`${top0('Freshness reports')}${D.issues.length ? `<div class="board">${D.issues.map((x) => `<article class="oc wk1" data-key="q${x.order_id}"><div class="row between flat"><b style="font-size:18px">${esc(x.name)}</b><span class="soft small">Order ${x.order_id}, ${day(x.at)}</span></div>${x.items.map((i) => `<div class="need2" style="--t:${tint(i)}">${face(i)}<span>${esc(i.name)}<br><span class="soft small">${esc(pack(i.size, i.unit))} × ${i.qty}</span></span><b>${rs(i.qty * i.price)}</b></div>`).join('')}${x.what ? `<p class="note">${esc(x.what)}</p>` : ''}${x.status === 'open' ? `${x.customer_id ? `<form class="row flat" data-give="${x.order_id}"><input class="field grow" name="amount" type="number" inputmode="numeric" min="1" max="${x.most}" value="${x.most}" required aria-label="Rupees to give back"><button class="btn sm">Give in Gullak</button></form>` : ''}<div class="act"><button class="btn plain sm" data-q="replace" data-id="${x.order_id}">Send fresh ones next time</button><a class="btn plain sm" href="tel:+91${x.phone}">${icon('phone')}Call</a><button class="btn danger sm" data-q="no" data-id="${x.order_id}">Close</button></div>` : `<span class="tag">${DONE[x.status](x)}</span>`}</article>`).join('')}</div>` : none('crate', 'No reports', 'When a customer says something was not fresh, you decide here what to give back.')}`);
  redraw(); const v = $('#view'), send = (b, id, body) => busy(b, async () => { await save('/api/admin/issues/' + id, body, 'The customer was told'); redraw(); });
  v.onsubmit = (e) => { const f = e.target.closest('[data-give]'); if (f) { e.preventDefault(); send($('.btn', f), f.dataset.give, { do: 'credit', amount: +f.amount.value }); } };
  v.onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) send(b, b.dataset.id, { do: b.dataset.q }); };
  leave = () => { v.onsubmit = v.onclick = null; };
}

/* ---------- Aaj ki mandi: photos customers see for a day ---------- */
const shrinkTall = async (file) => { // keeps the whole photo, small enough for a slow phone
  const b = await createImageBitmap(file).catch(() => { throw new Error('This photo cannot be opened'); }), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  for (const q of [0.82, 0.7, 0.55, 0.4]) { const u = c.toDataURL('image/jpeg', q); if (u.length < 5e5) return u; } throw new Error('This photo is too big');
};
function mandi() {
  let own = null;
  redraw = () => show(`${top0('Aaj ki mandi')}<p class="soft">Real photos sell better than words. Each one shows on the home page for 24 hours, with the time you added it.</p>
    <div class="split"><form class="card stack" id="mf"><label class="drop ${own ? 'has' : ''}">${own ? `<img src="${own}" alt="Your photo">` : `${icon('camera')}<b>Take or choose a photo</b>`}<input type="file" name="photo" accept="image/*" ${own ? '' : 'required'}></label><label class="f">Words on the photo (optional)<input name="text" maxlength="90" placeholder="Aaj subah ke taaze tamatar"></label><label class="f">Item to sell with it (optional)<select name="product"><option value="">No item</option>${D.products.filter((p) => p.active).map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label><button class="btn" id="ok">Show it to customers</button></form>
    <section class="card stack"><h3>${D.stories.length ? 'Showing now' : 'Nothing is showing now'}</h3><div class="mgrid">${D.stories.map((x) => `<figure data-key="s${x.id}"><img src="/img/${esc(x.img)}" alt=""><figcaption>${esc(x.text || D.products.find((p) => p.id === x.product)?.name || '')}<br><span class="small soft">Until ${clock(x.at + 864e5)} tomorrow</span></figcaption><button class="btn danger sm" data-unstory="${x.id}">Remove</button></figure>`).join('')}</div></section></div>`);
  redraw(); const v = $('#view');
  v.onchange = async (e) => { if (e.target.name !== 'photo') return; try { own = e.target.files[0] ? await shrinkTall(e.target.files[0]) : null; } catch (x) { own = null; oops(x.message); } redraw(); };
  v.onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('#ok'), async () => { if (!own) throw new Error('Choose a photo first'); await save('/api/admin/stories', { photo: own, text: f.text.value, product: +f.product.value || undefined }, 'Customers can see it now'); own = null; f.reset(); redraw(); }); };
  v.onclick = async (e) => { const b = e.target.closest('[data-unstory]'); if (b && await ask('Remove this photo?', 'Customers stop seeing it at once.', 'Remove', true)) busy(b, async () => { await save('/api/admin/stories/' + b.dataset.unstory, { remove: true }, 'Photo removed'); redraw(); }); };
  leave = () => { v.onchange = v.onsubmit = v.onclick = null; };
}

/* ---------- Grow: reasons to come back, and what each one costs ---------- */
function grow() {
  redraw = () => {
    const s = D.settings, box = (k, ic, h, on, p, fields, costs) => `<form class="card stack gbox ${on ? 'on' : ''}" data-grow="${k}" data-key="g${k}"><div class="row between flat"><h3>${icon(ic)}${h}</h3><span class="tag ${on ? '' : 'offt'}">${on ? 'On' : 'Off'}</span></div><p>${p}</p>${fields}<p class="note small">${costs}</p><div class="row flat"><button class="btn grow">${on ? 'Save' : 'Turn on'}</button>${on ? `<button type="button" class="btn plain" data-groff="${k}">Turn off</button>` : ''}</div></form>`;
    const f = (n, l, v, a = '') => `<label class="f">${l}<input name="${n}" type="number" inputmode="decimal" required value="${v}" ${a}></label>`, gm = s.galiMin || 3, pct = s.gullakPct || 2, se = s.stampEvery || 8, sg = s.stampGift || 50;
    show(`${top0('Grow')}<p class="soft">Each of these gives customers a real saving. The money comes from you, so read the cost before you turn one on.</p><div class="split">
    ${box('gali', 'users-round', 'Gali order', s.galiMin > 0, 'Neighbours order for the same time. When enough homes join, delivery is free for all of them, and your rider makes one trip.', f('galiMin', 'Homes needed', gm, 'min="2" max="20"'), `You give up ${rs(s.fee)} delivery from each home. With ${gm} homes that is up to ${rs(s.fee * gm)}.`)}
    ${box('gullak', 'piggy-bank', 'Gullak', s.gullakPct > 0, 'A part of every delivered order is saved for the next one. Only for customers with an account.', f('gullakPct', 'Percent back', pct, 'min="0.5" max="20" step="any"'), `At ${pct}%, a ₹300 order gives back ${rs(Math.floor(3 * pct))}. Customers hold ${rs(D.gullakOwed)} in Gullak now.`)}
    ${box('stamp', 'stamp', 'Sabzi card', s.stampEvery > 0, 'Every delivered order is one stamp. A full card puts a gift into the Gullak. Only for customers with an account.', `<div class="two">${f('stampEvery', 'Orders on a card', se, 'min="2" max="50"')}${f('stampGift', 'Gift in rupees', sg, 'min="1" max="5000"')}</div>`, `${rs(sg)} after ${se} orders. With orders of ${rs(s.minOrder)} that is about ${(sg / (se * Math.max(1, s.minOrder)) * 100).toFixed(1)}% back.`)}
    ${box('fresh', 'badge-check', 'Not fresh? Tell us', s.freshHours > 0, 'Customers can report an item that was not fresh. You decide what to give back, on the Freshness reports page.', f('freshHours', 'Hours to report', s.freshHours || 24, 'min="1" max="72"'), 'You pay only what you choose to give.')}
    <form class="card stack gbox" data-grow="story" data-key="gstory"><h3>${icon('store')}From the shop</h3><p>Tell customers why your sabzi is good, in your own words. It shows on the "Why order here" page.</p><label class="f">Your words<textarea name="story" rows="4" maxlength="400" placeholder="Write only what is true: where you buy, at what time, how you choose.">${esc(s.story)}</textarea></label><button class="btn">Save</button></form></div>`);
  };
  redraw(); const v = $('#view'), put = (b, x, m) => busy(b, async () => { await save('/api/admin/settings', { ...D.settings, ...x }, m); redraw(); });
  v.onsubmit = (e) => { e.preventDefault(); const f = e.target; if (!f.dataset.grow) return; const x = Object.fromEntries(new FormData(f)); if (f.dataset.grow !== 'story') for (const k in x) x[k] = +x[k]; put(e.submitter || $('.btn', f), x, 'Saved. Customers see it now.'); };
  v.onclick = (e) => { const b = e.target.closest('[data-groff]'); if (b) put(b, { gali: { galiMin: 0 }, gullak: { gullakPct: 0 }, stamp: { stampEvery: 0, stampGift: 0 }, fresh: { freshHours: 0 } }[b.dataset.groff], 'Turned off'); };
  leave = () => { v.onsubmit = v.onclick = null; };
}

/* ---------- weekly baskets ---------- */
function weekly() {
  const near = (d) => new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  redraw = () => {
    const on = D.weekly.filter((w) => w.status === 'on'), off = D.weekly.filter((w) => w.status !== 'on'), days = [...new Set(on.map((w) => w.next))].sort(), P = (id) => D.products.find((p) => p.id === id);
    const row = (w) => `<article class="oc wk1" data-key="w${w.id}"><div class="row between flat"><b class="cut" style="font-size:18px">${esc(w.name)}</b><span class="price">${rs(w.total)}</span></div><span class="soft small">${esc(slotText(`${w.next} ${w.slot}`))}, every ${w.every === 2 ? 'second week' : 'week'}</span>${minis(w.items.filter((i) => P(i.id)).map((i) => ({ ...P(i.id), qty: i.qty })))}${w.missing.length ? `<span class="trouble">${icon('triangle-alert')}Not enough stock: ${esc(w.missing.join(', '))}</span>` : ''}<span class="small">${esc(w.address)}</span>${w.note ? `<span class="note small">${esc(w.note)}</span>` : ''}<div class="act"><a class="btn plain sm" href="tel:+91${w.phone}">${icon('phone')}Call</a>${w.status === 'on' ? `<button class="btn plain sm" data-wk="pause" data-id="${w.id}">${icon('pause')}Pause</button>` : `<button class="btn sm" data-wk="resume" data-id="${w.id}">${icon('play')}Start again</button>`}<button class="btn danger sm" data-wk="stop" data-id="${w.id}">Stop</button></div></article>`;
    show(`${top0('Weekly baskets')}${D.weekly.length ? `<p class="soft">Each basket becomes a normal order at 8 PM the evening before. Buy for these at the mandi.</p>${days.map((d) => {
      const l = on.filter((w) => w.next === d), need = new Map(); for (const w of l) for (const i of w.items) need.set(i.id, (need.get(i.id) || 0) + i.qty);
      return `<section class="stack" data-key="d${d}"><h2>${esc(near(d))} <span class="soft">${plural0(l.length, 'basket')}, about ${rs(l.reduce((a, w) => a + w.total, 0))}</span></h2><div class="wneed card">${[...need].filter(([id]) => P(id)).sort((a, b) => b[1] - a[1]).map(([id, n]) => { const p = P(id); return `<div class="need2" style="--t:${tint(p)}">${face(p)}<span>${esc(p.name)}<br><span class="small ${p.stock < n ? 'red' : 'soft'}">${p.stock} in stock</span></span><b>${esc(pack(p.size * n, p.unit))}</b></div>`; }).join('')}</div><div class="board">${l.map(row).join('')}</div></section>`; }).join('')}${off.length ? `<section class="stack"><h2>Paused</h2><div class="board">${off.map(row).join('')}</div></section>` : ''}` : none('daily', 'No weekly baskets yet', 'When a customer starts a weekly basket, you will see it here with everything you need to buy.')}`);
  };
  redraw();
}
const plural0 = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- orders ---------- */
const minis = (items) => `<div class="minis">${items.map((i) => `<span><b>${i.qty} ×</b> ${esc(i.name)} <span class="soft">${esc(pack(i.size, i.unit))}</span></span>`).join('')}</div>`;
const money = (o) => ({ paid: 'Paid', refund_due: 'Refund due', refunding: 'Refund on its way', refunded: 'Refunded' }[o.pay_status] || (o.status === 'cancelled' ? 'Not paid' : 'Take cash'));
const working = () => D.riders.filter((r) => r.active);
function orderCard(o) {
  const rider = D.riders.find((r) => r.id === o.rider_id);
  return `<article class="oc" data-key="o${o.id}"><button data-order="${o.id}"><span class="row between flat"><b class="cut" style="font-size:18px">${esc(o.name)}</b><span class="price">${rs(o.total)}</span></span><span class="soft small">Order ${o.id}, ${esc(slotText(o.slot))}</span>${D.galis[o.gali_id] ? `<span class="galitag">${icon('users-round')}${esc(D.galis[o.gali_id].place)}, ${D.galis[o.gali_id].count} of ${D.galis[o.gali_id].need} homes. Send together.</span>` : ''}${o.issue ? `<span class="trouble">${icon('triangle-alert')}${esc(o.issue)}</span>` : ''}${minis(o.items)}${o.note ? `<span class="note small">${esc(o.note)}</span>` : ''}<span class="row"><span class="tag ${o.pay_status === 'refund_due' ? 'due' : ''}">${money(o)}</span>${rider && o.status === 'out' ? `<span class="small">With ${esc(rider.name)}</span>` : ''}${['delivered', 'cancelled'].includes(o.status) ? `<span class="tag ${o.status}">${STATUS[o.status]}</span>` : ''}</span></button>
    ${o.status === 'placed' ? `<div class="act"><button class="btn sm" data-set="packed" data-id="${o.id}">${icon('check')}Mark packed</button><button class="btn plain sm" data-slip="${o.id}" aria-label="Print slip">${icon('printer')}</button></div>` : ''}
    ${o.status === 'packed' ? `<div class="act"><select class="field" data-rider="${o.id}" aria-label="Rider">${working().length === 1 ? '' : '<option value="">Choose rider</option>'}${working().map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select><button class="btn sm" data-set="out" data-id="${o.id}">${icon('bike')}Send</button></div>` : ''}
    ${['refund_due', 'refunding'].includes(o.pay_status) ? `<div class="act">${D.online && o.rzp_payment ? `<button class="btn sm" data-sendback="${o.id}">${o.pay_status === 'refunding' ? 'Check refund' : `Refund ${rs(o.total)}`}</button>` : ''}<button class="btn plain sm" data-refund="${o.id}">I refunded it myself</button></div>` : ''}</article>`;
}
let page2 = 'board';
function orders() {
  redraw = () => {
    const by = (...st) => D.orders.filter((o) => st.includes(o.status)).sort((a, b) => a.slot.localeCompare(b.slot) || a.id - b.id), done = by('delivered', 'cancelled').sort((a, b) => (b.pay_status === 'refund_due') - (a.pay_status === 'refund_due') || b.id - a.id);
    const L = { placed: ['New', by('placed'), 'New orders arrive here with a sound.'], packed: ['Packed', by('packed'), 'Nothing is waiting for a rider.'], out: ['On the way', by('out'), 'No rider is out.'], done: ['Finished', done, 'Finished orders show here.'] };
    const seg = `<div class="seg" style="min-width:min(100%,280px);background:#e3e9e0">${[['board', 'Live orders'], ['all', 'All orders']].map(([k, t]) => `<button data-page2="${k}" aria-pressed="${k === page2}">${t}</button>`).join('')}</div>`;
    if (page2 === 'all') return allOrders(seg);
    show(`<div class="head" style="flex-wrap:wrap"><h1>Orders</h1>${seg}</div>
    <div class="cats phone">${Object.entries(L).map(([k, [t, l]]) => `<button class="chip" data-lane="${k}" aria-pressed="${k === lane}">${t} <b>${l.length}</b></button>`).join('')}</div>
    <div class="board oneonly">${Object.entries(L).map(([k, [t, l, e]]) => `<section class="lane ${k === lane ? 'sel' : ''}" data-key="${k}" ${k === 'done' ? 'style="grid-column:1/-1"' : ''}><h2>${t} <span>${l.length}</span></h2>${k === 'done' ? `<div class="board">${l.map(orderCard).join('')}</div>` : l.map(orderCard).join('')}${l.length ? '' : `<p class="soft">${e}</p>`}</section>`).join('')}</div>`);
  };
  redraw(); if (page2 === 'all') search();
}
async function search(more) {
  const h = history1, q = h.q; try { const r = await api(`/api/admin/orders?q=${encodeURIComponent(q)}${more ? `&before=${h.rows.at(-1).id}` : ''}`); if (q !== h.q) return; h.rows = more ? [...h.rows, ...r.orders] : r.orders; h.more = r.more; h.ready = true; } catch (e) { return oops(e.message); }
  if (tab() === 'orders' && page2 === 'all') redraw();
}
let wait;
function allOrders(seg) {
  const h = history1;
  show(`<div class="head" style="flex-wrap:wrap"><h1>Orders</h1>${seg}</div><input type="search" class="field" id="oq" placeholder="Name, mobile, address or order number" aria-label="Search orders" value="${esc(h.q)}">
    <section class="card list">${h.rows.map((o) => `<button class="rowcard" data-key="h${o.id}" data-order="${o.id}"><span class="cut"><b>${esc(o.name)}</b><br><span class="soft small">Order ${o.id}, ${day(o.created_at)} at ${clock(o.created_at)}</span></span><span class="tag ${o.status}">${STATUS[o.status]}</span><b class="num">${rs(o.total)}</b></button>`).join('') || `<p class="empty">${h.ready ? 'No orders found.' : 'Loading…'}</p>`}</section>${h.more ? '<button class="btn plain" data-older>Show older orders</button>' : ''}`);
  $('#oq').oninput = (e) => { h.q = e.target.value; clearTimeout(wait); wait = setTimeout(() => search(), 250); };
}
function orderSheet(id) {
  const o = D.orders.find((x) => x.id === id) || history1.rows.find((x) => x.id === id); if (!o) return;
  const msg = { placed: 'your order is received', packed: 'your order is packed', out: 'your order is on the way', delivered: 'your order is delivered. Thank you!', cancelled: 'your order is cancelled' }, rider = D.riders.find((r) => r.id === o.rider_id);
  const wa = `https://wa.me/91${o.phone}?text=${encodeURIComponent(`Hello ${o.name}, ${msg[o.status]}. Order ${o.id}, ${D.settings.name}`)}`;
  openSheet(`<div class="sheethead"><h2>Order ${o.id}</h2><button class="icon" data-close aria-label="Close">${icon('x')}</button></div><div class="stack" style="padding-bottom:16px">
    <div class="row"><span class="tag ${o.status}">${STATUS[o.status]}</span><span class="tag ${o.pay_status === 'refund_due' ? 'due' : ''}">${money(o)}</span><span>${esc(slotText(o.slot))}</span></div>${o.issue ? `<p class="trouble">${icon('triangle-alert')}${esc(o.issue)}</p>` : ''}
    <div><h3>${esc(o.name)}</h3><p>${esc(o.address)}</p>${o.note ? `<p class="note" style="margin-top:8px">${esc(o.note)}</p>` : ''}</div>
    <div class="row"><a class="btn plain sm" href="tel:+91${o.phone}">${icon('phone')}${o.phone}</a><a class="btn plain sm" target="_blank" rel="noopener" href="${esc(wa)}">${icon('message-circle')}WhatsApp</a><a class="btn plain sm" href="https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}" target="_blank" rel="noopener">${icon('map-pin')}Map</a><button class="btn plain sm" data-slip="${o.id}">${icon('printer')}Print</button></div>
    <div>${o.items.map((i) => `<div class="need2" style="--t:${tint(i)}">${face(i)}<span><b>${esc(i.name)}</b><br><span class="soft small">${esc(pack(i.size, i.unit))} × ${i.qty}</span></span><b class="num">${rs(i.qty * i.price)}</b></div>`).join('')}</div>
    <div><div class="sum"><span>Delivery</span><span>${o.delivery ? rs(o.delivery) : 'Free'}</span></div>${o.discount ? `<div class="sum green"><span>Coupon ${esc(o.coupon)}</span><span>−${rs(o.discount)}</span></div>` : ''}${o.gullak ? `<div class="sum green"><span>Gullak</span><span>−${rs(o.gullak)}</span></div>` : ''}<div class="sum total"><span>Total</span><span class="num">${rs(o.total)}</span></div></div>
    <div class="timeline small">${[['Ordered', o.created_at], ['Packed', o.packed_at], [rider ? `Sent with ${rider.name}` : 'Sent', o.out_at], ['Delivered', o.delivered_at], ['Cancelled', o.cancelled_at]].filter((x) => x[1]).map(([t, at]) => `<span class="soft">${day(at)}, ${clock(at)}</span><b>${esc(t)}</b>`).join('')}</div>${o.stars ? `<p class="stars" style="font-size:16px">${icon('star')}${o.stars} of 5${o.review ? `: ${esc(o.review)}` : ''}</p>` : ''}
    ${['placed', 'packed', 'out'].includes(o.status) ? `<div class="row">${o.status === 'out' ? `<button class="btn plain" data-set="packed" data-id="${o.id}">${icon('undo-2')}Bring back from rider</button>` : ''}<button class="btn danger" data-set="cancelled" data-id="${o.id}">Cancel order</button></div>` : ''}</div>`);
}
function slip(id) {
  const o = D.orders.find((x) => x.id === id) || history1.rows.find((x) => x.id === id);
  $('#slip').innerHTML = `<h2>${esc(D.settings.name)}</h2><p>Order ${o.id}<br>${esc(slotText(o.slot))}</p><p><b>${esc(o.name)}</b>, ${o.phone}<br>${esc(o.address)}${o.note ? `<br>Note: ${esc(o.note)}` : ''}</p><table>${o.items.map((i) => `<tr><td>${esc(i.name)} ${esc(pack(i.size, i.unit))} × ${i.qty}</td><td>${rs(i.qty * i.price)}</td></tr>`).join('')}<tr><td>Delivery</td><td>${rs(o.delivery)}</td></tr>${o.discount ? `<tr><td>Coupon</td><td>−${rs(o.discount)}</td></tr>` : ''}${o.gullak ? `<tr><td>Gullak</td><td>−${rs(o.gullak)}</td></tr>` : ''}<tr><td><b>Total</b></td><td><b>${rs(o.total)}</b></td></tr></table><p><b>${o.pay_status === 'paid' ? 'Paid' : 'Take cash'}</b></p>`;
  document.body.classList.add('printing'); print(); document.body.classList.remove('printing');
}

/* ---------- morning rates ---------- */
function rates() {
  redraw = () => {
    show(`<div><h1>Today's rates</h1><p class="soft" style="margin-top:6px">After the mandi, fill in what you paid, your selling price and how many packs you bought. All amounts are for one pack.</p></div>
  <form id="rf" class="stack"><section class="card list"><div class="rrow rhd"><span>Item</span><span>You paid ₹</span><span>Sell at ₹</span><span>Packs bought</span><span style="text-align:right">You earn</span></div>${D.products.filter((p) => p.active).map((p) => `<div class="rrow" data-key="r${p.id}" data-id="${p.id}" style="--t:${tint(p)}"><div class="who">${face(p)}<span><b>${esc(p.name)}</b><br><span class="soft small">${esc(pack(p.size, p.unit))}, ${p.stock} in stock</span></span></div>
    <label class="f"><span>You paid ₹</span><input name="cost" type="number" inputmode="numeric" min="0" required value="${p.cost}"></label><label class="f"><span>Sell at ₹</span><input name="price" type="number" inputmode="numeric" min="1" required value="${p.price}"></label><label class="f"><span>Packs bought</span><input name="add" type="number" inputmode="numeric" min="0" placeholder="0"></label><span class="gain" data-keep></span></div>`).join('')}</section>
    <div class="savebar" data-keep id="sb" hidden><b id="sbt"></b><button class="btn">Save rates</button></div></form>
  <form class="card stack" id="waste"><h3>Something spoiled?</h3><div class="two"><label class="f">Item<select name="id">${D.products.filter((p) => p.stock).map((p) => `<option value="${p.id}">${esc(p.name)}, ${esc(pack(p.size, p.unit))}</option>`).join('')}</select></label><label class="f">Packs thrown away<input name="qty" type="number" inputmode="numeric" min="1" required></label></div><button class="btn plain">Record waste</button></form>`);
    calc();
  };
  const rows = () => [...document.querySelectorAll('.rrow[data-id]')].map((r) => { const p = D.products.find((x) => x.id === +r.dataset.id), v = { id: p.id, cost: +$('[name=cost]', r).value, price: +$('[name=price]', r).value, add: +$('[name=add]', r).value || 0 }; return { r, v, dirty: v.cost !== p.cost || v.price !== p.price || v.add > 0 }; });
  const calc = () => {
    let n = 0; for (const { r, v, dirty } of rows()) { r.classList.toggle('dirty', dirty); if (dirty) n++; const g = v.price - v.cost, e = $('.gain', r); e.textContent = v.price ? `${signed(g)} (${Math.round(g / v.price * 100)}%)` : ''; e.className = 'gain ' + (g < 0 ? 'red' : g ? 'green' : 'soft'); }
    $('#sb').hidden = !n; $('#sbt').textContent = `${n} item${n === 1 ? '' : 's'} changed`;
  };
  redraw(); $('#rf').addEventListener('input', calc);
  $('#rf').onsubmit = async (e) => {
    e.preventDefault(); const ch = rows().filter((x) => x.dirty).map((x) => x.v), loss = ch.filter((r) => r.price < r.cost).length;
    if (loss && !await ask('Sell at a loss?', `${loss} item${loss === 1 ? '' : 's'} will sell below what you paid.`, 'Save anyway')) return;
    busy($('#sb .btn'), async () => { await save('/api/admin/rates', { rows: ch }, 'Rates saved'); document.querySelectorAll('[name=add]').forEach((i) => { i.value = ''; }); redraw(); });
  };
  $('#waste').onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('.btn', f), async () => { await save('/api/admin/wastage', { id: +f.elements.id.value, qty: +f.qty.value }, 'Waste recorded'); f.qty.value = ''; redraw(); }); };
}

/* ---------- items ---------- */
function items() {
  redraw = () => {
    const t = find.toLowerCase(), F = { all: ['All', () => true], live: ['In shop', (p) => p.active], low: ['Low stock', (p) => p.active && p.stock < 6], off: ['Hidden', (p) => !p.active] }, l = D.products.filter((p) => F[only][1](p) && `${p.name} ${p.hindi} ${p.category}`.toLowerCase().includes(t));
    show(`${top0('Items', `<button class="btn" data-item="0">${icon('plus')}Add item</button>`)}<input type="search" class="field" id="iq" placeholder="Search items" aria-label="Search items"><div class="cats">${Object.entries(F).map(([k, [n, f]]) => `<button class="chip" data-only="${k}" aria-pressed="${k === only}">${n} <b>${D.products.filter(f).length}</b></button>`).join('')}</div>
    <section class="card list">${l.map((p) => `<div class="irow ${p.active ? '' : 'off0'}" data-key="p${p.id}" style="--t:${tint(p)}"><div class="pic">${thumb(p)}</div><button class="nm" data-item="${p.id}"><b>${esc(p.name)}</b> <span class="soft">${esc(p.hindi)}</span><br><span class="soft small">${esc(pack(p.size, p.unit))}, ${rs(p.price)}</span></button><button class="icon" data-item="${p.id}" aria-label="Edit ${esc(p.name)}">${icon('pencil')}</button><div class="stk"><label class="row flat small"><span class="soft">Packs</span><input class="field stkin" type="number" inputmode="numeric" min="0" value="${p.stock}" data-stock="${p.id}" aria-label="Packs of ${esc(p.name)} in stock"></label><input type="checkbox" class="switch" data-active="${p.id}" ${p.active ? 'checked' : ''} aria-label="Show ${esc(p.name)} in shop"></div></div>`).join('') || '<p class="empty">No items here.</p>'}</section>`);
    $('#iq').oninput = (e) => { find = e.target.value; redraw(); };
  };
  redraw();
  $('#view').onchange = async (e) => {
    const d = e.target.dataset, id = d.stock || d.active; if (!id) return;
    const body = d.stock ? { stock: +e.target.value } : { active: e.target.checked }, p = D.products.find((x) => x.id === +id);
    try { await save(`/api/admin/products/${id}/quick`, body, d.stock ? `${p.name}: ${body.stock} packs` : `${p.name} is ${body.active ? 'in the shop' : 'hidden'}`); } catch (x) { oops(x.message); } redraw();
  };
}
const shrink = async (file) => {
  const b = await createImageBitmap(file).catch(() => { throw new Error('This photo cannot be opened'); });
  const c = document.createElement('canvas'), s = Math.min(b.width, b.height); c.width = c.height = 560;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 560, 560); x.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, 560, 560);
  return c.toDataURL('image/jpeg', 0.82);
};
const formHead = (t) => `<div class="sheethead"><h2>${t}</h2><button type="button" class="icon" data-close aria-label="Close">${icon('x')}</button></div>`;
const formFoot = '<div class="foot"><button type="button" class="btn plain" data-close>Close</button><button class="btn grow" id="ok">Save</button></div>';
const toggle = (n, t, on) => `<label class="toggle"><b>${t}</b><input type="checkbox" class="switch" name="${n}" ${on ? 'checked' : ''}></label>`;
function itemForm(id) {
  const p = D.products.find((x) => x.id === id) || { name: '', hindi: '', category: 'Sabzi', emoji: '', size: 0.5, unit: 'kg', price: '', cost: '', stock: 0, active: 1, mrp: 0, about: '', tip: '', img: '' };
  openSheet(`<form>${formHead(id ? 'Edit item' : 'Add item')}<div class="stack" style="padding-bottom:20px"><div class="two"><label class="f">Name<input name="name" required maxlength="60" value="${esc(p.name)}"></label><label class="f">Local name<input name="hindi" maxlength="60" value="${esc(p.hindi)}"></label>
    <label class="f">You paid ₹<input name="cost" type="number" inputmode="numeric" min="0" required value="${p.cost}"></label><label class="f">Sell at ₹<input name="price" type="number" inputmode="numeric" min="1" required value="${p.price}"></label>
    <label class="f">Pack size<input name="size" type="number" step="any" min="0.01" required value="${p.size}"></label><label class="f">Unit<select name="unit">${[...new Set(['kg', 'piece', 'bunch', p.unit])].map((u) => `<option ${u === p.unit ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
    <label class="f">Packs in stock<input name="stock" type="number" inputmode="numeric" min="0" required value="${p.stock}"></label><label class="f">Market price ₹ (optional)<input name="mrp" type="number" inputmode="numeric" min="0" value="${p.mrp || ''}"></label>
    <label class="f">Category<input name="category" required maxlength="30" list="cats" value="${esc(p.category)}"></label><label class="f">Your own photo<input name="photo" type="file" accept="image/*"></label></div>
    <p class="soft small">For half a kilo, write 0.5 and choose kg. Fill the market price only if it is real: customers see it crossed out.</p>
    <div><p style="font-weight:600;font-size:15px;margin-bottom:8px">Or choose a ready photo</p><div class="lib">${D.library.map((n) => `<label title="${n}" style="--t:${tint({ img: `p/${n}.webp` })}"><input type="radio" name="library" value="${n}" ${p.img === `p/${n}.webp` ? 'checked' : ''}><img src="/photos/s/${n}.webp" alt="${n}" loading="lazy"></label>`).join('')}</div></div>
    <label class="f">About this item<input name="about" maxlength="300" value="${esc(p.about)}"></label><label class="f">How to keep it fresh<input name="tip" maxlength="200" value="${esc(p.tip)}"></label><datalist id="cats">${[...new Set(D.products.map((x) => x.category))].map((c) => `<option value="${esc(c)}">`).join('')}</datalist>${toggle('active', 'Show in shop', p.active)}</div>${formFoot}</form>`);
  $('form', sheet).onsubmit = (e) => {
    e.preventDefault(); const f = e.target.elements;
    busy($('#ok'), async () => {
      const photo = f.photo.files[0] ? await shrink(f.photo.files[0]) : null;
      await save('/api/admin/products' + (id ? '/' + id : ''), { name: f.name.value, hindi: f.hindi.value, category: f.category.value, emoji: p.emoji, size: +f.size.value, unit: f.unit.value, cost: +f.cost.value, price: +f.price.value, stock: +f.stock.value, active: f.active.checked, photo, library: f.library?.value || '', mrp: +f.mrp.value || 0, about: f.about.value, tip: f.tip.value }, 'Item saved');
      closeSheet(); redraw();
    });
  };
}

/* ---------- customers ---------- */
async function customers() {
  show(top0('Customers') + '<div class="bones" style="--h:70px"><i></i><i></i><i></i></div>');
  try { people = (await api('/api/admin/customers')).customers; } catch (e) { return oops(e.message); }
  if (tab() !== 'customers') return;
  redraw = () => {
    const t = find.toLowerCase(), l = people.filter((c) => `${c.name} ${c.phone} ${c.address}`.toLowerCase().includes(t));
    show(`${top0('Customers', `<b class="soft">${people.length}</b>`)}${people.length ? `<input type="search" class="field" id="cq" placeholder="Name, mobile or address" aria-label="Search customers"><section class="card list">${l.map((c) => `<div class="rowcard" data-key="c${c.phone}"><span><b>${esc(c.name)}</b> <span class="soft">${c.phone}</span><br><span class="soft small">${c.orders} delivered${c.cancelled ? `, ${c.cancelled} cancelled` : ''}, last order ${day(c.last)}</span></span><b class="num">${rs(c.spent)}</b><span class="icons">${c.account ? `<button class="icon" data-newcode="${c.account}" aria-label="New login code for ${esc(c.name)}" title="New login code">${icon('key-round')}</button>` : ''}<a class="icon" href="https://wa.me/91${c.phone}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(c.name)}">${icon('message-circle')}</a></span></div>`).join('') || '<p class="empty">Nobody found.</p>'}</section>` : none('mango', 'No customers yet', 'Everyone who orders will be listed here with what they spent.')}`);
    if ($('#cq')) $('#cq').oninput = (e) => { find = e.target.value; redraw(); };
  };
  redraw();
}

/* ---------- activity ---------- */
let acts = { rows: [], more: false };
async function activity(older) {
  if (older !== true) { acts = { rows: [], more: false }; show(top0('Activity') + '<div class="bones" style="--h:60px"><i></i><i></i><i></i></div>'); }
  try { const r = await api('/api/admin/activity' + (older === true ? '?before=' + acts.rows.at(-1).id : '')); acts = { rows: [...acts.rows, ...r.rows], more: r.more }; } catch (e) { return oops(e.message); }
  if (tab() !== 'activity') return;
  redraw = () => show(`${top0('Activity')}<p class="soft">Every change made in Admin or by a rider. Kept for 180 days.</p>${acts.rows.length ? `<section class="card list">${acts.rows.map((a) => `<div class="rowcard" data-key="a${a.id}"><span><b>${esc(a.what)}</b><br><span class="soft small">${esc(a.who)}, ${day(a.at)} at ${clock(a.at)}</span></span></div>`).join('')}</section>${acts.more ? '<button class="btn plain" data-older>Show older</button>' : ''}` : none('spinach', 'Nothing yet', 'Changes you make from now on show here.')}`);
  redraw();
}

/* ---------- riders ---------- */
function riders() {
  redraw = () => show(`${top0('Riders', `<button class="btn" data-person="0">${icon('plus')}Add rider</button>`)}<p class="soft">Riders open <b>${esc(location.origin)}/rider</b> and log in with their mobile number and PIN.</p>
  ${D.riders.length ? `<section class="card list">${D.riders.map((r) => { const n = D.orders.filter((o) => o.rider_id === r.id && o.status === 'out').length; return `<button class="rowcard" data-person="${r.id}"><span class="row flat"><span class="avatar">${esc(r.name[0])}</span><span><b>${esc(r.name)}</b><br><span class="soft small">${r.phone}${n ? `, ${n} on the way` : ''}</span></span></span><span class="tag ${r.active ? 'delivered' : ''}">${r.active ? 'Working' : 'Stopped'}</span>${icon('chevron-right')}</button>`; }).join('')}</section>` : none('peas', 'No riders yet', 'Add yourself first if you deliver on your own.')}`);
  redraw();
}
function riderForm(id) {
  const r = D.riders.find((x) => x.id === id) || { name: '', phone: '', active: 1 };
  openSheet(`<form>${formHead(id ? 'Edit rider' : 'Add rider')}<div class="stack" style="padding-bottom:20px"><label class="f">Name<input name="name" required value="${esc(r.name)}"></label><label class="f">Mobile number${tel(r.phone, 'autocomplete="off" required')}</label>
    <label class="f">${id ? 'New 6 digit PIN (leave empty to keep)' : '6 digit PIN'}<input name="pin" inputmode="numeric" pattern="\\d{6}" maxlength="6" autocomplete="off" ${id ? '' : 'required'}></label>${toggle('active', 'Working with us', r.active)}</div>${formFoot}</form>`);
  $('form', sheet).onsubmit = (e) => { e.preventDefault(); const f = e.target.elements; busy($('#ok'), async () => { await save('/api/admin/riders' + (id ? '/' + id : ''), { name: f.name.value, phone: f.phone.value, pin: f.pin.value, active: f.active.checked }, 'Rider saved'); closeSheet(); redraw(); }); };
}

/* ---------- banners and announcement ---------- */
const COLORS = { haldi: 'Yellow', green: 'Green', tomato: 'Red', brinjal: 'Purple', sky: 'Blue' };
const bshow = (b) => `<span class="bprev c-${esc(b.color)}"><span><span class="big">${esc(b.title || 'Big words')}</span><span class="bsub">${esc(b.text)}</span></span>${b.img ? `<img src="${esc(b.img.startsWith('data:') ? b.img : cutout(b.img))}" alt="">` : ''}</span>`;
/* what the Indian calendar says to customers, and what to stock for it */
const calNow = () => allDays(D.settings.days);
function stockCard() {
  const now = isoOf(Date.now()), l = nextDays(calNow(), now, 12).slice(0, 3); if (!l.length) return '';
  return `<section class="card stack" data-key="soon"><div class="row between flat"><h3>Coming up, what to stock</h3><button class="link" data-tab="days">Calendar</button></div>${l.map((e) => { const ps = e.buy.map((n) => D.products.find((p) => p.name === n && p.active)).filter(Boolean), low = ps.filter((p) => p.stock < 15); return `<div class="soonrow"><b class="sdate">${dateOf(e.d).getDate()}<small>${dateOf(e.d).toLocaleDateString('en-IN', { month: 'short' })}</small></b><span><b>${esc(e.n)}</b><br><span class="small soft">${ps.length ? `People buy ${esc(ps.slice(0, 5).map((p) => p.name).join(', '))}.` : esc(e.t)}</span>${low.length ? `<br><span class="small red">Low now: ${esc(low.map((p) => `${p.name} (${p.stock})`).join(', '))}</span>` : ''}</span></div>`; }).join('')}</section>`;
}
let daysMore = 45;
function days() {
  redraw = () => {
    const now = isoOf(Date.now()), l = calNow().filter((x) => x.to >= now && x.d <= dayAdd(now, daysMore));
    show(`${top0('Tyohaar calendar', `<button class="btn" id="newday">${icon('plus')}Add your own day</button>`)}
    <p class="soft">These days show by themselves in the announcement line, on Home and in the customer's calendar. Switch off a day you don't want. The calendar has dates up to 31 December 2027.</p>
    <section class="card list">${l.map((e) => `<div class="dayrow ${e.off ? 'offb' : ''}" data-key="${esc(e.key)}"><b class="sdate">${dateOf(e.d).getDate()}<small>${dateOf(e.d).toLocaleDateString('en-IN', { month: 'short' })}</small></b><span class="grow"><b>${esc(e.n)}</b> <span class="soft small">${dateOf(e.d).toLocaleDateString('en-IN', { weekday: 'long' })}</span><br><span class="small">${esc(sayDay(e, now))}</span></span>${e.k === 'own' ? `<button class="icon" data-delday="${esc(e.key)}" aria-label="Delete ${esc(e.n)}">${icon('trash-2')}</button>` : `<input type="checkbox" class="switch" data-daykey="${esc(e.key)}" ${e.off ? '' : 'checked'} aria-label="Show ${esc(e.n)}">`}</div>`).join('') || '<p class="soft" style="padding:16px">No days here.</p>'}</section>${daysMore < 370 ? '<button class="btn plain" id="moredays">Show the whole year</button>' : ''}`);
  };
  redraw(); const v = $('#view');
  v.onchange = async (e) => { const k = e.target.dataset.daykey; if (!k) return; try { await save('/api/admin/days', { key: k, on: e.target.checked }, e.target.checked ? 'Customers see this day' : 'Hidden from customers'); } catch (x) { oops(x.message); } redraw(); };
  v.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'moredays') { daysMore = 370; redraw(); } else if (b.dataset.delday) { if (await ask('Delete this day?', 'Customers will not see it any more.', 'Delete')) busy(b, async () => { await save('/api/admin/days', { remove: b.dataset.delday }, 'Day deleted'); redraw(); }); }
    else if (b.id === 'newday') {
      openSheet(`${formHead('Add your own day')}<form id="dayf" class="stack" style="padding-bottom:20px"><label class="f">Date<input type="date" name="d" required min="${isoOf(Date.now())}"></label><label class="f">Name<input name="name" required minlength="2" maxlength="40" placeholder="Shop anniversary"></label><label class="f">What customers read<input name="text" required minlength="4" maxlength="120" placeholder="Fresh methi comes from Ardhapur this morning"></label><fieldset class="daypick"><legend>Sabzi to show, up to 8</legend>${D.products.filter((p) => p.active).map((p) => `<label><input type="checkbox" name="i" value="${esc(p.name)}">${esc(p.name)}</label>`).join('')}</fieldset><button class="btn wide">Add this day</button></form>`);
      $('#dayf').onsubmit = (x) => { x.preventDefault(); const f = x.target; busy($('.btn', f), async () => { await save('/api/admin/days', { d: f.d.value, name: f.name.value, text: f.text.value, items: [...f.querySelectorAll('[name=i]:checked')].map((i) => i.value) }, 'Day added'); closeSheet(); redraw(); }); };
    }
  };
  leave = () => { v.onchange = v.onclick = null; };
}
function banners() {
  redraw = () => {
    show(`${top0('Banners', `<button class="btn" data-banner="0">${icon('plus')}New banner</button>`)}
    <form class="card stack" id="nf"><label class="f">Announcement at the top of the shop<input name="notice" maxlength="140" value="${esc(D.settings.notice)}" placeholder="Kal dukaan band rahegi"></label><button class="btn plain">Save announcement</button></form>
    <p class="soft">Your banners slide at the top of the home page, before the ready ones the app makes itself.</p>
    ${D.banners.length ? `<div class="split">${D.banners.map((b) => `<button class="bcard ${b.active ? '' : 'offb'}" data-banner="${b.id}" data-key="b${b.id}">${bshow(b)}<span class="row between flat"><b>${b.active ? 'Showing now' : 'Stopped'}</b>${icon('pencil')}</span></button>`).join('')}</div>` : none('mango', 'No banners of your own yet', 'Make one for a festival, a new vegetable or an offer.')}`);
    $('#nf').onsubmit = (e) => { e.preventDefault(); busy($('.btn', e.target), () => save('/api/admin/settings', { ...D.settings, notice: e.target.notice.value }, 'Announcement saved')); };
  };
  redraw();
}
function bannerForm(id) {
  const b = D.banners.find((x) => x.id === id) || { title: '', text: '', color: 'haldi', img: 'p/tomato.webp', link: '#all', active: 1 }; let own = null;
  const cats = [...new Set(D.products.filter((p) => p.active).map((p) => p.category))], links = [['#all', 'All items'], ['#dishes', 'Dishes'], ['#col/offers', 'Offers'], ...cats.map((c) => ['#cat/' + encodeURIComponent(c), c])];
  openSheet(`<form>${formHead(id ? 'Edit banner' : 'New banner')}<div class="stack" style="padding-bottom:20px"><div id="bp"></div><label class="f">Big words<input name="title" required minlength="2" maxlength="50" value="${esc(b.title)}" placeholder="Fresh mangoes are here"></label><label class="f">Small words<input name="text" maxlength="90" value="${esc(b.text)}"></label>
    <div class="two"><label class="f">Colour<select name="color">${Object.entries(COLORS).map(([k, t]) => `<option value="${k}" ${k === b.color ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="f">Opens<select name="link">${links.map(([k, t]) => `<option value="${esc(k)}" ${k === b.link ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>
    <label class="f">Your own photo<input name="photo" type="file" accept="image/*"></label><div class="lib">${D.library.map((n) => `<label title="${n}" style="--t:${tint({ img: `p/${n}.webp` })}"><input type="radio" name="library" value="${n}" ${b.img === `p/${n}.webp` ? 'checked' : ''}><img src="/products/${n}.webp" alt="${n}" loading="lazy"></label>`).join('')}</div>${toggle('active', 'Show in the shop', b.active)}${id ? '<button type="button" class="btn danger" id="bdel">Delete banner</button>' : ''}</div>${formFoot}</form>`);
  const f = $('form', sheet), draw = () => { const v = f.elements, lib = v.library?.value; $('#bp').innerHTML = bshow({ title: v.title.value, text: v.text.value, color: v.color.value, img: own || (lib ? `p/${lib}.webp` : b.img) }); };
  f.oninput = draw; draw();
  f.photo.onchange = async () => { try { own = f.photo.files[0] ? await shrink(f.photo.files[0]) : null; } catch (e) { oops(e.message); } draw(); };
  f.onsubmit = (e) => { e.preventDefault(); const v = f.elements; busy($('#ok'), async () => { await save('/api/admin/banners' + (id ? '/' + id : ''), { title: v.title.value, text: v.text.value, color: v.color.value, link: v.link.value, photo: own, library: own ? '' : v.library?.value || '', active: v.active.checked }, 'Banner saved'); closeSheet(); redraw(); }); };
  if (id) $('#bdel').onclick = async (e) => { const btn = e.currentTarget; if (await ask('Delete this banner?', b.title, 'Delete', true)) busy(btn, async () => { await save('/api/admin/banners/' + id, { remove: true }, 'Banner deleted'); closeSheet(); redraw(); }); };
}

/* ---------- coupons ---------- */
function coupons() {
  redraw = () => show(`${top0('Coupons', `<button class="btn" data-newcoupon>${icon('plus')}New coupon</button>`)}${D.coupons.length ? `<div class="split">${D.coupons.map((c) => `<div class="coupon" style="${c.active ? '' : 'background:#e6ebe4'}"><span><code>${esc(c.code)}</code><br>${c.kind === 'pct' ? `${c.value}% off, up to ${rs(c.max_off)}` : rs(c.value) + ' off'} above ${rs(c.min_order)}<br><span class="soft small">${c.active ? c.shown ? 'On the home screen' : 'Secret code' : 'Stopped'}${c.once ? ', once per customer' : ''}</span></span><input type="checkbox" class="switch" data-coupon="${esc(c.code)}" ${c.active ? 'checked' : ''} aria-label="${esc(c.code)} on"></div>`).join('')}</div>` : none('capsicum', 'No coupons yet', 'Make one to bring in new customers.')}`);
  redraw();
}
function couponForm() {
  openSheet(`<form>${formHead('New coupon')}<div class="stack" style="padding-bottom:20px"><label class="f">Code<input name="code" required minlength="3" maxlength="20" placeholder="PEHLA50" autocapitalize="characters" style="text-transform:uppercase"></label><div class="two"><label class="f">Type<select name="kind"><option value="flat">₹ off</option><option value="pct">% off</option></select></label><label class="f">Discount<input name="value" type="number" inputmode="numeric" min="1" required></label>
    <label class="f">Minimum order ₹<input name="minOrder" type="number" inputmode="numeric" min="0" value="199" required></label><label class="f" id="mx" hidden>Largest discount ₹<input name="maxOff" type="number" inputmode="numeric" min="0" value="50" required></label></div>${toggle('once', 'One use per mobile number', true)}${toggle('shown', 'Show to everyone on the home screen', true)}</div>${formFoot}</form>`);
  const f = $('form', sheet); f.kind.onchange = () => { $('#mx').hidden = f.kind.value === 'flat'; };
  f.onsubmit = (e) => { e.preventDefault(); const v = f.elements; busy($('#ok'), async () => { await save('/api/admin/coupons', { code: v.code.value, kind: v.kind.value, value: +v.value.value, maxOff: +v.maxOff.value, minOrder: +v.minOrder.value, once: v.once.checked, shown: v.shown.checked, active: true }, 'Coupon saved'); closeSheet(); redraw(); }); };
}

/* ---------- report ---------- */
async function report() {
  show(top0('Last 30 days') + '<div class="bones" style="--h:160px"><i></i><i></i></div>');
  let r; try { r = await api('/api/admin/report'); } catch (e) { return oops(e.message); }
  if (tab() !== 'report') return;
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, days = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 29 + i); return r.days.find((x) => x.day === key(d)) || { day: key(d), orders: 0, sales: 0, profit: 0 }; });
  const head = ['Day', 'Orders', 'Sales', 'Item cost', 'Waste', 'Rider pay', 'Payment fee', 'Profit'], cells = (d) => [d.day, d.orders, d.sales, d.goods, d.waste, d.rider, d.fees, d.profit], sum = (k) => r.days.reduce((a, d) => a + d[k], 0), n = sum('orders'), best = Math.max(1, ...r.top.map((t) => t.margin));
  show(`${top0('Last 30 days')}<section class="money"><div><span class="soft">Profit (estimate)</span><div class="big">${signed(sum('profit'))}</div></div><div class="kpis">${[['Sales', rs(sum('sales'))], ['Orders', n], ['Average order', rs(n ? Math.round(sum('sales') / n) : 0)], ['Waste', rs(sum('waste'))], ['Customers so far', r.customers], ['Ordered again', r.repeat]].map(([a, b]) => `<div><span class="soft small">${a}</span><b>${b}</b></div>`).join('')}</div></section>
  <section class="card"><h3>Sales by day</h3>${bars(days, (d, now) => now ? 'Today' : day(d.day + 'T00:00'), (d) => `${day(d.day + 'T00:00')}<br><b>${rs(d.sales)}</b> sales, ${d.orders} order${d.orders === 1 ? '' : 's'}<br>${signed(d.profit)} profit`, 7)}</section>
  <div class="split">${r.top.length ? `<section class="card"><h3 style="margin-bottom:10px">Items that earn the most</h3>${r.top.map((t) => `<div class="hbar"><span class="cut">${esc(t.name)}</span><i style="width:${Math.max(1, t.margin / best * 100)}%" title="${rs(t.sales)} sales"></i><b class="num">${signed(t.margin)}</b></div>`).join('')}</section>` : ''}
  ${r.reviews.length ? `<section class="card"><h3>What customers say</h3>${r.reviews.map((v) => `<p style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="stars">${icon('star')}${v.stars}</span> <b>${esc(v.name)}</b> <span class="soft small">order ${v.id}</span>${v.review ? `<br>${esc(v.review)}` : ''}</p>`).join('')}</section>` : ''}</div>
  <section class="card stack"><div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${r.days.map((d) => `<tr>${cells(d).map((c, i) => `<td>${i > 1 ? signed(c) : i ? c : day(c + 'T00:00')}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="8">Delivered orders will show here.</td></tr>'}</tbody></table></div><p class="soft small">Rent, your own salary and marketing are not included.</p><div class="row"><button class="btn plain sm" id="csv">${icon('download')}Download for Excel</button><a class="btn plain sm" href="/api/admin/backup" download>${icon('database-backup')}Download full backup</a></div></section>`);
  $('#csv').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[head, ...r.days.map(cells)].map((x) => x.join(',')).join('\n')], { type: 'text/csv' })); a.download = 'sales-report.csv'; a.click(); URL.revokeObjectURL(a.href); };
}

/* ---------- settings ---------- */
function settings() {
  const s = D.settings, n = (k, l, step = 1) => `<label class="f">${l}<input name="${k}" type="number" inputmode="decimal" min="0" step="${step}" required value="${s[k]}"></label>`, slot = (v = '') => { const [a, b] = v.split('-'); return `<div class="row flat slotrow"><input class="field" type="time" value="${a || ''}" aria-label="From" required><span>to</span><input class="field" type="time" value="${b || ''}" aria-label="To" required><button type="button" class="icon" data-rmslot aria-label="Remove">${icon('x')}</button></div>`; };
  show(`${top0('Settings')}<form class="setgrid" id="sf"><section class="card stack">${toggle('open', 'Shop is open for orders', s.open)}<div class="two"><label class="f">Shop name<input name="name" required maxlength="40" value="${esc(s.name)}"></label><label class="f">Shop WhatsApp number${tel(s.phone, 'autocomplete="off"')}</label></div></section>
    <section class="card stack"><h3>Delivery times</h3><div class="stack" id="slots" style="gap:10px">${s.slots.split(',').map(slot).join('')}</div><button type="button" class="btn plain sm" id="addslot">${icon('plus')}Add a time</button><div class="two">${n('leadMinutes', 'Stop orders before (minutes)')}${n('slotMax', 'Most orders per time (0 = no limit)')}</div></section>
    <section class="card stack"><h3>Money</h3><div class="two">${n('minOrder', 'Minimum order ₹')}${n('fee', 'Delivery fee ₹')}${n('freeAbove', 'Free delivery above ₹')}${n('riderPay', 'Rider pay per delivery ₹')}${n('payFeePct', 'Online payment fee %', 'any')}</div><p class="soft small">Online payment is ${D.online ? 'on' : 'off. Add your Razorpay keys on the server to turn it on'}.</p></section>
    <section class="card stack setmap"><div class="row between"><h3>Move the map to your shop</h3><button type="button" class="btn plain sm" id="gps">${icon('locate-fixed')}Use my location</button></div><div class="row flat"><input class="field grow" id="cityq" list="cityl" placeholder="Search your area or a landmark" aria-label="Search in Nanded" autocomplete="off"><datalist id="cityl"></datalist></div><div class="mapbox"><div class="map"></div><div class="cross">${icon('map-pin')}</div></div><p class="soft small" id="locnote">${s.lat === null ? 'Location not set yet.' : 'Location is set.'}</p>${n('radiusKm', 'Deliver up to (km)', 'any')}</section>
    <button type="button" class="open" data-tab="grow">${icon('rocket')}<span class="grow"><b>Gali order, Gullak, Sabzi card</b><br><span class="small soft">Now on the Grow page</span></span>${icon('chevron-right')}</button>
    <section class="card stack"><h3>Satellite photos on the map</h3><p class="soft small">The Nanded map works without this. To add a satellite button, make a free Esri account, create an API key for basemaps at <a href="https://location.arcgis.com" target="_blank" rel="noopener">location.arcgis.com</a> and paste it here. Check their free limit before you share your shop widely.</p><label class="f">Esri key (optional)${secret('satKey', `autocomplete="off" maxlength="1000" value="${esc(s.satKey || '')}"`)}</label></section>
    <div class="savebar"><b>Changes reach customers at once</b><button class="btn" id="ssave">Save settings</button></div></form>
    <form class="card stack wide1" id="pf"><h3>Change password</h3><label class="f">Current password${secret('old', 'autocomplete="current-password" required')}</label><label class="f">New password (10 or more characters)${secret('password', 'autocomplete="new-password" minlength="10" required')}</label><button class="btn plain">Change password</button></form>`);
  let at = s.lat === null ? null : { lat: s.lat, lng: s.lng };
  const say = (ok) => { $('#locnote').textContent = ok ? 'This place will be saved as your shop.' : 'Zoom in closer to your shop.'; };
  makeMap($('.map'), s.lat, s.lng, 16.5, { flat: true }).then((m) => {
    if (!m) return; map = m; if (s.lat !== null) zone(m, s.lat, s.lng, s.radiusKm); m.on('moveend', (e) => { if (!e.originalEvent) return; const c = m.getCenter(), ok = m.getZoom() >= 13; at = ok ? { lat: c.lat, lng: c.lng } : at; say(ok); });
  });
  $('#gps').onclick = (e) => busy(e.currentTarget, async () => { const [a, b] = await locate(); at = { lat: a, lng: b }; map?.flyTo({ center: [b, a], zoom: 17 }); say(true); });
  let hits = []; const cq = $('#cityq');
  const jump = (p) => { at = { lat: p.lat, lng: p.lng }; map?.flyTo({ center: [p.lng, p.lat], zoom: 16.5 }); say(true); };
  cq.oninput = async () => { const t = cq.value.trim().replace(/[/?#%]/g, ' '), full = (p) => [p.name, p.area].filter(Boolean).join(', '), was = hits.find((p) => full(p) === cq.value); if (was) return jump(was); if (t.length < 2) return; const r = await api('/api/city-search/' + encodeURIComponent(t.slice(0, 80))).catch(() => ({ places: [] })); hits = r.places; $('#cityl').innerHTML = hits.map((p) => `<option value="${esc(full(p))}">`).join(''); };
  cq.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); if (hits[0]) jump(hits[0]); } };
  $('#addslot').onclick = () => $('#slots').insertAdjacentHTML('beforeend', slot());
  $('#slots').onclick = (e) => { if (e.target.closest('[data-rmslot]')) { if (document.querySelectorAll('.slotrow').length < 2) return toast('Keep at least one delivery time'); e.target.closest('.slotrow').remove(); } };
  $('#sf').onsubmit = (e) => {
    e.preventDefault(); const f = e.target.elements, v = { ...D.settings, open: f.open.checked, name: f.name.value, phone: f.phone.value, notice: s.notice, satKey: f.satKey.value.trim(), lat: at ? at.lat : null, lng: at ? at.lng : null, slots: [...document.querySelectorAll('.slotrow')].map((r) => [...r.querySelectorAll('input')].map((i) => i.value.slice(0, 5)).join('-')).sort().join(',') };
    for (const k of ['minOrder', 'fee', 'freeAbove', 'radiusKm', 'leadMinutes', 'riderPay', 'payFeePct', 'slotMax']) v[k] = +f[k].value;
    busy($('#ssave'), async () => { await save('/api/admin/settings', v, 'Settings saved'); $('.side0 .logo').textContent = D.settings.name; });
  };
  $('#pf').onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('.btn', f), async () => { await api('/api/admin/password', { old: f.old.value, password: f.password.value }); f.reset(); toast('Password changed. Other devices are logged out.'); }); };
}

/* ---------- clicks ---------- */
addEventListener('hashchange', () => { if (D) swap(() => { route(); scrollTo(0, 0); }, 'tab'); });
document.addEventListener('change', (e) => { const c = e.target.dataset.coupon && D.coupons.find((x) => x.code === e.target.dataset.coupon); if (c) save('/api/admin/coupons', { code: c.code, kind: c.kind, value: c.value, maxOff: c.max_off, minOrder: c.min_order, once: !!c.once, shown: !!c.shown, active: !c.active }, c.active ? 'Coupon stopped' : 'Coupon is on').then(redraw, (x) => oops(x.message)); });
const moveTo = (t) => { if (sheet.open) { shutSheet(); location.replace('#' + t); } else location.hash = '#' + t; };
document.addEventListener('click', async (e) => { // weekly baskets
  const b = e.target.closest('[data-wk]'); if (!b) return; const { wk, id } = b.dataset;
  if (wk === 'stop' && !await ask('Stop this weekly basket?', 'The customer is told. They can start a new one any time.', 'Stop it', true)) return;
  busy(b, async () => { await save('/api/admin/weekly/' + id, { do: wk }, { pause: 'Paused', resume: 'Started again', stop: 'Stopped' }[wk]); redraw(); });
});
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || !D) return; const d = b.dataset;
  if (d.tab) moveTo(d.tab);
  else if ('more' in d) openSheet(`${formHead('More')}<div style="padding-bottom:12px">${['mandi', 'grow', 'weekly', 'prices', 'quality', 'map', 'places', 'notes', 'customers', 'riders', 'days', 'banners', 'coupons', 'report', 'activity', 'settings'].map((k) => `<button class="rowcard" data-tab="${k}" style="padding-inline:0;min-height:58px"><span class="row flat">${icon(PAGES[k][1])}<b>${PAGES[k][0]}</b></span><span></span>${icon('chevron-right')}</button>`).join('')}<a class="rowcard" href="/" style="padding-inline:0;min-height:58px;color:inherit;text-decoration:none"><span class="row flat">${icon('store')}<b>Open my shop</b></span></a><button class="rowcard" data-out style="padding-inline:0;min-height:58px"><span class="row flat red">${icon('log-out')}<b>Log out</b></span></button></div>`);
  else if ('out' in d) { await api('/api/admin/logout', {}).catch(() => {}); loginPage(); }
  else if ('alerts' in d) busy(b, async () => { await alertsStart('/api/admin/push'); store.set('adminAlerts', 1); myAlerts = true; beep(); toast('Alerts are on. New orders reach this device even when the page is closed.', null, 'bell'); redraw(); });
  else if ('noalerts' in d) busy(b, async () => { await alertsStop('/api/admin/push'); store.set('adminAlerts', 0); myAlerts = false; toast('Alerts are off on this device', null, 'info'); redraw(); });
  else if (d.note) { const n = D.notes.find((x) => x.id === +d.note); if (n?.link) moveTo(n.link.slice(1)); }
  else if (d.lane && PAGES[d.lane]) location.hash = '#' + d.lane; else if (d.lane) { lane = d.lane; page2 = 'board'; if (tab() === 'orders') redraw(); else location.hash = '#orders'; }
  else if (d.page2) { page2 = d.page2; redraw(); if (page2 === 'all') search(); }
  else if ('older' in d) busy(b, () => search(true));
  else if (d.only) { only = d.only; redraw(); }
  else if (d.item) itemForm(+d.item); else if (d.person) riderForm(+d.person); else if (d.banner) bannerForm(+d.banner); else if ('newcoupon' in d) couponForm(); else if (d.order) orderSheet(+d.order); else if (d.slip) slip(+d.slip);
  else if (d.sendback) { const o = D.orders.find((x) => x.id === +d.sendback); if (o.pay_status === 'refunding' || await ask(`Refund ${rs(o.total)} to ${o.name}?`, 'Razorpay sends the money back to the way it was paid. This cannot be undone.', 'Send refund', true)) busy(b, async () => { const r = await api(`/api/admin/orders/${o.id}/refund`, {}); await load(); redraw(); badges(); toast(r.done ? 'Refund completed' : 'Refund sent. The bank can take a few days.'); }); }
  else if (d.newcode) { const c = people.find((x) => x.account === +d.newcode); if (await ask(`New login code for ${c.name}?`, `Call ${c.phone} first to be sure it is really them. Their old password stops working.`, 'Make code')) busy(b, async () => { const r = await api(`/api/admin/customers/${c.account}/reset`, {}); openSheet(`${formHead('One-time code')}<div class="stack" style="padding-bottom:20px"><p>Read this code to ${esc(c.name)} on ${esc(c.phone)}. They log in with it as the password and then choose a new one.</p><div class="big" style="font-size:44px;letter-spacing:.08em">${r.code}</div><p class="soft">It is shown only once.</p></div>`); }); }
  else if ('older' in d) busy(b, () => activity(true));
  else if (d.refund) { if (await ask('Refund sent?', 'Press yes only after you have sent the refund from your Razorpay dashboard.', 'Yes, sent')) busy(b, async () => { await save('/api/admin/orders/' + d.refund, { refunded: true }, 'Marked as refunded'); redraw(); }); }
  else if (d.set) {
    const body = { status: d.set };
    if (d.set === 'out') { body.riderId = +$(`[data-rider="${d.id}"]`).value; if (!body.riderId) return toast(working().length ? 'Choose a rider' : 'Add a rider first'); }
    if (d.set === 'cancelled' && !await ask('Cancel this order?', 'Its vegetables go back into stock.', 'Cancel order', true)) return;
    busy(b, async () => { await save('/api/admin/orders/' + d.id, body, { packed: 'Marked as packed', out: 'Sent with the rider', cancelled: 'Order cancelled' }[d.set]); closeSheet(); redraw(); if (page2 === 'all') search(); });
  }
});
start().catch((e) => { if (e.code !== 401) app.innerHTML = `<div class="empty"><h2>Could not open the admin panel</h2><p>${esc(e.message)}</p><button class="btn">Try again</button></div>`, $('.btn').onclick = () => location.reload(); });
