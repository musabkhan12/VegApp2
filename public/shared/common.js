'use strict';
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (n) => '₹' + Number(n).toLocaleString('en-IN');
const pack = (size, unit) => unit === 'kg' && size < 1 ? `${Math.round(size * 1000)} g` : `${+(+size).toFixed(2)} ${unit}`;
const time12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
function slotText(s) {
  const [d, r] = s.split(' '), [a, b] = r.split('-'), day = new Date(d + 'T00:00'), t = new Date(); t.setHours(0, 0, 0, 0);
  const n = Math.round((day - t) / 864e5);
  return `${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : day.toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short' })}, ${time12(a)} to ${time12(b)}`;
}
const STATUS = { unpaid: 'Waiting for payment', placed: 'Order received', packed: 'Packed', out: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };
async function api(url, body) {
  let r;
  try {
    r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  } catch { throw new Error('No internet. Please check your connection.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong'), { code: r.status });
  return j;
}
/* ---------- messages: a picture, a colour and the words, at the top so they never cover a button ---------- */
let toastTimer;
const TONE = { ok: 'circle-check', bad: 'triangle-alert', info: 'info', bell: 'bell-ring' };
function toast(msg, act, tone = 'ok') { // act = [button text, function]
  let t = $('#toast');
  if (!t) {
    t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); t.popover = 'manual'; document.body.append(t); let y0 = null;
    t.addEventListener('pointerdown', (e) => { y0 = e.clientY; }); t.addEventListener('pointerup', (e) => { if (y0 !== null && y0 - e.clientY > 14) t.classList.remove('on'); y0 = null; }); // flick it away
  }
  t.className = 't-' + tone; t.innerHTML = `<i class="tcoin">${icon(TONE[tone])}</i><span>${esc(msg)}</span>${act ? `<button type="button">${esc(act[0])}</button>` : ''}`;
  if (act) $('button', t).onclick = () => { t.classList.remove('on'); act[1](); };
  try { t.hidePopover?.(); t.showPopover?.(); } catch { /* old phone: it still shows, below an open sheet */ } // stays above an open sheet
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('on'))); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), act ? 7000 : tone === 'bad' ? 5000 : 3000);
}
const oops = (msg) => toast(msg, null, 'bad');

/* ---------- forms: the problem is written under the field it belongs to ---------- */
const digits = (v) => String(v ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '').slice(0, 10);
const nicePhone = (v) => digits(v).replace(/^(\d{5})(\d+)/, '$1 $2');
const tel = (value = '', extra = 'autocomplete="tel-national" required', name = 'phone') => `<span class="telbox"><i>+91</i><input name="${name}" type="tel" inputmode="numeric" maxlength="16" placeholder="98765 43210" value="${esc(nicePhone(value))}" ${extra}></span>`;
const secret = (name, extra = '') => `<span class="eye"><input name="${name}" type="password" ${extra}><button type="button" class="icon" data-eye aria-label="Show">${icon('eye')}</button></span>`;
function phoneCheck(i) { const d = digits(i.value); i.setCustomValidity(!d ? (i.required ? 'Enter the mobile number' : '') : /^[6-9]\d{9}$/.test(d) ? '' : d.length < 10 ? `${10 - d.length} more digit${d.length === 9 ? '' : 's'} needed` : 'An Indian mobile number starts with 6, 7, 8 or 9'); }
function wrong(i) { // plain words instead of the browser's own
  if (i.type === 'tel') phoneCheck(i); const v = i.validity; if (v.valid) return '';
  if (v.customError) return i.validationMessage;
  if (v.valueMissing) return i.dataset.need || (i.type === 'checkbox' ? 'Tick this first' : 'Please fill this in');
  if (v.tooShort) return `Use at least ${i.minLength} ${i.type === 'password' ? 'characters' : 'letters'}`;
  if (v.rangeUnderflow) return `Must be ${i.min} or more`; if (v.rangeOverflow) return `Must be ${i.max} or less`;
  if (v.patternMismatch) return `Enter all ${i.maxLength} digits`; if (v.badInput || v.stepMismatch) return 'Write a full number'; return i.validationMessage;
}
function mark(i, msg) {
  const box = i.closest('label') || i.parentElement; let e = box.querySelector(':scope>.err');
  if (!msg) { e?.remove(); i.removeAttribute('aria-invalid'); return; }
  if (!e) { e = document.createElement('span'); e.className = 'err'; e.setAttribute('role', 'alert'); box.append(e); }
  e.innerHTML = icon('circle-x') + esc(msg); i.setAttribute('aria-invalid', 'true');
}
let firstBad = null;
document.addEventListener('invalid', (e) => { // the form was sent with a mistake in it
  const i = e.target; e.preventDefault(); mark(i, wrong(i));
  if (!firstBad) { firstBad = i; setTimeout(() => { firstBad = null; }, 0); i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); navigator.vibrate?.(30); }
}, true);
document.addEventListener('input', (e) => {
  const i = e.target; if (i.type === 'tel') { // 98765 43210, with the cursor where it was
    const left = i.value.slice(0, i.selectionStart).replace(/\D/g, '').length, n = nicePhone(i.value);
    if (n !== i.value) { const cut = i.value.replace(/\D/g, '').length - digits(i.value).length; i.value = n; let k = Math.max(0, left - Math.max(0, cut)), at = 0; while (k > 0 && at < n.length) if (/\d/.test(n[at++])) k--; i.setSelectionRange(at, at); }
    phoneCheck(i);
  }
  if (i.getAttribute?.('aria-invalid')) mark(i, wrong(i)); // the message goes away as soon as it is right
}, true);
document.addEventListener('focusout', (e) => { const i = e.target; if (/INPUT|SELECT|TEXTAREA/.test(i.tagName) && i.form && i.value && i.isConnected && !i.closest('[data-live]')) mark(i, wrong(i)); });
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-eye]'); if (!b) return; e.preventDefault(); const i = b.previousElementSibling, show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.innerHTML = icon(show ? 'eye-off' : 'eye'); b.setAttribute('aria-label', show ? 'Hide' : 'Show'); });
function blame(form, msg) { // an answer from the server goes under its field too
  const hit = [[/current password/i, 'old'], [/password/i, 'password'], [/\bPIN\b/, 'pin'], [/number|mobile/i, 'phone'], [/coupon|code/i, 'code'], [/\bname\b/i, 'name']].find(([re, n]) => re.test(msg) && form?.elements?.[n]?.nodeType);
  const i = hit && form.elements[hit[1]]; if (!i || i.type === 'hidden' || i.disabled) return false;
  mark(i, msg); i.focus(); return true;
}
async function busy(btn, fn) {
  if (btn.disabled) return;
  btn.disabled = true; btn.classList.add('busy');
  try { await fn(); } catch (e) { btn.disabled = false; if (!(e.code && blame(btn.form, e.message))) oops(e.message); } finally { btn.disabled = false; btn.classList.remove('busy'); }
}
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const icon = (n) => `<svg class="i" aria-hidden="true"><use href="/icons/ui.svg#${n}"/></svg>`;
const cutout = (img) => img.startsWith('p/') ? '/products/' + img.slice(2) : '/img/' + img; // on a clear background, for coloured banners
const photo = (img) => img.startsWith('p/') ? '/photos/t/' + img.slice(2) : '/img/' + img;
const LOCALE = () => ({ hi: 'hi-IN', mr: 'mr-IN-u-nu-latn' })[document.documentElement.lang] || 'en-IN'; // language of dates and times
const thumb = (p) => p.img ? `<img src="${esc(photo(p.img))}" alt="" loading="lazy" decoding="async">` : `<span aria-hidden="true">${esc(p.emoji || p.name[0])}</span>`;

/* A soft background colour for each ready photo */
const TINT = { tomato: 'ffe0d9', onion: 'f8dfe9', potato: 'f6ead0', carrot: 'ffe3cb', brinjal: 'e9def5', cucumber: 'daf0dd', capsicum: 'd5eedc', peas: 'e2f2cc', broccoli: 'e6f0cd', corn: 'fff0b8', spinach: 'dcf2cf', coriander: 'd6f0db', garlic: 'ebe6f2', ginger: 'f6e5cb', chilli: 'd9f3cd', lemon: 'fff2b0', okra: 'dff2cd', cabbage: 'e8f5d2', beetroot: 'f5dbe5', mushroom: 'f1e7de', banana: 'ffefb5', apple: 'ffdeda', mango: 'ffe1c6', pomegranate: 'fed9dd', guava: 'ecf2c5', papaya: 'ffe7c0', watermelon: 'dcf2d6' };
const tint = (p) => '#' + (TINT[/^p\/(\w+)/.exec(p?.img || '')?.[1]] || 'eef1e8');
const clock = (t) => new Date(t).toLocaleTimeString(LOCALE(), { hour: 'numeric', minute: '2-digit' });
const day = (t) => new Date(t).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });

/* ---------- redraw only what changed, so nothing flickers and scroll and typing stay put ---------- */
function paint(el, html) { const t = document.createElement('template'); t.innerHTML = html; if (typeof startLang === 'function') startLang.dom?.(t.content); kids(el, t.content); }
function kids(a, b) {
  const keyed = new Map(); for (const c of a.children) if (c.dataset.key) keyed.set(c.dataset.key, c);
  let cur = a.firstChild;
  for (const n of [...b.childNodes]) {
    const k = n.dataset?.key;
    const m = k ? keyed.get(k) : cur && cur.nodeName === n.nodeName && !cur.dataset?.key && (cur.id || '') === (n.id || '') ? cur : null;
    if (!m) { a.insertBefore(n, cur); continue; }
    if (m === cur) cur = cur.nextSibling; else a.insertBefore(m, cur);
    if (m.nodeType === 3) { if (m.data !== n.data) m.data = n.data; } else if (m.nodeType === 1 && !m.isEqualNode(n)) same(m, n);
  }
  while (cur) { const x = cur.nextSibling; cur.remove(); cur = x; }
}
function same(a, b) {
  if ('keep' in a.dataset) return; // maps look after themselves
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) { a.setAttribute(name, value); if (name === 'value' && a !== document.activeElement && !/^(radio|checkbox)$/.test(a.type)) a.value = value; if (name === 'checked') a.checked = true; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) { a.removeAttribute(name); if (name === 'checked') a.checked = false; }
  kids(a, b);
}

/* ---------- sheets and questions ---------- */
const sheet = $('#sheet'); let sheetGone = null;
function openSheet(html, cls = '', gone = null) {
  sheet.className = 'sheet ' + cls; sheet.innerHTML = html; sheet.scrollTop = 0; sheetGone = gone;
  if (!sheet.open) { sheet.showModal(); history.pushState({ sheet: 1 }, ''); }
}
const closeSheet = () => { if (sheet?.open) { shutSheet(); history.back(); } };
function shutSheet() { if (!sheet?.open) return; sheet.close(); sheet.style.transform = ''; const g = sheetGone; sheetGone = null; g?.(); }
if (sheet) {
  addEventListener('popstate', shutSheet);
  sheet.addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); });
  sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]')) closeSheet(); });
  let y0 = null, dy = 0; // pull down to close
  sheet.addEventListener('touchstart', (e) => { y0 = sheet.scrollTop <= 0 && !e.target.closest('.map,input,textarea,.rail') ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  sheet.addEventListener('touchmove', (e) => { if (y0 === null) return; dy = e.touches[0].clientY - y0; if (dy > 0 && sheet.scrollTop <= 0) { sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`; } else sheet.style.transform = ''; }, { passive: true });
  sheet.addEventListener('touchend', () => { if (y0 === null) return; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 110 && sheet.scrollTop <= 0) closeSheet(); y0 = null; });
}
function ask(title, text, yes = 'Yes', danger = false, pic = danger ? 'triangle-alert' : 'circle-help') { // our own yes/no box
  const d = document.createElement('dialog'); d.className = 'ask';
  d.innerHTML = `<i class="askcoin ${danger ? 'bad' : ''}">${icon(pic)}</i><h2>${esc(title)}</h2>${text ? `<p class="soft">${esc(text)}</p>` : ''}<div class="two"><button class="btn plain" value="">Go back</button><button class="btn ${danger ? 'red' : ''}" value="1">${esc(yes)}</button></div>`;
  document.body.append(d); d.showModal();
  return new Promise((ok) => {
    d.addEventListener('close', () => { ok(d.returnValue === '1'); setTimeout(() => d.remove(), 300); });
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) d.close(b.value); else if (e.target === d) d.close(''); });
  });
}
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
function swap(fn, dir = 'on') { // a short, soft move between pages
  if (!document.startViewTransition || calm() || document.hidden) return fn();
  document.documentElement.dataset.dir = dir;
  const v = document.startViewTransition(fn); v.finished.catch(() => {}); v.ready.catch(() => {});
}

/* ---------- 3D street map (loaded only when a screen needs it) ---------- */
async function makeMap(el, lat, lng, zoom, opts = {}) { // the city map comes from our own server, see city.js
  el.classList.add('loading');
  try {
    if (!$('#mapcss')) { const l = document.createElement('link'); l.id = 'mapcss'; l.rel = 'stylesheet'; l.href = '/vendor/maplibre-gl.css'; document.head.append(l); }
    const [ml, city] = await Promise.all([import('/vendor/maplibre-gl.mjs'), import('/shared/city.js'), document.fonts?.load('600 16px Anek', 'aअ')]);
    if (!el.isConnected) return null;
    const here = lat !== null && lat !== undefined && city.inCity(lat, lng), tilt = !opts.flat && !calm();
    const map = new ml.Map({ container: el, style: city.cityStyle(opts.sat), center: here ? [lng, lat] : city.CITY.center, zoom: here ? zoom : 13.4, pitch: tilt ? 45 : 0, maxPitch: 60, minZoom: 10.5, maxZoom: 19.5, maxBounds: city.CITY.bounds, dragRotate: tilt, attributionControl: { compact: true }, fadeDuration: 120, refreshExpiredTiles: false });
    if (opts.flat) map.touchZoomRotate.disableRotation();
    map.addControl(new ml.NavigationControl({ visualizePitch: tilt, showCompass: tilt }), opts.corner || 'top-right');
    map.ml = ml; map.inCity = city.inCity; map.city = city;
    map.on('style.load', () => { city.drawIcons(map).catch(() => {}); if (tilt) { map.setLayoutProperty('houses3d', 'visibility', 'visible'); } });
    city.hideNames(map); map.on('styleimagemissing', () => {});
    map.once('load', () => el.classList.remove('loading'));
    map.on('error', () => el.classList.remove('loading'));
    return map;
  } catch { el.classList.remove('loading'); el.classList.add('nomap'); el.textContent = 'The map could not open here. You can still use the buttons below.'; return null; }
}
function mapPin(map, lat, lng, name, cls = '') {
  const e = document.createElement('div'); e.className = 'pin ' + cls; e.innerHTML = icon(name);
  return new map.ml.Marker({ element: e, anchor: cls.includes('drop') ? 'bottom' : 'center' }).setLngLat([lng, lat]).addTo(map);
}
function glide(marker, lat, lng, ms = 1800) { // moves smoothly instead of jumping
  const a = marker.getLngLat(), t0 = performance.now(), turn = marker.turn = (marker.turn || 0) + 1; // a new move replaces the old one
  if (calm()) return marker.setLngLat([lng, lat]);
  const step = (t) => { if (marker.turn !== turn) return; const k = Math.min(1, (t - t0) / ms), e = ms > 2500 ? k : k * k * (3 - 2 * k); marker.setLngLat([a.lng + (lng - a.lng) * e, a.lat + (lat - a.lat) * e]); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
/* The rider on the map: a scooter seen from above that turns with the road, like in taxi apps. */
const SCOOTER = '<svg viewBox="0 0 64 96" aria-hidden="true"><ellipse cx="33" cy="52" rx="17" ry="38" fill="#10231a" opacity=".22"/><rect x="28" y="4" width="8" height="20" rx="4" fill="#23272b"/><path d="M14 25c6-4 30-4 36 0l-1 4H15z" fill="#3a4046"/><rect x="10" y="22" width="9" height="6" rx="3" fill="#15181b"/><rect x="45" y="22" width="9" height="6" rx="3" fill="#15181b"/><path d="M24 14h16l4 14v26H20V28z" fill="#e23744"/><path d="M27 16h10l2 7H25z" fill="#fff6d6"/><path d="M15 46c0-10 7-14 17-14s17 4 17 14l-3 12H18z" fill="#1c7a4a"/><path d="M17 44 13 30l5-2 6 12zM47 44l4-14-5-2-6 12z" fill="#1c7a4a"/><circle cx="16" cy="28" r="3.400" fill="#c98a5e"/><circle cx="48" cy="28" r="3.400" fill="#c98a5e"/><circle cx="32" cy="43" r="11" fill="#ffc21a"/><path d="M23 38a11 11 0 0 1 18 0l-3 3H26z" fill="#28323a"/><path d="M30.500 41h3v13h-3z" fill="#fff" opacity=".65"/><rect x="15" y="58" width="34" height="32" rx="5" fill="#0c5b34"/><rect x="18" y="61" width="28" height="26" rx="3" fill="#13804b"/><path d="M32 66c6 0 8 4 8 8s-3 8-8 8-8-4-8-8 2-8 8-8z" fill="#fff"/><path d="M32 69c3 0 5 2 5 5s-2 5-5 5-5-2-5-5 2-5 5-5z" fill="#e23744"/></svg>';
function riderPin(map, lat, lng) {
  const e = document.createElement('div'); e.className = 'scoot'; e.innerHTML = `<i></i>${SCOOTER}`; e.setAttribute('aria-label', 'Rider');
  const m = new map.ml.Marker({ element: e, anchor: 'center', rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([lng, lat]).addTo(map); m.face = 0; return m;
}
const heading = (a, b) => Math.atan2((b[0] - a[0]) * 105, (b[1] - a[1]) * 111) * 180 / Math.PI;
function drive(marker, pts, ms, each) { // rides along the points at one speed, turning into every bend
  const from = marker.getLngLat(), line = [[from.lng, from.lat], ...pts], gaps = line.slice(1).map((p, i) => kmBetween(line[i][1], line[i][0], p[1], p[0])), all = gaps.reduce((a, b) => a + b, 0), turn = marker.turn = (marker.turn || 0) + 1, t0 = performance.now(), end = line.at(-1); let drawn = 0;
  if (calm() || all < .001) { marker.setLngLat(end); each?.(end); return; }
  const go = (t) => { if (marker.turn !== turn) return; const k = Math.min(1, (t - t0) / ms); let left = all * k, i = 0; while (i < gaps.length - 1 && left > gaps[i]) left -= gaps[i++];
    const a = line[i], b = line[i + 1], f = gaps[i] ? Math.min(1, left / gaps[i]) : 1, at = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    if (gaps[i] > .002) { const d = ((heading(a, b) - marker.face + 540) % 360) - 180; marker.face += d * .14; marker.setRotation(marker.face); }
    marker.setLngLat(at); if (each && (t - drawn > 110 || k === 1)) { drawn = t; each(at); } if (k < 1) requestAnimationFrame(go); };
  requestAnimationFrame(go);
}
function roadLayer(map, id) { // the way to the door: a grey part already ridden and a blue part still to ride
  const empty = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } }, look = { 'line-cap': 'round', 'line-join': 'round' }, under = map.getLayer('gali') ? 'gali' : undefined;
  for (const k of ['past', 'way']) map.addSource(id + k, { type: 'geojson', data: empty });
  map.addLayer({ id: id + 'past', type: 'line', source: id + 'past', layout: look, paint: { 'line-color': '#9aa5b1', 'line-width': 6, 'line-opacity': .7 } }, under);
  map.addLayer({ id: id + 'way0', type: 'line', source: id + 'way', layout: look, paint: { 'line-color': '#123c8c', 'line-width': 10 } }, under); map.addLayer({ id: id + 'way', type: 'line', source: id + 'way', layout: look, paint: { 'line-color': '#2f7bff', 'line-width': 6.5 } }, under);
  return (way, past) => { for (const [k, c] of [['way', way], ['past', past]]) if (c) map.getSource(id + k)?.setData({ ...empty, geometry: { type: 'LineString', coordinates: c } }); };
}
function zone(map, lat, lng, km) { // the area the shop delivers to, with a soft edge
  const ring = Array.from({ length: 73 }, (_, i) => { const a = i * Math.PI / 36; return [lng + km * Math.cos(a) / (111.32 * Math.cos(lat * Math.PI / 180)), lat + km * Math.sin(a) / 110.57]; }), world = [[70, 10], [85, 10], [85, 30], [70, 30], [70, 10]];
  const add = () => { if (map.getSource('zone')) return;
    map.addSource('zone', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } } }); map.addSource('beyond', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [world, [...ring].reverse()] } } });
    map.addLayer({ id: 'beyond', type: 'fill', source: 'beyond', paint: { 'fill-color': '#24382e', 'fill-opacity': 0.16 } });
    map.addLayer({ id: 'zone0', type: 'line', source: 'zone', paint: { 'line-color': '#fff', 'line-width': 5, 'line-opacity': 0.8 } }); map.addLayer({ id: 'zone', type: 'line', source: 'zone', paint: { 'line-color': '#0b7f43', 'line-width': 2.5, 'line-dasharray': [3, 2] } }); };
  if (map.isStyleLoaded()) add(); else map.once('load', add);
}
const kmBetween = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
function live(url, fn) { // instant updates, with a slow check behind it in case the connection drops
  const es = window.EventSource ? new EventSource(url) : null;
  if (es) es.onmessage = fn;
  const t = setInterval(() => { if (!document.hidden) fn(); }, 30000), seen = () => { if (!document.hidden) fn(); };
  document.addEventListener('visibilitychange', seen);
  return () => { es?.close(); clearInterval(t); document.removeEventListener('visibilitychange', seen); };
}
const locate = () => new Promise((ok, no) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude, p.coords.accuracy || 0]), (e) => no(new Error(e.code === 1 ? 'Location is blocked. Allow it from the icon beside the web address, then try again.' : 'We could not find your location. Search your area or move the map instead.')), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
  : no(new Error('This device cannot share its location. Search your area instead.')));
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'new-version') toast('A new version is ready', ['Refresh', () => location.reload()], 'info'); else if (e.data?.open) location.hash = e.data.open.split('#')[1] || ''; });
}
const online = () => { const o = navigator.onLine; let e = $('#offline'); if (!o && !e) { e = document.createElement('div'); e.id = 'offline'; e.setAttribute('role', 'status'); e.innerHTML = icon('wifi-off') + '<span>No internet. Showing the last saved prices.</span>'; document.body.prepend(e); } else if (o) e?.remove(); };
addEventListener('online', online); addEventListener('offline', online); online();

/* ---------- alerts on this phone or computer, even when the app is closed ---------- */
const canAlert = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && isSecureContext;
const alertsOn = async () => canAlert && Notification.permission === 'granted' && !!(await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription());
async function alertsStart(url, extra = {}, quiet = false) { // quiet: refresh an old permission without asking
  if (!canAlert) throw new Error('This browser cannot show alerts here.');
  if (Notification.permission !== 'granted') { if (quiet) return false; const p = await Notification.requestPermission(); if (p !== 'granted') throw new Error('Alerts are blocked. Allow them from the icon beside the web address.'); }
  const { key } = await api('/api/push-key'), raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription(); if (quiet && !sub) return false;
  if (sub && String(new Uint8Array(sub.options.applicationServerKey || [])) !== String(raw)) { await sub.unsubscribe(); sub = null; }
  try { sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); } catch { throw new Error('Alerts could not be turned on. Check your internet and try again.'); }
  const j = sub.toJSON(); await api(url, { endpoint: j.endpoint, keys: j.keys, ...extra }); return true;
}
async function alertsStop(url) { const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (sub) { await api(url, { endpoint: sub.endpoint, stop: true }).catch(() => {}); } }
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : new Date(t).toDateString() === new Date().toDateString() ? clock(t) : `${day(t)}, ${clock(t)}`; };
const NOTE = { order: ['shopping-bag', 'go'], placed: ['receipt-text', 'go'], paid: ['credit-card', 'go'], packed: ['package', 'sky'], out: ['bike', 'violet'], near: ['map-pinned', 'haldi'], delivered: ['house', 'go'], cancelled: ['circle-x', 'red'], refund: ['undo-2', 'sky'], trouble: ['triangle-alert', 'red'], stock: ['box', 'haldi'], weekly: ['calendar-sync', 'go'], drop: ['trending-down', 'go'], gali: ['users-round', 'violet'] };
const noteRow = (n, seen) => { const [i, c] = NOTE[n.kind] || ['bell', 'go']; return `<button class="noterow ${n.id > seen ? 'fresh' : ''}" data-note="${n.id}" data-key="n${n.id}"><i class="ncoin ${c}">${icon(i)}</i><span class="grow"><b>${esc(n.title)}</b>${n.body ? `<br><span class="soft">${esc(n.body)}</span>` : ''}<br><span class="soft small">${ago(n.at)}</span></span></button>`; };
const noteList = (notes, seen) => { const today = new Date().toDateString(), a = notes.filter((n) => new Date(n.at).toDateString() === today), b = notes.filter((n) => !a.includes(n)); return [['Today', a], ['Earlier', b]].filter((x) => x[1].length).map(([t, l]) => `<section data-key="g${t}"><h3 class="ngroup">${t}</h3><div class="notes">${l.map((n) => noteRow(n, seen)).join('')}</div></section>`).join(''); };
