'use strict';
const app = $('#app');
let coupon = null, shop, cat = 'All', term = '', cart = store.get('cart', {}), timer, reqId = null;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

const lines = () => shop.products.filter((p) => cart[p.id]).map((p) => ({ p, qty: cart[p.id] }));
function bill() {
  const sub = lines().reduce((a, l) => a + l.qty * l.p.price, 0), fee = sub >= shop.freeAbove ? 0 : shop.fee, off = coupon ? coupon.off : 0;
  return { sub, fee, off, total: sub + fee - off, count: lines().reduce((a, l) => a + l.qty, 0) };
}
function clean() { // never keep more in the basket than the shop has
  for (const id in cart) { const p = shop.products.find((x) => x.id === +id); cart[id] = Math.min(cart[id], p ? p.stock : 0); if (!cart[id]) delete cart[id]; }
  store.set('cart', cart);
}
function change(id, d) {
  const p = shop.products.find((x) => x.id === id), n = (cart[id] || 0) + d;
  if (n > p.stock) return toast(`Only ${p.stock} available`);
  if (n > 0) cart[id] = n; else delete cart[id];
  reqId = null; coupon = null; store.set('cart', cart);
}
const stepper = (p) => cart[p.id]
  ? `<div class="qty"><button data-d="-1" data-id="${p.id}" aria-label="Remove one ${esc(p.name)}">−</button><span>${cart[p.id]}</span><button data-d="1" data-id="${p.id}" aria-label="Add one ${esc(p.name)}">+</button></div>`
  : `<button class="add" data-d="1" data-id="${p.id}" aria-label="Add ${esc(p.name)}">Add</button>`;

/* ---------- home ---------- */
function home() {
  const cats = ['All', ...new Set(shop.products.map((p) => p.category))], mine = store.get('orders', []);
  app.innerHTML = `
  <header class="board"><div class="wrap">
    <div class="top"><h1>${esc(shop.name)}</h1>${mine.length ? '<button class="link" data-go="#orders">My orders</button>' : ''}</div>
    <p class="sub">Aaj ka bhaav, ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}. Free delivery above ${rs(shop.freeAbove)}.</p>
    <input class="search" type="search" placeholder="Search tomato, aloo, palak" aria-label="Search vegetables" value="${esc(term)}">
  </div></header>
  <main class="wrap">
    ${shop.open ? '' : '<p class="note" style="margin-top:12px">The shop is closed right now. You can still see today\'s prices.</p>'}
    <nav class="cats" aria-label="Categories">${cats.map((c) => `<button data-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c)}</button>`).join('')}</nav>
    <div class="grid"></div>
    <p class="soft small" style="padding-bottom:110px"><a href="/policy.html">Delivery, refund and privacy policy</a></p>
  </main><div class="bar" hidden></div>`;
  $('.search').oninput = (e) => { term = e.target.value; list(); };
  list();
}
function list() {
  const t = term.trim().toLowerCase();
  const ps = shop.products.filter((p) => (cat === 'All' || p.category === cat) && (!t || (p.name + ' ' + p.hindi).toLowerCase().includes(t)));
  $('.grid').innerHTML = ps.map((p) => `<article class="item ${p.stock ? '' : 'out'}"><div class="pic">${thumb(p)}</div>
    <h3>${esc(p.hindi || p.name)}</h3><p class="soft small">${p.hindi && p.hindi !== p.name ? esc(p.name) + ', ' : ''}${esc(pack(p.size, p.unit))}</p>
    <div class="foot"><span class="price">${rs(p.price)}</span>${p.stock ? stepper(p) : '<span class="soft small">Sold out</span>'}</div></article>`).join('')
    || '<p class="empty">Nothing found. Try another name.</p>';
  const b = bill();
  $('.bar').hidden = !b.count;
  $('.bar').innerHTML = `<button data-go="#cart"><span>${b.count} item${b.count > 1 ? 's' : ''}, ${rs(b.sub)}</span><span>View basket</span></button>`;
}

/* ---------- basket ---------- */
const billHtml = (b) => `<div class="sum"><span>Vegetables</span><b>${rs(b.sub)}</b></div><div class="sum"><span>Delivery</span><b>${b.fee ? rs(b.fee) : 'Free'}</b></div>${b.off ? `<div class="sum"><span>Discount</span><b>−${rs(b.off)}</b></div>` : ''}<div class="sum total"><span>Total</span><b>${rs(b.total)}</b></div>`;
function cartPage() {
  const b = bill(), short = shop.minOrder - b.sub;
  app.innerHTML = `<main class="page"><button class="back" data-go="#">← Back to shop</button><h2>Your basket</h2>${b.count ? `
    <section class="card">${lines().map(({ p, qty }) => `<div class="line"><span>${esc(p.hindi || p.name)}<br><span class="soft small">${esc(pack(p.size, p.unit))}</span></span>${stepper(p)}<b>${rs(qty * p.price)}</b></div>`).join('')}</section>
    <section class="card">${billHtml(b)}</section>
    ${short > 0 ? `<p class="note">Add ${rs(short)} more. The minimum order is ${rs(shop.minOrder)}.</p>` : b.fee ? `<p class="soft">Add ${rs(shop.freeAbove - b.sub)} more for free delivery.</p>` : ''}
    <button class="btn wide" data-go="#checkout" ${short > 0 || !shop.open ? 'disabled' : ''}>${shop.open ? 'Choose address and time' : 'Shop is closed'}</button>` : '<p class="empty">Your basket is empty.</p>'}</main>`;
}

/* ---------- checkout ---------- */
function checkout() {
  const b = bill();
  if (!b.count || b.sub < shop.minOrder) { location.hash = '#cart'; return; }
  const me = store.get('me', {});
  app.innerHTML = `<main class="page"><button class="back" data-go="#cart">← Back to basket</button><h2>Delivery details</h2>
  <form class="stack">
    <section class="card stack">
      <label class="f">Your name<input name="name" autocomplete="name" required minlength="2" maxlength="60" value="${esc(me.name)}"></label>
      <label class="f">Mobile number<input name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" required value="${esc(me.phone)}"></label>
      <label class="f">House number, building, street<textarea name="address" rows="2" required minlength="8" maxlength="300">${esc(me.address)}</textarea></label>
    </section>
    <section class="card stack"><div class="row between"><h3>Move the map to your gate</h3><button type="button" class="btn plain sm" id="gps">Use my location</button></div>
      <div class="mapbox"><div class="map"></div><div class="cross" aria-hidden="true">📍</div></div><p id="far" class="small soft"></p></section>
    <section class="card stack"><h3>When should we come?</h3><div class="pick">${shop.slots.map((s, i) => `<label><input type="radio" name="slot" value="${esc(s)}" ${i ? '' : 'checked'}>${esc(slotText(s))}</label>`).join('') || '<p>No delivery times are open.</p>'}</div>
      <label class="f">Note for us (optional)<input name="note" maxlength="200" value=""></label></section>
    <section class="card stack"><h3>How will you pay?</h3><div class="pick">
      ${shop.online ? '<label><input type="radio" name="method" value="online" checked>Pay now by UPI, card or netbanking</label>' : ''}
      <label><input type="radio" name="method" value="cod" ${shop.online ? '' : 'checked'}>Pay on delivery</label></div></section>
    <section class="card stack"><div class="row" style="align-items:end"><label class="f" style="flex:1">Coupon code (optional)<input id="code" maxlength="20" autocapitalize="characters" autocomplete="off" value="${esc(coupon?.code)}"></label><button type="button" class="btn plain" id="apply">Apply</button></div><div id="bill">${billHtml(b)}</div></section>
    <button class="btn wide" id="place">Place order, ${rs(b.total)}</button>
  </form></main>`;
  let moved = !!me.lat;
  const m = makeMap($('.map'), me.lat ?? shop.lat ?? 22.5, me.lng ?? shop.lng ?? 79, me.lat || shop.lat ? 16 : 4);
  const far = () => {
    if (shop.lat === null) return;
    const d = m.distance(m.getCenter(), [shop.lat, shop.lng]) / 1000, bad = d > shop.radiusKm;
    $('#far').textContent = bad ? `This place is ${d.toFixed(1)} km away. We deliver up to ${shop.radiusKm} km.` : `${d.toFixed(1)} km from the shop. We deliver here.`;
    $('#far').className = 'small ' + (bad ? 'red' : 'soft');
  };
  m.on('dragstart zoomstart', () => { moved = true; }); m.on('moveend', far); far();
  $('#gps').onclick = (e) => busy(e.target, async () => { m.setView(await locate(), 18); moved = true; });
  const redraw = () => { const n = bill(); $('#bill').innerHTML = billHtml(n); $('#place').textContent = `Place order, ${rs(n.total)}`; };
  $('#code').oninput = () => { if (coupon) { coupon = null; reqId = null; redraw(); } };
  $('#apply').onclick = (e) => busy(e.target, async () => {
    const code = $('#code').value.trim(); if (!code) return;
    coupon = await api('/api/coupon', { code, subtotal: b.sub }); reqId = null; redraw(); toast(`You save ${rs(coupon.off)}`);
  });
  $('form').onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target)), c = m.getCenter();
    if (!moved || m.getZoom() < 14) { $('.mapbox').scrollIntoView({ block: 'center' }); return toast('Move the map to your gate first'); }
    busy($('#place'), async () => {
      const who = { name: f.name, phone: f.phone, address: f.address, lat: c.lat, lng: c.lng };
      store.set('me', who);
      reqId = reqId || newId();
      try {
        const r = await api('/api/orders', { ...who, slot: f.slot, note: f.note, method: f.method, total: bill().total, coupon: coupon?.code, reqId, items: lines().map((l) => ({ id: l.p.id, qty: l.qty })) });
        store.set('orders', [r.token, ...store.get('orders', []).filter((t) => t !== r.token)].slice(0, 20));
        cart = {}; coupon = null; store.set('cart', cart); reqId = null;
        location.hash = '#o/' + r.token;
        if (r.pay) pay(r.token, r.pay, who).catch((x) => toast(x.message));
      } catch (x) {
        if (x.code) reqId = null; // the server answered, so a new try is a new order
        if (x.code === 409) { shop = await api('/api/shop'); clean(); location.hash = '#cart'; }
        throw x;
      }
    });
  };
}
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('Payment page did not open. Try again.')); document.head.append(s); });
}
async function pay(token, p, who = store.get('me', {})) {
  await loadRazorpay();
  new Razorpay({
    key: p.key, order_id: p.order, amount: p.amount, currency: 'INR', name: shop.name, prefill: { name: who.name, contact: '+91' + String(who.phone || '').replace(/\D/g, '').slice(-10) }, theme: { color: '#17703a' },
    handler: async (r) => { try { await api(`/api/orders/${token}/pay`, r); toast('Payment received'); } catch (e) { toast(e.message); } route(); },
  }).open();
}

/* ---------- my orders and tracking ---------- */
async function ordersPage() {
  app.innerHTML = '<main class="page"><button class="back" data-go="#">← Back to shop</button><h2>My orders</h2><div class="stack" id="list"><p class="soft">Loading…</p></div></main>';
  const rows = (await Promise.all(store.get('orders', []).map((t) => api('/api/orders/' + t).then((o) => ({ ...o, t })).catch(() => null)))).filter(Boolean);
  if (!$('#list')) return;
  $('#list').innerHTML = rows.map((o) => `<button class="card row between" style="border:0;text-align:left" data-go="#o/${o.t}"><span><b>Order ${o.id}</b><br><span class="soft small">${esc(slotText(o.slot))}</span></span><span style="text-align:right"><b>${rs(o.total)}</b><br><span class="tag ${o.status}">${STATUS[o.status]}</span></span></button>`).join('') || '<p class="empty">No orders on this phone yet.</p>';
}
async function track(token) {
  let map, marker, last = '';
  app.innerHTML = '<main class="page"><p class="empty">Loading your order…</p></main>';
  const here = location.hash;
  const draw = async () => {
    const o = await api('/api/orders/' + token);
    if (location.hash !== here) return;
    const key = o.status + o.payStatus + !!o.rider?.lat + o.stars;
    if (key !== last) {
      last = key; map = null;
      const at = ['placed', 'packed', 'out', 'delivered'].indexOf(o.status);
      app.innerHTML = `<main class="page"><button class="back" data-go="#">← Back to shop</button>
        <div><h2>${STATUS[o.status]}</h2><p class="soft">Order ${o.id}. ${o.status === 'cancelled' ? '' : esc(slotText(o.slot))}</p></div>
        ${at >= 0 ? `<ol class="steps">${['Received', 'Packed', 'On the way', 'Delivered'].map((s, i) => `<li class="${i <= at ? 'on' : ''}">${s}</li>`).join('')}</ol>` : ''}
        ${o.pay ? '<p class="note">Payment is not complete. We hold your vegetables for 20 minutes.</p><button class="btn wide" id="pay">Pay now</button>' : ''}
        ${o.payStatus === 'refund_due' ? `<p class="note">Your refund of ${rs(o.total)} is being processed by the shop.</p>` : ''}${o.payStatus === 'refunded' ? `<p class="note">${rs(o.total)} was refunded.</p>` : ''}
        ${o.code && at >= 0 ? `<div class="code"><span>Give this code to the rider only after you get your bag</span><b>${o.code}</b></div>` : ''}
        ${o.rider ? `<section class="card stack"><div class="row between"><span><b>${esc(o.rider.name)}</b><br><span class="soft small">is bringing your order</span></span><a class="btn plain sm" href="tel:+91${esc(o.rider.phone)}">Call</a></div>${o.rider.lat ? '<div class="map"></div>' : ''}</section>` : ''}
        <section class="card">${o.items.map((i) => `<div class="line"><span>${esc(i.name)}<br><span class="soft small">${esc(pack(i.size, i.unit))}</span></span><span>× ${i.qty}</span><b>${rs(i.qty * i.price)}</b></div>`).join('')}</section>
        <section class="card">${billHtml({ sub: o.subtotal, fee: o.delivery, off: o.discount, total: o.total })}<p class="soft small">${o.payStatus === 'paid' ? 'Paid' : o.method === 'cod' ? 'Pay on delivery' : ''}</p></section>
        ${o.status === 'delivered' && !o.stars ? `<form class="card stack" id="rate"><h3>How were the vegetables?</h3><label class="f">Rating<select name="stars"><option value="5">5 stars, very fresh</option><option value="4">4 stars, good</option><option value="3">3 stars, okay</option><option value="2">2 stars, not good</option><option value="1">1 star, bad</option></select></label><label class="f">Tell us more (optional)<input name="review" maxlength="300"></label><button class="btn plain">Send rating</button></form>` : ''}
        ${o.stars ? `<p class="soft">You gave ${o.stars} out of 5. Thank you!</p>` : ''}
        ${['delivered', 'cancelled'].includes(o.status) ? '<button class="btn wide" id="again">Order these again</button>' : ''}
        <div class="row">${shop.phone ? `<a class="btn plain" href="https://wa.me/91${esc(shop.phone)}?text=${encodeURIComponent('Hello, about order ' + o.id)}" target="_blank" rel="noopener">WhatsApp the shop</a>` : ''}
        ${['unpaid', 'placed'].includes(o.status) ? '<button class="btn danger" id="cancel">Cancel order</button>' : ''}</div></main>`;
      if ($('#rate')) $('#rate').onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('.btn', f), async () => { await api(`/api/orders/${token}/rate`, { stars: +f.stars.value, review: f.review.value }); await draw(); }); };
      if ($('#again')) $('#again').onclick = () => { for (const i of o.items) cart[i.product_id] = i.qty; coupon = null; reqId = null; clean(); location.hash = '#cart'; };
      if ($('#pay')) $('#pay').onclick = (e) => busy(e.target, () => pay(token, o.pay));
      if ($('#cancel')) $('#cancel').onclick = (e) => { if (confirm('Cancel this order?')) busy(e.target, async () => { await api(`/api/orders/${token}/cancel`, {}); await draw(); }); };
      if (o.rider?.lat) {
        map = makeMap($('.map'), o.rider.lat, o.rider.lng, 15);
        L.marker([o.lat, o.lng], { icon: dot('', '🏠') }).addTo(map);
        marker = L.marker([o.rider.lat, o.rider.lng], { icon: dot('', '🛵') }).addTo(map);
        map.fitBounds([[o.lat, o.lng], [o.rider.lat, o.rider.lng]], { padding: [40, 40], maxZoom: 16 });
      }
    } else if (map && o.rider?.lat) marker.setLatLng([o.rider.lat, o.rider.lng]);
    if (['delivered', 'cancelled'].includes(o.status)) clearInterval(timer);
  };
  try { await draw(); } catch (e) { app.innerHTML = `<main class="page"><button class="back" data-go="#">← Back to shop</button><p class="empty">${esc(e.message)}</p></main>`; return; }
  if (location.hash === here) timer = setInterval(() => { if (!document.hidden) draw().catch(() => {}); }, 10000);
}

/* ---------- start ---------- */
function route() {
  clearInterval(timer);
  const h = location.hash;
  if (h === '#cart') cartPage(); else if (h === '#checkout') checkout(); else if (h === '#orders') ordersPage();
  else if (h.startsWith('#o/')) track(h.slice(3)); else home();
  scrollTo(0, 0);
}
app.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go !== undefined) location.hash = b.dataset.go;
  else if (b.dataset.cat) { cat = b.dataset.cat; document.querySelectorAll('.cats button').forEach((x) => x.setAttribute('aria-pressed', x === b)); list(); }
  else if (b.dataset.d) { change(+b.dataset.id, +b.dataset.d); location.hash === '#cart' ? cartPage() : list(); }
});
addEventListener('hashchange', async () => {
  if (!location.hash || location.hash === '#') { try { shop = await api('/api/shop'); clean(); } catch { /* keep the last prices */ } }
  route();
});
(async () => {
  try { shop = await api('/api/shop'); document.title = shop.name; clean(); route(); }
  catch (e) { app.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }
})();
