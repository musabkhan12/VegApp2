'use strict';
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (n) => '₹' + Number(n).toLocaleString('en-IN');
const pack = (size, unit) => unit === 'kg' && size < 1 ? `${Math.round(size * 1000)} g` : `${+(+size).toFixed(2)} ${unit}`;
const time12 = (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
function slotText(s) {
  const [d, r] = s.split(' '), [a, b] = r.split('-'), day = new Date(d + 'T00:00'), t = new Date(); t.setHours(0, 0, 0, 0);
  const n = Math.round((day - t) / 864e5);
  return `${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : day.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time12(a)} to ${time12(b)}`;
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
let toastTimer;
function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 3500);
}
async function busy(btn, fn) {
  if (btn.disabled) return;
  btn.disabled = true;
  try { await fn(); } catch (e) { toast(e.message); } finally { btn.disabled = false; }
}
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};
const thumb = (p) => p.img ? `<img src="/img/${esc(p.img)}" alt="" loading="lazy">` : `<span aria-hidden="true">${esc(p.emoji || p.name[0])}</span>`;
function makeMap(el, lat, lng, zoom) {
  const m = L.map(el).setView([lat, lng], zoom);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
  return m;
}
const dot = (cls, txt) => L.divIcon({ className: 'pin ' + cls, html: txt, iconSize: [36, 36], iconAnchor: [18, 18] });
const locate = () => new Promise((ok, no) => navigator.geolocation
  ? navigator.geolocation.getCurrentPosition((p) => ok([p.coords.latitude, p.coords.longitude]), () => no(new Error('Location is off. Move the map to your place instead.')), { enableHighAccuracy: true, timeout: 12000 })
  : no(new Error('This phone cannot share its location.')));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
