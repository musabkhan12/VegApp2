'use strict';
const app = $('#app'), dlg = $('#dlg');
let D, tab = 'orders', timer, newest = 0, audio;
const TABS = { orders: 'Orders', rates: "Today's rates", items: 'Items', riders: 'Riders', coupons: 'Coupons', report: 'Report', settings: 'Settings' };

function loginPage() {
  clearInterval(timer);
  app.innerHTML = `<main class="page"><h2>Shop admin</h2><form class="card stack"><label class="f">Password<input type="password" name="password" autocomplete="current-password" required autofocus></label><button class="btn">Log in</button></form></main>`;
  $('form').onsubmit = (e) => { e.preventDefault(); busy($('.btn'), async () => { await api('/api/admin/login', { password: e.target.password.value }); await start(); }); };
}
async function load() {
  try { D = await api('/api/admin/all'); } catch (e) { if (e.code === 401) loginPage(); throw e; }
}
function beep() {
  try { audio = audio || new AudioContext(); [0, 0.25, 0.5].forEach((t) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.15); }); } catch { /* sound is optional */ }
}
const topOrder = () => Math.max(0, ...D.orders.map((o) => o.id));
async function start() {
  await load(); newest = topOrder(); shell(); clearInterval(timer);
  timer = setInterval(async () => {
    try {
      await load();
      if (topOrder() > newest) { newest = topOrder(); beep(); toast('New order'); }
      if (tab === 'orders' && document.activeElement?.tagName !== 'SELECT') view(); // never redraw a form being filled in
    } catch { /* next round tries again */ }
  }, 12000);
}
function shell() {
  app.innerHTML = `<header class="board"><div class="wrap"><div class="top"><h1>${esc(D.settings.name)}</h1><button class="link" id="out">Log out</button></div>
    <nav class="tabs">${Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${v}</button>`).join('')}</nav></div></header><main class="wrap admin stack" id="view"></main>`;
  $('#out').onclick = async () => { await api('/api/admin/logout', {}).catch(() => {}); loginPage(); };
  view();
}
const view = () => ({ orders, rates, items, riders, coupons, report, settings })[tab]();
const save = async (url, body, msg) => { await api(url, body); await load(); toast(msg); };

/* ---------- orders ---------- */
function orders() {
  const s = D.summary, wa = (o, t) => `https://wa.me/91${o.phone}?text=${encodeURIComponent(t)}`;
  const msg = { placed: 'your order is received', packed: 'your order is packed', out: 'your order is on the way', delivered: 'your order is delivered. Thank you!', cancelled: 'your order is cancelled' };
  const rank = { placed: 0, packed: 1, out: 2, delivered: 3, cancelled: 4 }, list = [...D.orders].sort((a, b) => rank[a.status] - rank[b.status] || a.slot.localeCompare(b.slot) || a.id - b.id);
  $('#view').innerHTML = `
  ${D.settings.lat === null ? '<p class="note">Set your shop location in Settings. Until then, orders are accepted from any distance.</p>' : ''}
  <section class="card stats"><div class="big"><span class="soft small">Profit today (estimate)</span><b class="${s.profit < 0 ? 'red' : ''}">${s.profit < 0 ? '−' : ''}${rs(Math.abs(s.profit))}</b></div>
    ${[['Delivered', s.delivered], ['Sales', rs(s.sales)], ['Vegetable cost', rs(s.goods)], ['Waste', rs(s.waste)], ['Rider pay', rs(s.rider)], ['Payment fee', rs(s.fees)], ['Cash collected', rs(s.cash)]].map(([a, b]) => `<div><span class="soft small">${a}</span><b>${b}</b></div>`).join('')}</section>
  ${s.mandi.length ? `<section class="card"><h3>Needed for new orders</h3><p>${s.mandi.map((m) => `${esc(m.name)} <b>${esc(pack(m.need, m.unit))}</b>`).join(', ')}</p></section>` : ''}
  <div class="orders">${list.map((o) => `<article class="card stack"><div class="row between"><h3>Order ${o.id}</h3><span class="tag ${o.status}">${STATUS[o.status]}</span></div>
    <p><b>${esc(slotText(o.slot))}</b><br>${esc(o.name)}, <a href="tel:+91${o.phone}">${o.phone}</a><br>${esc(o.address)}</p>
    <ul class="plain">${o.items.map((i) => `<li><b>${i.qty} ×</b> ${esc(i.name)} ${esc(pack(i.size, i.unit))}</li>`).join('')}</ul>${o.note ? `<p class="note">${esc(o.note)}</p>` : ''}
    <div class="row between"><b>${rs(o.total)}${o.discount ? ` <span class="soft small">after ${rs(o.discount)} off, ${esc(o.coupon)}</span>` : ''}</b><span class="tag ${o.pay_status === 'refund_due' ? 'due' : ''}">${{ paid: 'Paid', refund_due: 'Refund due', refunded: 'Refunded' }[o.pay_status] || (o.status === 'cancelled' ? 'Not paid' : 'Take cash')}</span></div>
    <div class="row">${o.status === 'placed' ? `<button class="btn sm" data-set="packed" data-id="${o.id}">Mark packed</button>` : ''}
      ${o.status === 'packed' ? `<label class="f" style="flex:1"><select data-rider="${o.id}" aria-label="Rider"><option value="">Choose rider</option>${D.riders.filter((r) => r.active).map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label><button class="btn sm" data-set="out" data-id="${o.id}">Send</button>` : ''}
      ${o.pay_status === 'refund_due' ? `<button class="btn sm" data-refund="${o.id}">I have refunded this</button>` : ''}
      <a class="btn plain sm" target="_blank" rel="noopener" href="${esc(wa(o, `Hello ${o.name}, ${msg[o.status]}. Order ${o.id}, ${D.settings.name}`))}">WhatsApp</a>
      ${['placed', 'packed', 'out'].includes(o.status) ? `<button class="btn danger sm" data-set="cancelled" data-id="${o.id}">Cancel</button>` : ''}</div></article>`).join('')}</div>
  ${list.length ? '' : '<p class="empty">No orders yet today. New orders appear here with a sound.</p>'}`;
}

/* ---------- morning rates ---------- */
function rates() {
  $('#view').innerHTML = `<div><h2>Today's rates</h2><p class="soft">After the mandi, fill in what you paid, your selling price and how many packs you bought. All amounts are for one pack.</p></div>
  <form class="card stack"><div class="scroll"><table><thead><tr><th>Item</th><th>Pack</th><th>You paid ₹</th><th>Sell at ₹</th><th>In stock</th><th>Packs bought</th></tr></thead><tbody>
  ${D.products.filter((p) => p.active).map((p) => `<tr data-id="${p.id}"><td>${esc(p.name)}</td><td>${esc(pack(p.size, p.unit))}</td><td><input name="cost" type="number" min="0" required value="${p.cost}" aria-label="Paid for ${esc(p.name)}"></td><td><input name="price" type="number" min="1" required value="${p.price}" aria-label="Price of ${esc(p.name)}"></td><td>${p.stock}</td><td><input name="add" type="number" min="0" placeholder="0" aria-label="Packs of ${esc(p.name)} bought"></td></tr>`).join('')}
  </tbody></table></div><button class="btn">Save rates</button></form>
  <form class="card stack" id="waste"><h3>Something spoiled?</h3><div class="two"><label class="f">Item<select name="id">${D.products.filter((p) => p.stock).map((p) => `<option value="${p.id}">${esc(p.name)}, ${esc(pack(p.size, p.unit))}</option>`).join('')}</select></label><label class="f">Packs thrown away<input name="qty" type="number" min="1" required></label></div><button class="btn plain">Record waste</button></form>`;
  $('form').onsubmit = (e) => {
    e.preventDefault();
    const rows = [...document.querySelectorAll('tr[data-id]')].map((r) => ({ id: +r.dataset.id, cost: +$('[name=cost]', r).value, price: +$('[name=price]', r).value, add: +$('[name=add]', r).value || 0 }));
    const loss = rows.filter((r) => r.price < r.cost).length;
    if (loss && !confirm(`${loss} item(s) will sell below what you paid. Save anyway?`)) return;
    busy($('.btn', e.target), async () => { await save('/api/admin/rates', { rows }, 'Rates saved'); rates(); });
  };
  $('#waste').onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('.btn', f), async () => { await save('/api/admin/wastage', { id: +f.elements.id.value, qty: +f.qty.value }, 'Waste recorded'); rates(); }); };
}

/* ---------- items ---------- */
function items() {
  $('#view').innerHTML = `<div class="row between"><h2>Items</h2><button class="btn sm" data-item="0">Add item</button></div><div class="card scroll"><table><tbody>${D.products.map((p) => `<tr><td>${esc(p.name)} <span class="soft small">${esc(p.hindi)}</span></td><td>${esc(pack(p.size, p.unit))}</td><td>${rs(p.price)}</td><td>${p.active ? p.stock + ' packs' : '<span class="soft">Hidden</span>'}</td><td><button class="btn plain sm" data-item="${p.id}">Edit</button></td></tr>`).join('')}</tbody></table></div>`;
}
const shrink = async (file) => {
  const b = await createImageBitmap(file).catch(() => { throw new Error('This photo cannot be opened'); });
  const c = document.createElement('canvas'), s = Math.min(b.width, b.height); c.width = c.height = 480;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 480, 480); x.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, 480, 480);
  return c.toDataURL('image/jpeg', 0.8);
};
function itemForm(id) {
  const p = D.products.find((x) => x.id === id) || { name: '', hindi: '', category: 'Sabzi', emoji: '', size: 0.5, unit: 'kg', price: '', cost: '', stock: 0, active: 1 };
  dlg.innerHTML = `<form class="stack"><h2>${id ? 'Edit item' : 'Add item'}</h2><div class="two"><label class="f">Name<input name="name" required maxlength="60" value="${esc(p.name)}"></label><label class="f">Local name<input name="hindi" maxlength="60" value="${esc(p.hindi)}"></label>
    <label class="f">Category<input name="category" required maxlength="30" list="cats" value="${esc(p.category)}"></label><label class="f">Emoji<input name="emoji" maxlength="16" value="${esc(p.emoji)}"></label>
    <label class="f">Pack size<input name="size" type="number" step="any" min="0.01" required value="${p.size}"></label><label class="f">Unit<select name="unit">${[...new Set(['kg', 'piece', 'bunch', p.unit])].map((u) => `<option ${u === p.unit ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
    <label class="f">You paid ₹<input name="cost" type="number" min="0" required value="${p.cost}"></label><label class="f">Sell at ₹<input name="price" type="number" min="1" required value="${p.price}"></label><label class="f">Packs in stock<input name="stock" type="number" min="0" required value="${p.stock}"></label>
    <label class="f">Photo<input name="photo" type="file" accept="image/*"></label></div><datalist id="cats">${[...new Set(D.products.map((x) => x.category))].map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
    <label class="row"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Show in shop</label><p class="soft small">For half a kilo, write 0.5 and choose kg.</p>
    <div class="row"><button class="btn">Save</button><button type="button" class="btn plain" data-close>Close</button></div></form>`;
  dlg.showModal();
  $('form', dlg).onsubmit = (e) => {
    e.preventDefault(); const f = e.target.elements;
    busy($('.btn', dlg), async () => {
      const photo = f.photo.files[0] ? await shrink(f.photo.files[0]) : null;
      await save('/api/admin/products' + (id ? '/' + id : ''), { name: f.name.value, hindi: f.hindi.value, category: f.category.value, emoji: f.emoji.value, size: +f.size.value, unit: f.unit.value, cost: +f.cost.value, price: +f.price.value, stock: +f.stock.value, active: f.active.checked, photo }, 'Item saved');
      dlg.close(); items();
    });
  };
}

/* ---------- riders ---------- */
function riders() {
  $('#view').innerHTML = `<div class="row between"><h2>Riders</h2><button class="btn sm" data-person="0">Add rider</button></div><p class="soft">Riders open <b>${esc(location.origin)}/rider</b> and log in with their mobile number and PIN.</p>
  <div class="card scroll"><table><tbody>${D.riders.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.phone}</td><td>${r.active ? 'Working' : '<span class="soft">Stopped</span>'}</td><td><button class="btn plain sm" data-person="${r.id}">Edit</button></td></tr>`).join('') || '<tr><td>No riders yet. Add yourself first if you deliver on your own.</td></tr>'}</tbody></table></div>`;
}
function riderForm(id) {
  const r = D.riders.find((x) => x.id === id) || { name: '', phone: '', active: 1 };
  dlg.innerHTML = `<form class="stack"><h2>${id ? 'Edit rider' : 'Add rider'}</h2><label class="f">Name<input name="name" required value="${esc(r.name)}"></label><label class="f">Mobile number<input name="phone" type="tel" required value="${esc(r.phone)}"></label>
    <label class="f">${id ? 'New 6 digit PIN (leave empty to keep)' : '6 digit PIN'}<input name="pin" inputmode="numeric" pattern="\\d{6}" autocomplete="off" ${id ? '' : 'required'}></label><label class="row"><input type="checkbox" name="active" ${r.active ? 'checked' : ''}> Working with us</label>
    <div class="row"><button class="btn">Save</button><button type="button" class="btn plain" data-close>Close</button></div></form>`;
  dlg.showModal();
  $('form', dlg).onsubmit = (e) => { e.preventDefault(); const f = e.target.elements; busy($('.btn', dlg), async () => { await save('/api/admin/riders' + (id ? '/' + id : ''), { name: f.name.value, phone: f.phone.value, pin: f.pin.value, active: f.active.checked }, 'Rider saved'); dlg.close(); riders(); }); };
}

/* ---------- coupons and report ---------- */
function coupons() {
  $('#view').innerHTML = `<h2>Coupons</h2><form class="card stack"><div class="two"><label class="f">Code<input name="code" required minlength="3" maxlength="20" placeholder="PEHLA50"></label><label class="f">Type<select name="kind"><option value="flat">₹ off</option><option value="pct">% off</option></select></label>
    <label class="f">Discount<input name="value" type="number" min="1" required></label><label class="f">Largest discount ₹ (for % off)<input name="maxOff" type="number" min="0" value="50" required></label><label class="f">Minimum order ₹<input name="minOrder" type="number" min="0" value="199" required></label></div>
    <label class="row"><input type="checkbox" name="once" checked> One use per mobile number</label><button class="btn">Save coupon</button></form>
  <div class="card scroll"><table><tbody>${D.coupons.map((c) => `<tr><td><b>${esc(c.code)}</b></td><td>${c.kind === 'pct' ? `${c.value}% off, up to ${rs(c.max_off)}` : rs(c.value) + ' off'}</td><td>Above ${rs(c.min_order)}</td><td><button class="btn plain sm" data-coupon="${esc(c.code)}">${c.active ? 'Stop' : 'Start again'}</button></td></tr>`).join('') || '<tr><td>No coupons yet.</td></tr>'}</tbody></table></div>`;
  $('form').onsubmit = (e) => { e.preventDefault(); const f = e.target.elements; busy($('.btn', e.target), async () => { await save('/api/admin/coupons', { code: f.code.value, kind: f.kind.value, value: +f.value.value, maxOff: +f.maxOff.value, minOrder: +f.minOrder.value, once: f.once.checked, active: true }, 'Coupon saved'); coupons(); }); };
}
async function report() {
  $('#view').innerHTML = '<p class="empty">Loading…</p>';
  let r; try { r = await api('/api/admin/report'); } catch (e) { return toast(e.message); }
  if (tab !== 'report') return;
  const head = ['Day', 'Orders', 'Sales', 'Vegetable cost', 'Waste', 'Rider pay', 'Payment fee', 'Profit'], cells = (d) => [d.day, d.orders, d.sales, d.goods, d.waste, d.rider, d.fees, d.profit], total = r.days.reduce((a, d) => a + d.profit, 0);
  $('#view').innerHTML = `<h2>Last 30 days</h2><section class="card stats"><div class="big"><span class="soft small">Profit (estimate)</span><b class="${total < 0 ? 'red' : ''}">${total < 0 ? '−' : ''}${rs(Math.abs(total))}</b></div><div><span class="soft small">Customers so far</span><b>${r.customers}</b></div><div><span class="soft small">Ordered again</span><b>${r.repeat}</b></div></section>
  <section class="card stack"><div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${r.days.map((d) => `<tr>${cells(d).map((c, i) => `<td>${i > 1 ? rs(c) : c}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="8">Delivered orders will show here.</td></tr>'}</tbody></table></div><p class="soft small">Rent, your own salary and marketing are not included.</p><div class="row"><button class="btn plain sm" id="csv">Download for Excel</button><a class="btn plain sm" href="/api/admin/backup" download>Download full backup</a></div></section>
  ${r.top.length ? `<section class="card"><h3>Best earning items</h3><table><thead><tr><th>Item</th><th>Sales</th><th>Margin</th></tr></thead><tbody>${r.top.map((t) => `<tr><td>${esc(t.name)}</td><td>${rs(t.sales)}</td><td>${rs(t.margin)}</td></tr>`).join('')}</tbody></table></section>` : ''}
  ${r.reviews.length ? `<section class="card"><h3>Ratings</h3><ul class="plain">${r.reviews.map((v) => `<li><b>${v.stars} of 5</b> ${esc(v.name)}, order ${v.id}${v.review ? `: ${esc(v.review)}` : ''}</li>`).join('')}</ul></section>` : ''}`;
  $('#csv').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[head, ...r.days.map(cells)].map((x) => x.join(',')).join('\n')], { type: 'text/csv' })); a.download = 'sales-report.csv'; a.click(); URL.revokeObjectURL(a.href); };
}

/* ---------- settings ---------- */
function settings() {
  const s = D.settings, n = (k, l, step = 1) => `<label class="f">${l}<input name="${k}" type="number" min="0" step="${step}" required value="${s[k]}"></label>`;
  $('#view').innerHTML = `<form class="stack"><h2>Settings</h2><section class="card stack"><label class="row"><input type="checkbox" name="open" ${s.open ? 'checked' : ''}> <b>Shop is open for orders</b></label>
    <div class="two"><label class="f">Shop name<input name="name" required maxlength="40" value="${esc(s.name)}"></label><label class="f">Shop WhatsApp number<input name="phone" type="tel" value="${esc(s.phone)}"></label>
    ${n('minOrder', 'Minimum order ₹')}${n('fee', 'Delivery fee ₹')}${n('freeAbove', 'Free delivery above ₹')}${n('radiusKm', 'Deliver up to (km)', 'any')}${n('leadMinutes', 'Stop orders before slot (minutes)')}${n('riderPay', 'Rider pay per delivery ₹')}${n('payFeePct', 'Online payment fee %', 'any')}</div>
    <label class="f">Delivery times (24 hour clock, comma between)<input name="slots" required value="${esc(s.slots)}"></label></section>
    <section class="card stack"><div class="row between"><h3>Move the map to your shop</h3><button type="button" class="btn plain sm" id="gps">Use my location</button></div><div class="mapbox"><div class="map"></div><div class="cross" aria-hidden="true">📍</div></div><p class="soft small" id="locnote">${s.lat === null ? 'Location not set yet.' : 'Location is set.'}</p></section>
    <p class="soft">Online payment is ${D.online ? 'on' : 'off. Add your Razorpay keys on the server to turn it on'}.</p><button class="btn">Save settings</button></form>`;
  let set = s.lat !== null;
  const m = makeMap($('.map'), s.lat ?? 22.5, s.lng ?? 79, set ? 16 : 4);
  const moved = () => { set = m.getZoom() >= 13; $('#locnote').textContent = set ? 'This place will be saved as your shop.' : 'Zoom in closer to your shop.'; };
  m.on('dragend zoomend', moved);
  $('#gps').onclick = (e) => busy(e.target, async () => { m.setView(await locate(), 17); moved(); });
  $('form').onsubmit = (e) => {
    e.preventDefault(); const f = e.target.elements, c = m.getCenter(), v = { open: f.open.checked, name: f.name.value, phone: f.phone.value, slots: f.slots.value, lat: set ? c.lat : null, lng: set ? c.lng : null };
    for (const k of ['minOrder', 'fee', 'freeAbove', 'radiusKm', 'leadMinutes', 'riderPay', 'payFeePct']) v[k] = +f[k].value;
    busy($('form > .btn'), async () => { await save('/api/admin/settings', v, 'Settings saved'); shell(); });
  };
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.coupon) { const c = D.coupons.find((x) => x.code === d.coupon); busy(b, async () => { await save('/api/admin/coupons', { code: c.code, kind: c.kind, value: c.value, maxOff: c.max_off, minOrder: c.min_order, once: !!c.once, active: !c.active }, 'Coupon updated'); coupons(); }); }
  else if (d.tab) { tab = d.tab; shell(); }
  else if (d.item) itemForm(+d.item); else if (d.person) riderForm(+d.person); else if ('close' in d) dlg.close();
  else if (d.refund) { if (confirm('Only press OK after you have sent the refund from your Razorpay dashboard.')) busy(b, async () => { await save('/api/admin/orders/' + d.refund, { refunded: true }, 'Marked as refunded'); orders(); }); }
  else if (d.set) {
    const body = { status: d.set };
    if (d.set === 'out') { body.riderId = +$(`[data-rider="${d.id}"]`).value; if (!body.riderId) return toast(D.riders.some((r) => r.active) ? 'Choose a rider' : 'Add a rider first'); }
    if (d.set === 'cancelled' && !confirm('Cancel this order? Its vegetables go back into stock.')) return;
    busy(b, async () => { await save('/api/admin/orders/' + d.id, body, 'Order updated'); orders(); });
  }
});
start().catch((e) => { if (e.code !== 401) app.innerHTML = `<p class="empty">${esc(e.message)}</p>`; });
