'use strict';
const app = $('#app'), nav = $('#nav'), topbar = $('#top');
const fixShop = (s) => ({ together: {}, coupons: [], full: [], banners: [], notice: '', times: [], sat: false, gullakPct: 0, freshHours: 0, galiMin: 0, stampEvery: 0, stampGift: 0, story: '', ratesAt: 0, stories: [], facts: {}, ...s, products: s.products.map((p) => ({ mrp: 0, about: '', tip: '', sold: 0, rating: null, ratings: 0, ...p })) });
let shop = null, coupon = store.get('coupon', null), cart = store.get('cart', {}), favs = store.get('favs', []), stop = () => {}, redraw = () => {}, reqId = null, term = '', current = null, draft = {}, installer = null;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const P = (id) => shop.products.find((p) => p.id === +id);
// The big name follows the language: Tomato, टमाटर or टोमॅटो. The small one under it helps people who know the other name.
const title = (p) => LANG === 'en' ? p.name : T(p.name) !== p.name ? T(p.name) : p.hindi || p.name, also = (p) => LANG !== 'en' ? KEEP + p.name : p.hindi && p.hindi !== p.name ? p.hindi : '', second = (p) => also(p) ? also(p) + ', ' : '';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* Other names people type in search */
const ALSO = { tomato: 'टमाटर tamater tamaatar', onion: 'प्याज प्याज़ कांदा pyaz piaz kanda dungri', potato: 'आलू alu batata aaloo', brinjal: 'बैंगन eggplant aubergine vangi ringan baigan', okra: 'भिंडी bhendi bhindi ladyfinger lady finger', coriander: 'धनिया dhania cilantro kothmir kothimbir', spinach: 'paalak पालक', 'green chilli': 'मिर्च mirchi chili chilly', 'green peas': 'mutter vatana', garlic: 'लहसुन lasun lahsun', ginger: 'अदरक aadu adrakh', lemon: 'नींबू nimboo limbu neembu', cucumber: 'kakdi khira', cabbage: 'kobi bandh gobhi', capsicum: 'bell pepper', 'sweet corn': 'bhutta maka', banana: 'kele', papaya: 'papaiya', guava: 'jamphal peru', mango: 'keri', pomegranate: 'dadam', beetroot: 'beet', watermelon: 'tarbuj' };

/* ---------- saved addresses (kept on this phone only) ---------- */
let places = store.get('places', null);
if (!places) { const old = store.get('me', null); places = old?.address ? [{ id: newId(), label: 'Home', ...old }] : []; store.set('places', places); }
let user = store.get('user', null);
const savePlaces = () => { store.set('places', places); if (user) api('/api/me/places', { places }).catch(() => {}); };
function takeAccount(r) { // what the server keeps for this customer wins; this phone adds what is new
  if (!r.user) { if (user) { user = null; store.set('user', null); setPot(); setStamps(0); } return; }
  user = r.user; store.set('user', user); setPot(r.gullak); setStamps(r.stamps);
  const same = (a, b) => a.id === b.id || a.address.trim().toLowerCase() === b.address.trim().toLowerCase(), extra = places.filter((a) => a.lat && !r.places.some((b) => same(a, b)));
  places = [...r.places, ...extra].slice(0, 20); store.set('places', places); if (extra.length) savePlaces();
  plans = [...new Set([...(r.weekly || []), ...plans])].slice(0, 5); store.set('weekly', plans); getPlans();
  store.set('orders', [...new Set([...r.orders, ...store.get('orders', [])])].slice(0, 50));
}
const place = () => places.find((a) => a.id === store.get('here', '')) || places[0] || null;
const LABELS = { Home: 'house', Work: 'briefcase', Other: 'map-pin' };
const farAway = (a) => a && shop.lat !== null && a.lat != null && kmBetween(a.lat, a.lng, shop.lat, shop.lng) > shop.radiusKm;

/* ---------- basket ---------- */
const lines = () => shop.products.filter((p) => cart[p.id]).map((p) => ({ p, qty: cart[p.id] }));
function bill() {
  const l = lines(), sub = l.reduce((a, x) => a + x.qty * x.p.price, 0), fee = sub >= shop.freeAbove || galiFree() ? 0 : shop.fee, r = coupon?.rule;
  const less = r && sub >= r.min ? Math.max(0, Math.min(r.kind === 'pct' ? Math.min(Math.floor(sub * r.value / 100), r.max) : r.value, sub - 1)) : 0;
  const pot = potUse(sub + (galiOn() ? 0 : fee) - less);
  return { sub, fee, off: less, pot, total: sub + fee - less - pot, count: l.reduce((a, x) => a + x.qty, 0), saved: l.reduce((a, x) => a + x.qty * Math.max(0, x.p.mrp - x.p.price), 0) };
}
function clean() {
  for (const id in cart) { const p = P(id); cart[id] = Math.min(cart[id], p ? p.stock : 0); if (!cart[id]) delete cart[id]; }
  store.set('cart', cart);
}
function setCoupon(c) { coupon = c; reqId = null; store.set('coupon', c); }
function change(id, d, from) {
  const p = P(id), n = (cart[id] || 0) + d;
  if (n > p.stock) return toast(`Only ${p.stock} packs of ${title(p)} left today`, null, 'info');
  if (n <= 0 && location.hash === '#cart') { const was = cart[id]; toast(`${title(p)} removed`, ['Undo', () => { cart[id] = was; store.set('cart', cart); redraw(); drawNav(); }], 'info'); }
  if (n > 0) cart[id] = n; else delete cart[id];
  reqId = null; store.set('cart', cart); navigator.vibrate?.(8);
  document.querySelectorAll(`[data-step="${id}"]`).forEach((e) => { paint(e, stepper(p)); const s = $('.qty span', e); if (s) { s.className = ''; void s.offsetWidth; s.className = d > 0 ? 'up' : 'dn'; } });
  if (location.hash === '#cart') redraw(); else if ($('#mini')) paint($('#mini'), mini());
  drawNav(); if (d > 0 && from) fly(from);
}
function fly(from) { // the vegetable jumps into the basket
  const img = from.closest('.item,.hit,li,.sheet')?.querySelector('img'), to = [...document.querySelectorAll('.faces,.basket')].find((e) => e.offsetWidth);
  if (!img || !to || calm() || !img.animate) return;
  const a = img.getBoundingClientRect(), b = to.getBoundingClientRect(), c = img.cloneNode(); c.className = 'fly'; c.removeAttribute('style');
  Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' }); (sheet.open ? sheet : document.body).append(c);
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2, s = 34 / a.width;
  c.animate([{ transform: 'none' }, { transform: `translate(${x * 0.4}px,${y * 0.3 - 60}px) scale(${(1 + s) / 2})`, offset: 0.45 }, { transform: `translate(${x}px,${y}px) scale(${s})`, opacity: 0.5 }], { duration: 480, easing: 'cubic-bezier(.4,0,.5,1)' }).onfinish = () => { c.remove(); nav.classList.remove('bump'); void nav.offsetWidth; nav.classList.add('bump'); };
}
const stepper = (p) => !p.stock ? '<span class="sold">Sold out</span>' : cart[p.id]
  ? `<div class="qty"><button data-d="-1" data-id="${p.id}" aria-label="Remove one ${esc(p.name)}">${icon('minus')}</button><span>${cart[p.id]}</span><button data-d="1" data-id="${p.id}" aria-label="Add one ${esc(p.name)}">${icon('plus')}</button></div>`
  : `<button class="add" data-d="1" data-id="${p.id}" aria-label="Add ${esc(p.name)}">Add</button>`;
const step = (p) => `<div class="step" data-step="${p.id}">${stepper(p)}</div>`;

/* ---------- pieces ---------- */
const stars = (p) => p.ratings ? `<span class="stars">${icon('star')}${p.rating} <span class="soft">(${p.ratings})</span></span>` : '';
const off = (p) => p.mrp > p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0;
const price = (p) => `<span class="price">${rs(p.price)}${p.mrp > p.price ? `<s>${rs(p.mrp)}</s>` : ''}</span>`;
const scene = (p) => p.img?.startsWith('p/') ? `<img class="thali" src="/photos/t/${esc(p.img.slice(2))}" alt="" width="440" height="440" loading="lazy" decoding="async">` : thumb(p); // our own photos all come in the same thali on a leaf
const pic = (p) => `pic${p.img && !p.img.startsWith('p/') ? ' full' : ''}`;
const heart = (p) => `<button class="icon fav" data-fav="${p.id}" aria-pressed="${favs.includes(p.id)}" aria-label="Save ${esc(p.name)}">${icon('heart')}</button>`;
const card = (p) => `<article class="item ${p.stock ? '' : 'gone'}" data-key="i${p.id}" style="--t:${tint(p)}"><div class="shotbox"><button class="pic ${p.img ? 'full' : ''}" data-open="${p.id}" aria-label="See ${esc(p.name)}">${scene(p)}</button>${off(p) ? `<span class="off">${off(p)}% off</span>` : ''}${heart(p)}<div class="under"><span class="weight">${esc(pack(p.size, p.unit))}</span>${step(p)}</div></div>
  ${price(p)}<h3><button data-open="${p.id}">${esc(title(p))}</button></h3>${also(p) ? `<p class="soft small cut">${esc(also(p))}</p>` : ''}${stars(p)}${p.stock && p.stock < 6 ? `<span class="few">Only ${p.stock} left</span>` : ''}${vsLine(p)}</article>`;
const more = (go) => go ? `<button data-go="${esc(go)}">See all ${icon('chevron-right')}</button>` : '';
const rail = (name, ps, go, side = '') => ps.length ? `<section class="sec ${side && ps.length < 6 ? 'hasside' : ''}" data-key="s-${esc(name)}"><div class="head"><h2>${esc(name)}</h2>${more(go)}</div><div class="rail">${ps.map(card).join('')}${side && ps.length < 6 ? side : ''}</div></section>` : '';
/* every kind of item gets its own market stall: a striped awning, a painted name board and a wooden counter */
const STALL = { Sabzi: ['ताज़ी सब्ज़ी', 'green', 'c-haul'], Patta: ['हरे पत्ते', 'leaf', 'c-bag'], Masala: ['तड़का मसाला', 'chilli', 'c-daily'], Fruits: ['मीठे फल', 'mango', 'c-fruit'] }, TONES = ['green', 'chilli', 'mango', 'leaf'];
const stall = (c, i) => { const ps = c.ps.filter((p) => p.stock).slice(0, 14), [hi, tone, art] = STALL[c.t] || ['', TONES[i % 4], 'c-haul']; return ps.length ? `<section class="stall s-${tone}" data-key="st-${esc(c.t)}"><div class="awning" aria-hidden="true"></div><img class="sart" src="/art/${art}.webp" alt="" loading="lazy"><div class="wrap"><div class="head"><div class="sign">${hi && LANG === 'en' ? `<span lang="hi">${hi}</span>` : ''}<h2>${esc(c.t)}</h2></div>${more(c.k)}</div><div class="rail">${ps.map(card).join('')}</div></div><div class="counter" aria-hidden="true"></div></section>` : ''; };
const bar = (name, extra = '') => `<div class="bartop"><button class="icon" data-back aria-label="Go back">${icon('chevron-left')}</button><h2>${esc(name)}</h2>${extra}</div>`;
const off2 = (c) => c.kind === 'pct' ? `${c.value}% off` : `${rs(c.value)} off`;
const bones = (n, h) => `<div class="bones" style="--h:${h}px">${'<i></i>'.repeat(n)}</div>`;
const empty = (img, head, text, go, btn) => `<div class="empty">${SCENES[img] ? `<sabzi-art name="${img}"></sabzi-art>` : `<img src="/art/${img}.webp" alt="">`}<h2>${esc(head)}</h2><p>${esc(text)}</p>${go ? `<button class="btn" data-go="${go}">${esc(btn)}</button>` : ''}</div>`;
const nextSlot = () => shop.open && shop.slots[0] ? slotText(shop.slots[0]) : '';
function drawNav() {
  if (!shop) return;
  const h = location.hash, b = bill(), inFlow = /^#(cart|checkout|address|search|me|news|map|gullak|parchi|budget|gali|kyun|hisaab|o\/)/.test(h), left = shop.freeAbove - b.sub, me = place();
  const tab = (go, ic, t) => `<button data-go="${go}" ${(h || '#') === go || (go === '#all' && /^#(cat|col)\//.test(h)) ? 'aria-current="page"' : ''}>${ic ? icon(ic) : ''}${t}</button>`;
  paint(topbar, `<div class="deskbar"><div class="wrap"><button class="logo" data-go="#">${esc(shop.name)}</button><nav aria-label="Main">${tab('#all', '', 'Shop')}${tab('#rasoi', '', 'Rasoi')}${tab('#weekly', '', 'Weekly')}${tab('#bhaav', '', 'Bhaav check')}${tab('#orders', '', 'Orders')}</nav>
    <label class="search">${icon('search')}<input type="search" id="dq" placeholder="Search sabzi" aria-label="Search" autocomplete="off"></label><button class="where" data-places style="max-width:210px">${icon('map-pin')}<span><b>${me ? esc(me.label || 'Home') : 'Set address'}</b><small>${esc(me?.address || nextSlot() || 'Where should we deliver?')}</small></span></button><button class="icon round" data-langs aria-label="Language">${icon('languages')}</button>${bell()}
    <button class="icon round" data-go="#me" aria-label="My account">${user ? `<b>${esc(user.name[0].toUpperCase())}</b>` : icon('user')}</button><button class="basket" data-go="#cart">${icon('shopping-basket')}${b.count ? `<span class="num">${plural(b.count, 'item')}, ${rs(b.sub)}</span>` : 'Basket'}</button></div></div>`);
  if (h === '#checkout') return; // checkout draws its own bar
  if (h === '#cart') { const s = shop.minOrder - b.sub; paint(nav, b.count ? `<div class="paybar" data-key="pay"><div><span class="soft small">To pay</span><br><span class="price">${rs(b.total)}</span></div><button class="btn" data-go="#checkout" ${s > 0 || !shop.open ? 'disabled' : ''}>${!shop.open ? 'The shop is closed' : s > 0 ? `Add ${rs(s)} more to order` : 'Choose time and pay'}</button></div>` : ''); return; }
  const kinds = h === '#weekly' && wk?.open ? Object.keys(wk.items).length : 0;
  paint(nav, inFlow && h !== '#search' ? '' : `${kinds ? `<div class="bar wbar" data-key="wbar"><button data-tosum>${icon('calendar-sync')}<span class="num">${plural(kinds, 'kind')}, about ${rs(cost(wk.items))}<br><small>Your weekly basket</small></span><span class="end">See it ${icon('chevron-right')}</span></button></div>` : b.count && h !== '#weekly' ? `<div class="bar" data-key="bar"><button data-go="#cart"><span class="faces">${lines().slice(-3).map((l) => `<span data-key="f${l.p.id}">${thumb(l.p)}</span>`).join('')}</span><span class="num">${plural(b.count, 'item')}, ${rs(b.sub)}<br><small>${left > 0 && b.fee ? `${rs(left)} more for free delivery` : 'Free delivery unlocked'}</small></span><span class="end">Basket ${icon('chevron-right')}</span></button></div>` : ''}
    ${h === '#search' ? '' : `<nav class="tabbar" data-key="tabs" aria-label="Main">${tab('#', 'house', 'Home')}${tab('#all', 'layout-grid', 'Shop')}${tab('#rasoi', 'refrigerator', 'Rasoi')}${tab('#weekly', 'calendar-sync', 'Weekly')}${tab('#orders', 'receipt-text', 'Orders')}</nav>`}`);
}
/* good suggestions: what others bought together, then the same dishes, then the same kind */
function goesWith(ids, n = 8) {
  const score = {}, add = (id, s) => { if (!ids.includes(id)) score[id] = (score[id] || 0) + s; };
  for (const id of ids) {
    (shop.together[id] || []).forEach((x, i) => add(x, 10 - i));
    const p = P(id); if (!p) continue;
    for (const d of dishes()) if (d.have.includes(p)) d.have.forEach((x) => add(x.id, 2));
    shop.products.filter((x) => x.category === p.category).forEach((x) => add(x.id, 0.5));
  }
  return Object.entries(score).sort((a, b) => b[1] - a[1]).map(([id]) => P(id)).filter((p) => p?.stock).slice(0, n);
}

/* ---------- home ---------- */
/* Collections: small shelves made from what is in stock. */
const names = (...n) => (p) => n.includes(p.name);
const COLS = [
  ['daily', 'Daily needs', names('Tomato', 'Onion', 'Potato', 'Green Chilli', 'Coriander', 'Ginger', 'Garlic', 'Lemon')], ['offers', 'Offers', (p) => p.mrp > p.price], ['under30', 'Under ₹30', (p) => p.price < 30],
  ['salad', 'Salad', names('Cucumber', 'Tomato', 'Onion', 'Carrot', 'Beetroot', 'Lemon')], ['tadka', 'Tadka', names('Garlic', 'Ginger', 'Green Chilli', 'Coriander', 'Onion', 'Tomato')], ['juice', 'Juice', names('Pomegranate', 'Apple', 'Beetroot', 'Carrot', 'Watermelon', 'Mango', 'Lemon', 'Guava')],
];
const cols = () => COLS.map(([k, t, f]) => ({ k, t, ps: shop.products.filter(f) })).filter((c) => c.ps.filter((p) => p.stock).length >= (c.k === 'offers' ? 1 : 3));
const catList = () => [...new Set(shop.products.map((p) => p.category))].map((c) => ({ k: '#cat/' + encodeURIComponent(c), t: c, ps: shop.products.filter((p) => p.category === c) }));
const shelves = () => { // each shelf gets a photo no other shelf is using
  const used = new Set();
  return [...catList(), ...cols().map((c) => ({ ...c, k: '#col/' + c.k }))].map((c) => {
    const l = c.ps.filter((p) => p.img && p.stock), face = l.find((p) => !used.has(p.id)) || l[0] || c.ps[0]; used.add(face.id);
    return { ...c, face };
  });
};
function banners() { // your own from Admin come first, then ones made from real shop facts
  const slot = nextSlot(), best = Math.max(0, ...shop.products.filter((p) => p.stock).map(off)), l = shop.banners.map((b) => ({ ...b, imgs: b.img ? [b.img] : [], btn: 'See now' }));
  l.push({ id: 'w', title: 'Hafte ki tokri', text: 'Your sabzi for the week, on the day you choose', color: 'peach', link: '#weekly', art: 'door', btn: 'Make my basket' });
  l.splice(-1, 0, { id: 'a', title: 'Taazi sabzi, seedha ghar tak', text: !shop.open ? 'We are closed right now' : slot ? `Next delivery: ${slot}` : 'New delivery times open soon', color: 'mint', link: '#all', art: 'ride', btn: 'Start shopping' });
  const e = nextDays(calDays(), today0(), 5).find((x) => x.do.some((i) => dishes().some((d) => d.id === i))) , ed = e && dishes().find((d) => d.id === e.do.find((i) => dishes().some((q) => q.id === i)));
  if (ed) l.splice(shop.banners.length + 1, 0, { id: 'e', title: e.n, text: `${whenText(e.d, today0()).replace(/^./, (c) => c.toUpperCase())}. ${ed.name} for the day?`, color: 'photo', link: '#dish/' + ed.id, wide: ed.r.pic, btn: 'See the recipe' });
  if (best) l.push({ id: 'b', title: `Up to ${best}% off today`, text: 'Below market price, while stock lasts', color: 'tomato', link: '#col/offers', imgs: [], coins: shop.products.filter((p) => off(p) && p.stock && p.img).sort((a, b) => off(b) - off(a)).slice(0, 3), btn: 'See offers' });
  if (dishes().length) l.push({ id: 'c', title: 'Aaj kya banega?', text: 'Pick a dish, get everything it needs', color: 'sun', link: '#dishes', art: 'cook', btn: 'Pick a dish' });
  const fruit = shop.products.filter((p) => p.category === 'Fruits' && p.stock && p.img); if (fruit.length > 2) l.push({ id: 'd', title: 'Fruits for the week', text: `${fruit.length} kinds from ${rs(Math.min(...fruit.map((p) => p.price)))}`, color: 'fruit', link: '#cat/Fruits', cut: 'c-fruit', btn: 'See fruits' });
  return l;
}
const bell = () => { const n = unread(); return `<button class="icon round bellb" data-go="#news" aria-label="Updates${n ? `, ${n} new` : ''}">${icon('bell')}${n ? `<em>${n > 9 ? '9+' : n}</em>` : ''}</button>`; };
const dealCard = (l) => l.length ? `<button class="sidepic" data-go="#col/offers"><img src="/photos/b-market.webp" alt="" loading="lazy"><span class="wtext"><span class="big">Below market price</span><span class="bsub">Up to ${off(l[0])}% off, while stock lasts</span></span></button>` : '';
const catGrid = () => `<section class="sec cgrid" data-key="cg"><div class="head"><h2>Shop by category</h2></div><div>${shelves().slice(0, 8).map((c) => `<button data-go="${esc(c.k)}"><span>${thumb(c.face)}</span><b>${esc(c.t)}</b></button>`).join('')}</div></section>`;
const mapCard = () => `<button class="sidepic town2" data-go="#map"><img src="/art/nanded.svg" alt="" loading="lazy"><span class="wtext"><span class="big">Is your gali on our map?</span><span class="bsub">See if we deliver there</span></span></button>`;
/* the haul: cut-out photos on a painted board, with today's real prices on cardboard tags */
const bannerHtml = (b, i, n) => `<button class="banner c-${esc(b.color)} ${b.wide ? 'wide' : ''}" data-key="b${esc(b.id)}" data-go="${esc(b.link || '#all')}" aria-label="${esc(b.title)}, ${i + 1} of ${n}"><span class="btxt"><span class="big">${esc(b.title)}</span><span class="bsub">${esc(b.text)}</span><span class="bbtn">${esc(b.btn)}</span></span>${b.wide ? `<img class="bwide" src="/photos/${b.wide}.webp" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>` : b.art ? `<sabzi-art name="${b.art}"></sabzi-art>` : b.cut ? `<img class="bcut" src="/art/${b.cut}.webp" alt="" loading="lazy">` : b.coins ? `<span class="coins" aria-hidden="true">${b.coins.map((p) => `<span>${scene(p)}<em>${off(p)}%</em></span>`).join('')}</span>` : `<span class="duoimg n${b.imgs.length}" aria-hidden="true">${b.imgs.map((m) => `<img src="${esc(cutout(m))}" alt="" class="${m.startsWith('p/') ? '' : 'own'}">`).join('')}</span>`}</button>`;
const notices = () => [shop.notice, !shop.open && 'The shop is closed right now. You can still see the prices.', ...calNotice(), `Free delivery above ${rs(shop.freeAbove)}`, ...shop.coupons.slice(0, 2).map((c) => `Use ${c.code} for ${off2(c)} above ${rs(c.min_order)}`)].filter(Boolean);
const catTabs = (on) => `<div class="cattabs" role="navigation" aria-label="Categories"><div class="wrap"><button data-go="#" ${on ? '' : 'aria-current="page"'}><span class="ci">${icon('shopping-basket')}</span>All</button>${shelves().map((c) => `<button data-go="${esc(c.k)}" ${on === c.k ? 'aria-current="page"' : ''}><span class="ci">${thumb(c.face)}</span>${esc(c.t)}</button>`).join('')}</div></div>`;
function home() {
  const slot = () => nextSlot(); let i = 0, ni = 0, held = 0;
  const words = shop.products.filter((p) => p.stock).slice(0, 12).map((p) => title(p).toLowerCase());
  redraw = () => {
    const o = current, me = place(), bs = banners(), ds = dishes(), again = store.get('bought', []).map(P).filter((p) => p?.stock), best = shop.products.filter((p) => p.sold && p.stock).sort((a, b) => b.sold - a.sold).slice(0, 12), deals = shop.products.filter((p) => off(p) && p.stock).sort((a, b) => off(b) - off(a)), cats = catList();
    const daily = ['Tomato', 'Onion', 'Potato', 'Green Chilli', 'Coriander', 'Ginger'].map((n) => shop.products.find((p) => p.name === n)).filter(Boolean), rates = daily.length > 2 ? daily : shop.products.slice(0, 6), s = slot(), c0 = shop.coupons[0];
    paint(app, `<div class="notice" role="status"><span data-keep id="note">${esc(notices()[0])}</span></div>
    <div class="top phone"><div class="wrap line1"><button class="where" data-places><span><small>${s ? 'Next delivery' : esc(shop.name)}</small><b class="bigslot">${esc(s || (shop.open ? 'Opening soon' : 'Closed now'))}</b><small class="addr">${me ? `<b>${esc(me.label || 'Home')}</b> ${esc(me.address)}` : 'Set your delivery address'} ${icon('chevron-down')}</small></span></button>
      <span class="row flat tight"><button class="icon round" data-langs aria-label="Language">${icon('languages')}</button>${bell()}<button class="icon round" data-go="#me" aria-label="My account">${user ? `<b>${esc(user.name[0].toUpperCase())}</b>` : icon('user')}</button></span></div></div>
    <div class="find"><div class="wrap phone"><button class="search" data-go="#search">${icon('search')}<span data-keep id="hint">Search "${esc(words[0] || 'tamatar')}"</span></button></div>${catTabs()}</div>
    <main class="homepage"><section class="stage"><div class="wrap stagegrid"><div class="slides"><div class="track" id="track">${bs.map((b, k) => bannerHtml(b, k, bs.length)).join('')}</div><div class="dots" id="dots" data-keep>${bs.map((_, k) => `<button data-slide="${k}" aria-label="Banner ${k + 1}" class="${k ? '' : 'on'}"></button>`).join('')}</div></div>
      <div class="sidecards">${c0 ? `<button class="sidecard c-white" data-code="${esc(c0.code)}"><span><span class="big">${off2(c0)}</span><span class="bsub">above ${rs(c0.min_order)}${c0.once ? ', once per customer' : ''}</span><code>${esc(c0.code)}</code></span><img src="/art/c-daily.webp" alt=""></button>` : `<button class="sidecard c-white" data-go="#col/daily"><span><span class="big">Daily needs</span><span class="bsub">Aloo, pyaaz, tamatar and more</span></span><img src="/art/c-daily.webp" alt=""></button>`}<button class="sidecard c-sky" data-go="#all"><span><span class="big">Free delivery</span><span class="bsub">above ${rs(shop.freeAbove)}</span></span><img src="/art/c-bag.webp" alt=""></button></div></div></section>
      <div class="wrap">${o ? `<button class="nowcard" data-go="#o/${esc(o.t)}"><span class="dot">${icon(o.status === 'out' ? 'bike' : 'package')}</span><span class="grow"><b>${esc({ unpaid: 'Finish your payment', placed: 'We got your order', packed: 'Your order is packed', out: 'Your order is on the way' }[o.status])}</b><br><span class="small">Order ${o.id}, ${esc(slotText(o.slot))}</span></span>${icon('chevron-right')}</button>` : ''}
      ${catGrid()}
      ${again.length ? rail('Buy again', again.slice(0, 12), '', weekCard()) : ''}
      ${rail('Best price today', deals.slice(0, 12), '#col/offers', dealCard(deals))}
      ${kitchenCard()}${guessCard()}<section class="sec" data-key="ways"><div class="head"><h2>Easy ways to order</h2></div>${ways()}</section></div>
      ${cats[0] ? stall(cats[0], 0) : ''}
      <div class="wrap">${calHome()}${storyRow()}</div>
      ${cats.slice(1, 2).map((c, k) => stall(c, k + 1)).join('')}
      <div class="wrap">${again.length && again.length < 6 ? '' : `<section class="sec" data-key="wk">${weekCard()}</section>`}${vsHome()}
      ${again.length ? '' : rail('Most ordered', best, '', best.length < 6 ? mapCard() : '')}</div>
      ${ds.length ? `<section class="band" data-key="dishes"><div class="wrap"><div class="head"><div><h2>Poori recipe, poori sabzi</h2><p>Pick a dish. Get its sabzi, then cook it with us step by step.</p></div><button data-go="#dishes">All dishes ${icon('chevron-right')}</button></div><div class="rail">${ranked(today0()).slice(3, 13).map((d) => dishCard(d, d.why)).join('')}</div></div></section>` : ''}
      ${cats.slice(2).map((c, k) => stall(c, k + 2)).join('')}
      <section class="rates"><div class="wrap"><h2>Aaj ka bhaav</h2><p>${new Date().toLocaleDateString(LOCALE(), { weekday: 'long', day: 'numeric', month: 'long' })}</p><ul>${rates.map((p) => `<li>${p.img ? thumb(p) : '<span></span>'}<button class="nm" data-open="${p.id}"><b>${esc(title(p))}</b><br><span class="small">${esc(pack(p.size, p.unit))}</span></button><span class="price">${rs(p.price)}</span>${step(p)}</li>`).join('')}</ul></div></section>
      ${whyBand()}
      <div class="wrap trust">${stampCard()}${gullakCard()}${promise()}</div>
      <section class="town"><div class="wrap"><h2>Nanded ki har gali tak</h2><p>${shop.lat === null ? 'Find your gali, colony and landmarks on our own map of Nanded.' : `We deliver up to ${shop.radiusKm} km from the shop. Find your gali on our own map of Nanded.`}</p><button class="btn" data-go="#map">${icon('map')}Open the Nanded map</button></div><img src="/art/nanded.svg" alt="Nanded by the Godavari: the fort, a temple, the gurudwara, the clock tower and a masjid" loading="lazy"></section>
      <footer class="footer"><div class="wrap"><div><span class="logo">${esc(shop.name)}</span><p>Fresh sabzi, ordered in a minute.</p>${shop.phone ? `<p><a href="https://wa.me/91${esc(shop.phone)}" target="_blank" rel="noopener">${icon('message-circle')}WhatsApp the shop</a></p>` : ''}${installer ? `<button class="btn haldi" data-install>${icon('smartphone')}Install the app</button>` : ''}</div>
        <div><b>Categories</b>${cats.map((c) => `<button data-go="${esc(c.k)}">${esc(c.t)}</button>`).join('')}</div><div><b>Help</b><button data-go="#me">My account</button><button data-go="#orders">Track my order</button><button data-places>My addresses</button><button data-go="#weekly">Weekly basket</button><button data-go="#saved">Saved items</button><button data-go="#kyun">Why order here</button><button data-go="#hisaab">Mera hisaab</button><button data-go="#bhaav">Bhaav check</button><button data-go="#rasoi">Meri Rasoi</button><button data-go="#calendar">Sabzi calendar</button><button data-go="#dishes">Dishes and recipes</button><button data-go="#menu">Menu for the week</button><button data-go="#gyan">Sabzi gyan</button><button data-go="#map">Nanded map</button><a href="/policy.html">Delivery and refunds</a></div>
        <p class="fact">${icon('shield-check')}<span>Give the rider your 4 digit code only after you have checked your bag.${shop.lat === null ? '' : ` We deliver up to ${shop.radiusKm} km from the shop.`}</span></p></div></footer>
    </main>`);
  };
  redraw();
  const track = $('#track'), show = (k) => track.scrollTo({ left: track.children[k].offsetLeft - track.offsetLeft - (track.clientWidth - track.children[k].clientWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  const at = () => { const m = track.scrollLeft + track.clientWidth / 2; let b = 0, d = 1e9; [...track.children].forEach((c, k) => { const x = Math.abs(c.offsetLeft - track.offsetLeft + c.clientWidth / 2 - m); if (x < d) { d = x; b = k; } }); return b; };
  let tick = 0; track.addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; const k = at(); [...$('#dots').children].forEach((x, j) => x.classList.toggle('on', j === k)); }); }, { passive: true });
  const hold = () => { held = Date.now(); }; ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'focusin'].forEach((e) => $('.slides').addEventListener(e, hold, { passive: true }));
  $('#dots').onclick = (e) => { const k = e.target.dataset.slide; if (k) { hold(); show(+k); } };
  const roll = (el, text) => { el.textContent = text; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); };
  const t = setInterval(() => { const h = $('#hint'); if (document.hidden) return; if (h?.offsetWidth && words.length) roll(h, `Search "${words[++i % words.length]}"`); const n = notices(), e = $('#note'); if (e && n.length > 1 && i % 2 === 0) roll(e, n[++ni % n.length]); }, 2600);
  const t2 = setInterval(() => { if (document.hidden || calm() || Date.now() - held < 6000 || scrollY > 400 || track.children.length < 2) return; show((at() + 1) % track.children.length); }, 6500);
  stop = () => { clearInterval(t); clearInterval(t2); };
}
async function findCurrent() { // an order that is still on its way shows on the home page
  for (const t of store.get('orders', []).slice(0, 3)) {
    const o = await api('/api/orders/' + t).catch(() => null);
    if (o && ['unpaid', 'placed', 'packed', 'out'].includes(o.status)) { current = { ...o, t }; followOrder(); if (atHome()) redraw(); return; }
  }
  if (current) { current = null; followOrder(); if (atHome()) redraw(); }
}
const atHome = () => !location.hash || location.hash === '#';

/* ---------- item lists ---------- */
let sort = 'top';
function mini() { // the live basket beside the items on a computer
  const b = bill(), left = shop.freeAbove - b.sub;
  return `<h3>Your basket</h3>${b.count ? `<div class="free ${left > 0 ? '' : 'full'}"><b class="small">${left > 0 ? `${rs(left)} more for free delivery` : 'You get free delivery'}</b><div class="meter"><i style="width:${Math.min(100, b.sub / Math.max(1, shop.freeAbove) * 100)}%"></i></div></div><div class="minilist">${lines().map(({ p, qty }) => `<div data-key="m${p.id}" style="--t:${tint(p)}"><span class="${pic(p)}">${thumb(p)}</span><span class="cut"><b>${esc(title(p))}</b><br><span class="soft small">${rs(qty * p.price)}</span></span>${stepper(p)}</div>`).join('')}</div><button class="btn wide" data-go="#cart">${plural(b.count, 'item')}, ${rs(b.sub)} ${icon('arrow-right')}</button>` : '<div class="empty" style="padding:20px 0"><img src="/art/c-bag.webp" alt="" style="width:120px"><p>Items you add show here.</p></div>'}`;
}
function listPage(key = '#all') {
  const by = { top: (a, b) => b.sold - a.sold, low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, rated: (a, b) => (b.rating || 0) - (a.rating || 0) };
  redraw = () => {
    const all = shelves(), here = all.find((c) => c.k === key) || { t: 'Everything', ps: shop.products }, ps = [...here.ps].sort((a, b) => !!b.stock - !!a.stock || by[sort](a, b));
    paint(app, `<main class="browse" data-key="list"><div class="wrap phone">${bar(here.t, `<button class="icon" data-go="#search" aria-label="Search">${icon('search')}</button>`)}</div><div class="wrap bgrid">
      <nav class="catrail" aria-label="Categories"><button data-go="#all" ${key === '#all' ? 'aria-current="page"' : ''}><span class="ci">${icon('layout-grid')}</span>All</button>${all.map((c) => `<button data-go="${esc(c.k)}" ${c.k === key ? 'aria-current="page"' : ''}><span class="ci" style="--t:${tint(c.face)}">${thumb(c.face)}</span>${esc(c.t)}</button>`).join('')}</nav>
      <section class="blist"><div class="row between flat"><div><h1 class="desk">${esc(here.t)}</h1><span class="soft">${plural(ps.length, 'item')}</span></div><select id="sort" class="field" aria-label="Sort by">${[['top', 'Most ordered'], ['low', 'Lowest price'], ['high', 'Highest price'], ['rated', 'Best rated']].map(([v, t]) => `<option value="${v}" ${v === sort ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div class="grid">${ps.map(card).join('')}</div></section>
      <aside class="minicart" id="mini">${mini()}</aside></div></main>`);
    $('#sort').onchange = (e) => { sort = e.target.value; redraw(); };
  };
  redraw(); $('.catrail [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
function savedPage() {
  redraw = () => { const ps = favs.map(P).filter(Boolean); paint(app, `<main class="wrap stack">${bar('Saved')}${ps.length ? `<div class="grid">${ps.map(card).join('')}</div>` : empty('c-tomato', 'Nothing saved yet', 'Tap the heart on any item and it waits for you here.', '#all', 'See everything')}</main>`); };
  redraw();
}

/* ---------- search ---------- */
function near(a, b) { // allows one or two typing mistakes
  if (Math.abs(a.length - b.length) > 2) return 9;
  let r = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, r[j] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n; }
  return r[b.length];
}
function find(t) { // every word counts, so "aloo pyaaz" brings both
  const parts = t.trim().toLowerCase().split(/[\s,]+/).filter(Boolean); if (!parts.length) return [];
  const score = (p, w0) => {
    const words = `${p.hindi} ${p.name} ${ALSO[p.name.toLowerCase()] || ''}`.toLowerCase(), list = words.split(' ').filter(Boolean);
    return list.some((w) => w.startsWith(w0)) ? 3 : words.includes(w0) ? 2 : p.category.toLowerCase().startsWith(w0) ? 1.5 : w0.length > 3 && list.some((w) => Math.min(near(w0, w), near(w0, w.slice(0, w0.length))) <= (w0.length > 5 ? 2 : 1)) ? 1 : 0;
  };
  const rows = shop.products.map((p) => { const s = parts.map((w) => score(p, w)); return { p, n: s.filter(Boolean).length, s: s.reduce((a, b) => a + b, 0) + (p.stock ? 0.4 : 0) + Math.min(0.3, p.sold / 100) }; }).filter((x) => x.n);
  const sure = rows.filter((x) => x.s >= 2); // spelling guesses show only when nothing matches properly
  return (sure.length ? sure : rows).sort((a, b) => b.n - a.n || b.s - a.s).map((x) => x.p);
}
const lit = (s, t) => { const i = s.toLowerCase().indexOf(t.trim().toLowerCase()); return i < 0 || !t.trim() ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + t.trim().length)) + '</mark>' + esc(s.slice(i + t.trim().length)); };
function searchPage() {
  app.innerHTML = `<main class="wrap searchpage"><div class="bartop phone"><button class="icon" data-back aria-label="Go back">${icon('chevron-left')}</button><div class="search" style="background:var(--tray);min-height:50px;margin:6px 8px 6px 0">${icon('search')}<input type="search" id="q" placeholder="Tamatar, bhindi, fruits" aria-label="Search" autocomplete="off" enterkeyhint="search" value="${esc(term)}"><button class="icon" id="wipe" aria-label="Clear search" style="margin:-8px -12px -8px 0">${icon('x')}</button></div></div><div id="res" class="stack"></div></main>`;
  const dq = $('#dq'), q = dq?.offsetWidth ? dq : $('#q'); const old = q !== dq || !dq.value; if (old) q.value = term;
  redraw = () => {
    term = q.value; $('#wipe').hidden = !term; const hits = find(term), kinds = new Set(hits.map((p) => p.category)), near = hits.length ? shop.products.filter((p) => p.stock && !hits.includes(p) && kinds.has(p.category)).sort((a, b) => b.sold - a.sold).slice(0, 12) : shop.products.filter((p) => p.stock).slice(0, 9), recent = store.get('recent', []), t = term.trim().toLowerCase();
    if (t) {
      const ds = dishes().filter((d) => d.name.toLowerCase().includes(t) || hits.slice(0, 1).some((p) => d.have.includes(p)));
      paint($('#res'), `${hits.length ? `<h2>${plural(hits.length, 'result')} for "${esc(term.trim())}"</h2><div class="grid" data-key="hits">${hits.map(card).join('')}</div>` : empty('c-brinjal', `No "${term.trim()}" today`, 'Check the spelling or look through everything we have.', '#all', 'See everything')}
        ${ds.length ? `<section class="sec" data-key="sd"><div class="head"><h2>Cook with it</h2></div><div class="rail">${ds.map((d) => dishCard(d)).join('')}</div></section>` : ''}${near.length ? `<section class="sec" data-key="near"><h2 style="margin-bottom:14px">${hits.length ? 'Related items' : 'You may like'}</h2><div class="grid">${near.map(card).join('')}</div></section>` : ''}`);
    } else {
      const top = [...shop.products].filter((p) => p.stock).sort((a, b) => b.sold - a.sold);
      paint($('#res'), `${recent.length ? `<div class="row between"><h3>Your last searches</h3><button class="btn plain sm" data-forget>Clear</button></div><div class="chips">${recent.map((r) => `<button class="chip" data-term="${esc(r)}">${icon('clock')}${esc(r)}</button>`).join('')}</div>` : ''}<h3>Popular searches</h3><div class="chips">${top.slice(0, 10).map((p) => `<button class="chip" data-term="${esc(title(p))}">${p.img ? thumb(p) : ''}${esc(title(p))}</button>`).join('')}</div>${rail('Most ordered', top.slice(0, 12))}`);
    }
  };
  let later; const keep = () => { const t = q.value.trim(); if (t.length > 2 && find(t).length) store.set('recent', [t, ...store.get('recent', []).filter((x) => x !== t)].slice(0, 6)); };
  q.oninput = () => { redraw(); clearTimeout(later); later = setTimeout(keep, 1500); }; q.onchange = keep;
  q.onkeydown = (e) => { if (e.key === 'Enter') { keep(); q.blur(); } };
  $('#wipe').onclick = () => { q.value = ''; redraw(); q.focus(); };
  $('#res').addEventListener('click', (e) => { const b = e.target.closest('[data-term]'); if (b) { q.value = b.dataset.term; keep(); redraw(); } if (e.target.closest('[data-forget]')) { store.set('recent', []); redraw(); } });
  redraw(); q.focus(); if (old && term) q.select(); // typing replaces the last search
  stop = () => { clearTimeout(later); if (q === dq) { if (location.hash !== '#search') dq.blur(); dq.oninput = dq.onchange = dq.onkeydown = null; dq.value = ''; } };
}

/* ---------- item, dish, address and coupon sheets ---------- */
function itemSheet(id) {
  const p = P(id), ds = dishes().filter((d) => d.have.includes(p)), w = goesWith([p.id]);
  openSheet(`<div class="shot ${p.img ? 'wide' : ''}" style="--t:${tint(p)}">${scene(p)}${heart(p)}<button class="icon x" data-close aria-label="Close">${icon('x')}</button></div>
    <div class="stack" style="padding:20px 0 24px"><div><h2>${esc(title(p))}</h2><p class="soft">${esc(second(p) + pack(p.size, p.unit))}</p>${stars(p)}</div>
    <div class="facts"><div>${icon('scale')}<b>${p.unit === 'kg' ? rs(Math.round(p.price / p.size)) : rs(+(p.price / p.size).toFixed(1))}</b><span>per ${esc(p.unit)}</span></div><div>${icon('timer')}<b>${esc(nextSlot().split(',')[0] || 'Soon')}</b><span>next delivery</span></div>${p.sold ? `<div>${icon('trending-up')}<b>${p.sold} packs</b><span>sold this month</span></div>` : `<div>${icon('wallet')}<b>Cash${shop.online ? ' or UPI' : ''}</b><span>pay ${shop.online ? 'your way' : 'at the door'}</span></div>`}</div>
    ${p.about ? `<p>${esc(p.about)}</p>` : ''}${p.tip ? `<p class="fact">${icon('leaf')}<span><b>How to keep it</b><br>${esc(p.tip)}</span></p>` : ''}${gyanBit(p)}
    ${ds.length ? `<div><h3>Cook with it</h3><div class="rail inrail">${ds.map((d) => dishCard(d)).join('')}</div></div>` : ''}
    ${w.length ? `<div><h3>Goes well with</h3><div class="rail inrail">${w.map(card).join('')}</div></div>` : ''}</div>
    <div class="foot"><div>${price(p)}<span class="small ${off(p) ? 'green' : 'soft'}" style="display:block">${off(p) ? `You save ${rs(p.mrp - p.price)}` : esc(pack(p.size, p.unit))}</span></div>${step(p)}</div>`);
}
const langCard = () => `<section class="card"><h3 class="lh">${icon('languages')}<span>Language</span></h3>${langButtons()}</section>`;
function placeSheet() {
  if (!places.length) { location.hash = '#address'; return; }
  const here = place();
  openSheet(`<div class="sheethead"><h2>Deliver to</h2><button class="icon" data-close aria-label="Close">${icon('x')}</button></div><div class="pick" style="padding-bottom:14px">${places.map((a) => `<label><input type="radio" name="here" value="${esc(a.id)}" ${a.id === here.id ? 'checked' : ''}><span class="grow"><b>${esc(a.label || 'Home')}</b>${farAway(a) ? ' <span class="red small">too far for us</span>' : ''}<br><span class="soft small">${esc(a.address)}</span></span><button type="button" class="icon" data-edit="${esc(a.id)}" aria-label="Change ${esc(a.label || 'Home')}">${icon('pencil')}</button></label>`).join('')}</div><button class="btn plain wide" data-go="#address">${icon('plus')}Add a new address</button>`);
  sheet.querySelectorAll('[name=here]').forEach((r) => { r.onchange = () => { store.set('here', r.value); reqId = null; closeSheet(); setTimeout(() => { if (atHome()) home(); else redraw(); drawNav(); }, 60); }; });
}
function couponSheet() {
  const b = bill();
  openSheet(`<div class="sheethead"><h2>Coupons</h2><button class="icon" data-close aria-label="Close">${icon('x')}</button></div><form class="row flat" style="margin-bottom:16px"><input class="field" name="code" maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="Type a code" aria-label="Coupon code" required><button class="btn">Apply</button></form>
    <div class="stack" style="padding-bottom:12px">${shop.coupons.map((c) => `<div class="coupon"><span><code>${esc(c.code)}</code><br><span class="small">${off2(c)} above ${rs(c.min_order)}${b.sub < c.min_order ? `. Add ${rs(c.min_order - b.sub)} more.` : ''}</span></span><button type="button" class="btn sm" data-use="${esc(c.code)}" ${b.sub < c.min_order ? 'disabled' : ''}>Apply</button></div>`).join('') || '<p class="soft">Have a code from the shop? Type it above.</p>'}</div>`);
  const use = async (code) => { const c = await api('/api/coupon', { code, subtotal: b.sub, phone: place()?.phone }); setCoupon({ code: c.code, rule: c.rule }); closeSheet(); redraw(); drawNav(); toast(`${c.code} applied. You save ${rs(bill().off)}`); };
  $('form', sheet).onsubmit = (e) => { e.preventDefault(); busy($('.btn', e.target), () => use(e.target.code.value.trim())); };
  sheet.querySelectorAll('[data-use]').forEach((x) => { x.onclick = () => busy(x, () => use(x.dataset.use)); });
}

/* ---------- basket ---------- */
const billHtml = (b) => `<div class="sum"><span>Items</span><b class="num">${rs(b.sub)}</b></div><div class="sum"><span>Delivery</span><b class="num ${b.fee ? '' : 'green'}">${b.fee ? rs(b.fee) : 'Free'}</b></div>${b.off ? `<div class="sum green"><span>Coupon${b.code ? ' ' + esc(b.code) : ''}</span><b class="num">−${rs(b.off)}</b></div>` : ''}${b.pot ? `<div class="sum green"><span>From your Gullak</span><b class="num">−${rs(b.pot)}</b></div>` : ''}<div class="sum total"><span>To pay</span><span class="num">${rs(b.total)}</span></div>${(b.saved || 0) + b.off ? `<p class="save">You save ${rs((b.saved || 0) + b.off)} on this order</p>` : ''}`;
function cartPage() {
  redraw = () => {
    const b = bill(), left = shop.freeAbove - b.sub, more = goesWith(lines().map((l) => l.p.id));
    paint(app, `<main class="page duo">${bar('Your basket')}${b.count ? `<div class="cols2"><div class="stack">${galiCard()}
    <section class="goal ${left > 0 ? '' : 'full'}"><i class="ncoin ${left > 0 ? 'haldi' : 'go'}">${icon(b.sub < shop.minOrder ? 'shopping-bag' : left > 0 ? 'bike' : 'check')}</i><div class="grow"><b>${b.sub < shop.minOrder ? `Add ${rs(shop.minOrder - b.sub)} more to place the order` : left > 0 && b.fee ? `Add ${rs(left)} more for free delivery` : 'Free delivery unlocked'}</b><div class="meter"><i style="width:${Math.min(100, b.sub / Math.max(1, shop.freeAbove) * 100)}%"></i>${shop.minOrder < shop.freeAbove ? `<u style="left:${shop.minOrder / shop.freeAbove * 100}%"></u>` : ''}</div><div class="row between flat small soft"><span>Smallest order ${rs(shop.minOrder)}</span><span>Free delivery ${rs(shop.freeAbove)}</span></div></div></section>
    ${nextSlot() ? `<p class="slotline">${icon('timer')}<span>Next delivery <b>${esc(nextSlot())}</b></span></p>` : ''}
    <section class="card">${lines().map(({ p, qty }) => `<div class="line" data-key="l${p.id}" style="--t:${tint(p)}"><button class="${pic(p)}" data-open="${p.id}" aria-label="See ${esc(p.name)}">${thumb(p)}</button><span><b>${esc(title(p))}</b><br><span class="soft small">${esc(pack(p.size, p.unit))}</span></span>${step(p)}<b>${rs(qty * p.price)}</b></div>`).join('')}</section>
    ${more.length ? `<section><h3 style="margin:8px 0 12px">Did you forget these?</h3><div class="rail">${more.map(card).join('')}</div></section>` : ''}</div>
    <div class="stack side"><button class="open" data-coupons>${icon('ticket-percent')}<span class="grow">${coupon ? `<b>${esc(coupon.code)}</b><br><span class="small ${b.off ? 'green' : 'soft'}">${b.off ? `You save ${rs(b.off)}` : `Needs a basket of ${rs(coupon.rule.min)}`}</span>` : '<b>Use a coupon</b>'}</span>${icon('chevron-right')}</button>
    ${coupon ? '<button class="btn plain sm" data-nocoupon>Remove coupon</button>' : ''}${cartVs()}${budgetLine(b.total)}<button class="open" data-toweekly>${icon('calendar-sync')}<span class="grow"><b>Get this every week</b><br><span class="small soft">Make it your weekly basket</span></span>${icon('chevron-right')}</button>
    <section class="card">${billHtml(b)}</section><button class="btn wide desk" data-go="#checkout" ${b.sub < shop.minOrder || !shop.open ? 'disabled' : ''}>${!shop.open ? 'The shop is closed' : b.sub < shop.minOrder ? `Add ${rs(shop.minOrder - b.sub)} more to order` : 'Choose time and pay'}</button></div></div>` : empty('c-haul', 'Your basket is empty', 'Add a few vegetables and they will wait for you here.', '#all', 'Start shopping')}</main>`);
  };
  redraw();
}

/* ---------- address ---------- */
const POPULAR = [['Shri Nagar', 19.17605, 77.3046], ['Taroda Naka', 19.18611, 77.30046], ['Vazirabad', 19.1538, 77.31034], ['Hazur Sahib Nanded Railway Station', 19.16018, 77.30988, 'train'], ['Nanded Bus Stand', 19.15939, 77.30611, 'bus'], ['Anand Nagar', 19.17279, 77.31564], ['Bhagya Nagar', 19.17728, 77.30939]].map(([name, lat, lng, kind = 'area']) => ({ name, lat, lng, kind }));
function addressMap(me, found) { // the pin stays in the middle and the map moves under it
  const pos = { lat: me.lat ?? null, lng: me.lng ?? null, sure: me.sure || 0 }, tip = $('#tip'), pinEl = $('.cross'); let map, wait, turn = 0, dot;
  const show = (r) => {
    const el = $('#far'); if (!el) return;
    if (r) { found(r); $('#near').textContent = r.text || 'Pin is set'; $('#near2').textContent = r.near ? `Near ${r.near}` : ''; }
    const out = r?.inside === false, d = pos.lat === null || shop.lat === null ? null : kmBetween(pos.lat, pos.lng, shop.lat, shop.lng), bad = out || (d !== null && d > shop.radiusKm);
    pos.bad = bad; el.className = bad ? 'red small' : 'green small'; el.textContent = out ? 'We deliver only in Nanded.' : d === null ? '' : bad ? `${d.toFixed(1)} km away. We deliver up to ${shop.radiusKm} km.` : `${d.toFixed(1)} km from the shop. We deliver here.`;
    tip.textContent = bad ? 'We do not deliver here yet' : 'Move the pin to your gate';
  };
  const name = () => { clearTimeout(wait); const n = ++turn; wait = setTimeout(async () => { const r = await api(`/api/place/${pos.lat.toFixed(5)},${pos.lng.toFixed(5)}`).catch(() => ({ text: '' })); if (n === turn) show(r); }, 180); };
  const set = (lat, lng) => { pos.sure = 0; pos.lat = lat; pos.lng = lng; name(); };
  makeMap($('.map'), me.lat ?? shop.lat, me.lng ?? shop.lng, me.lat ? 17.6 : 15, { flat: true, corner: 'bottom-right', sat: shop.sat }).then((m) => {
    map = m; if (!m) return; skyButton(m, $('.amap')); if (shop.lat !== null) { zone(m, shop.lat, shop.lng, shop.radiusKm); const s = document.createElement('div'); s.className = 'shoppin'; s.innerHTML = icon('store'); s.title = shop.name; new m.ml.Marker({ element: s }).setLngLat([shop.lng, shop.lat]).addTo(m); }
    if (pos.lat !== null && !me.lat) m.jumpTo({ center: [pos.lng, pos.lat], zoom: 17.6 });
    m.on('movestart', () => pinEl.classList.add('up'));
    m.on('moveend', (e) => { pinEl.classList.remove('up'); if (!e.originalEvent && !m.own) return; m.own = false; const c = m.getCenter(); if (m.getZoom() >= 14) set(c.lat, c.lng); else { pos.lat = null; pos.sure = 0; $('#near').textContent = 'Zoom in closer to your gate'; $('#near2').textContent = ''; $('#far').textContent = ''; } });
    for (const p of places) if (p.lat && p.id !== me.id) { const e = document.createElement('div'); e.className = 'hometag'; e.innerHTML = icon(LABELS[p.label] || 'house'); e.append(p.label || 'Home'); new m.ml.Marker({ element: e, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(m); }
  });
  const fly = (a, b, zoom) => { if (map) { map.own = true; map.flyTo({ center: [b, a], zoom, duration: 1100 }); } set(a, b); };
  $('#gps').onclick = (e) => busy(e.currentTarget, async () => {
    const [a, b, acc] = await locate(); if (map && !map.inCity(a, b)) return toast('You are outside Nanded. Search your delivery area instead.');
    if (map) { const el = document.createElement('div'); el.className = 'me'; dot?.remove(); dot = new map.ml.Marker({ element: el }).setLngLat([b, a]).addTo(map); }
    fly(a, b, acc > 400 ? 15.5 : 17.8); toast(acc > 150 ? 'This is only roughly your place. Move the map until the pin is on your gate.' : 'Found you. Check that the pin is on your gate.');
  });
  const box = placeSearch({ input: $('#pq'), hits: $('#phits'), wipe: $('#pwipe'), known: POPULAR, at: () => pos.lat === null ? null : [pos.lat, pos.lng], here: ([a, b]) => fly(a, b, 17.8), found: (a, b) => { if (!map || map.inCity(a, b)) fly(a, b, 17.8); },
    pick: (p) => fly(p.lat, p.lng, ['area', 'village', 'road'].includes(p.kind) ? 16.2 : 17.8), drop: () => toast('Move the map until the pin is on your gate', null, 'info'), add: (t) => { const c = map?.getCenter?.(); tipForm('add', { name: t, kind: 'hall', lat: c?.lat ?? shop.lat ?? 19.16, lng: c?.lng ?? shop.lng ?? 77.31 }); } });
  if (pos.lat !== null) name();
  return { pos, end() { clearTimeout(wait); box.end(); map?.remove(); }, ready() { if (pos.lat !== null && !pos.bad) return true; $('.amap').scrollIntoView({ block: 'start', behavior: 'smooth' }); toast(pos.bad ? 'We do not deliver at this pin. Move it to your gate.' : 'Set the pin on your gate first', null, 'info'); return false; } };
}
function addressPage(id) {
  const pinned = id ? null : store.get('pinned', null); store.set('pinned', null);
  const a = places.find((x) => x.id === id) || pinned || {}, last = place() || {}, mine = { name: last.name || user?.name || '', phone: last.phone || user?.phone || '' }, taken = places.map((x) => x.label);
  const label = a.label || Object.keys(LABELS).find((l) => !taken.includes(l)) || 'Other', other = !!(a.name && mine.phone && a.phone !== mine.phone), who = other || !mine.name ? a : { ...mine, ...(a.name ? a : {}) };
  app.innerHTML = `<main class="addrpage"><section class="amap"><div class="map" data-keep></div><div class="asearch"><div class="apill"><button type="button" class="icon" data-back aria-label="Go back">${icon('arrow-left')}</button><input id="pq" placeholder="Search area, street or landmark" aria-label="Search in Nanded" autocomplete="off" enterkeyhint="search"><button type="button" class="icon" id="pwipe" aria-label="Clear" hidden>${icon('x')}</button></div><div id="phits"></div></div>
      <div class="cross"><span id="tip" role="status">Move the pin to your gate</span><svg viewBox="0 0 48 60" aria-hidden="true"><path d="M24 58S4 38 4 22a20 20 0 0 1 40 0c0 16-20 36-20 36z" fill="#cf3426" stroke="#fff" stroke-width="3"/><circle cx="24" cy="22" r="8" fill="#fff"/></svg><i></i></div>
      <button type="button" class="btn" id="gps">${icon('locate-fixed')}Use my location</button></section>
    <form class="asheet stack"><h2>${id ? 'Change address' : 'Where should we deliver?'}</h2>
      <div class="aplace">${icon('map-pin')}<span><b id="near">${esc(a.lat ? 'Checking the place' : 'Move the map to your home')}</b><br><span id="near2" class="soft small"></span><br><span id="far" class="small"></span></span></div>
      <label class="f">House number, floor, building<input name="house" required data-need="The rider needs your house or flat number" minlength="2" maxlength="160" autocomplete="address-line1" placeholder="24/B, first floor, Sai Apartment" value="${esc(a.house || a.address)}"></label>
      <div class="two"><label class="f">Street or gali<input name="street" maxlength="80" autocomplete="address-line2" value="${esc(a.street)}"></label><label class="f">Area or colony<input name="area" maxlength="80" value="${esc(a.area)}"></label></div>
      <div class="two"><label class="f">Landmark close to you<input name="mark" maxlength="80" placeholder="Opposite the water tank" value="${esc(a.mark)}"></label><label class="f">PIN code<input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="postal-code" value="${esc(a.pin)}"></label></div>
      <p class="soft small" id="filled" hidden>We filled these from the map. Please check them.</p>
      <label class="f">How to find your door (optional)<input name="tell" maxlength="160" placeholder="Blue gate, second lane after the temple" value="${esc(a.tell)}"></label>
      <fieldset class="who"><legend>Who will take the order?</legend><label><input type="radio" name="who" value="me" ${other ? '' : 'checked'}>Me</label><label><input type="radio" name="who" value="other" ${other ? 'checked' : ''}>Someone else</label></fieldset>
      <div class="two"><label class="f">Name<input name="name" autocomplete="name" required minlength="2" maxlength="60" value="${esc(who.name)}"></label><label class="f">Mobile number${tel(who.phone)}</label></div>
      <div class="chips" role="group" aria-label="Save as">${Object.entries(LABELS).map(([l, i]) => `<button type="button" class="chip" data-label="${l}" aria-pressed="${l === label}">${icon(i)}${l}</button>`).join('')}</div>
      <div class="asave"><button class="btn wide">Save address</button>${id ? '<button type="button" class="btn danger wide" id="drop">Delete this address</button>' : ''}</div></form></main>`;
  let as = label; const f = $('form', app), own = new Set(['street', 'area', 'mark', 'pin'].filter((k) => a[k] !== undefined && a.house)); // what the customer typed is never changed by the map
  const m = addressMap(a, (r) => { if (r.inside === false || r.street === undefined) return; for (const [k, v] of [['street', r.street], ['area', r.area], ['mark', r.near], ['pin', r.pin]]) if (!own.has(k)) f.elements[k].value = v || ''; $('#filled').hidden = own.size > 3; });
  f.addEventListener('input', (e) => { if (['street', 'area', 'mark', 'pin'].includes(e.target.name)) own.add(e.target.name); });
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-label]'); if (!b) return; as = b.dataset.label; f.querySelectorAll('[data-label]').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
  f.addEventListener('change', (e) => { if (e.target.name !== 'who') return; const me = e.target.value === 'me'; f.elements.name.value = me ? mine.name : ''; f.phone.value = me ? nicePhone(mine.phone) : ''; [f.elements.name, f.phone].forEach((i) => mark(i)); if (!me || !mine.name) f.elements.name.focus(); });
  f.onsubmit = async (e) => {
    e.preventDefault(); if (!m.ready()) return;
    const { who: _, ...v } = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, x.trim()])); v.phone = digits(v.phone);
    const said = v.house.toLowerCase(), parts = [v.street, v.area, v.mark && (/^(near|opp|behind|beside|next)/i.test(v.mark) ? v.mark : `near ${v.mark}`)].filter((x) => x && !said.includes(x.toLowerCase()));
    v.address = [v.house, ...parts, [/nanded/i.test(v.house) ? '' : 'Nanded', v.pin && !said.includes(v.pin) ? v.pin : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ').slice(0, 300);
    const { bad, sure, ...at } = m.pos; if (!sure && !await gateCheck({ ...v, ...at })) { $('.amap').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
    const n = { ...a, ...v, ...at, near: undefined, sure: 1, label: as, id: a.id || newId() };
    places = a.id ? places.map((x) => x.id === a.id ? n : x) : [n, ...places].slice(0, 20);
    savePlaces(); store.set('here', n.id); reqId = null; toast('Address saved'); goBack();
  };
  if (id) $('#drop').onclick = async () => { if (await ask('Delete this address?', a.address, 'Delete', true)) { const was = places; places = places.filter((x) => x.id !== id); savePlaces(); goBack(); toast('Address deleted', ['Undo', () => { places = was; savePlaces(); redraw(); drawNav(); }], 'info'); } };
  stop = () => m.end();
}

/* ---------- checkout ---------- */
const TELL = [['phone', 'Call when you arrive'], ['bell', 'Do not ring the bell'], ['shield-check', 'Leave with the guard'], ['house', 'Leave at the door']];
function checkout() {
  if (!bill().count || bill().sub < shop.minOrder || !shop.open) { location.replace('#cart'); return; }
  redraw = () => {
    const b = bill(), me = place(), days = [...new Set([...shop.slots, ...shop.full].map((s) => s.split(' ')[0]))].sort();
    const g = galiOn() ? gali : null; if (g) { draft.slot = g.slot; draft.day = g.slot.split(' ')[0]; draft.method = 'cod'; }
    if (!shop.slots.includes(draft.slot)) draft.slot = shop.slots[0] || '';
    if (!days.includes(draft.day)) draft.day = draft.slot.split(' ')[0] || days[0];
    if (!draft.method || (draft.method === 'online' && !shop.online)) draft.method = shop.online ? 'online' : 'cod';
    const times = [...shop.slots, ...shop.full].filter((s) => s.startsWith(draft.day)).sort(), far = farAway(me), gfar = galiFar(me), stuck = me && (far || gfar || !draft.slot) ? 'disabled' : '', say = !me ? 'Add address' : draft.method === 'online' ? `Pay ${rs(b.total)}` : 'Place order';
    paint(app, `<main class="page duo">${bar('Checkout')}<ol class="trail">${[['Address', !!me && !far], ['Time', !!draft.slot], ['Payment', !!draft.method]].map(([t, ok]) => `<li class="${ok ? 'on' : ''}"><i>${icon('check')}</i>${t}</li>`).join('')}</ol><form class="cols2" id="form"><div class="stack">
    <section class="card stack"><h3>Deliver to</h3>${user ? '' : '<p class="small soft">Have an account? <button type="button" class="btn plain sm" data-go="#me">Log in</button></p>'}${me ? `<button type="button" class="open" data-places>${icon(LABELS[me.label] || 'house')}<span class="grow"><b>${esc(me.label || 'Home')}</b><br><span class="small">${esc(me.address)}</span><br><span class="soft small">${esc(me.name)}, ${esc(me.phone)}</span></span>${icon('chevron-right')}</button>${far ? `<p class="note">This address is too far. We deliver up to ${shop.radiusKm} km from the shop.</p>` : gfar ? `<p class="note">This address is more than ${g.km * 1000} m from ${esc(g.place)}. Choose a nearer one, or <button type="button" class="link" id="gquit">leave the Gali order</button>.</p>` : ''}` : `<button type="button" class="open dash" data-go="#address">${icon('map-pin')}<b class="grow">Add your delivery address</b>${icon('plus')}</button>`}</section>
    <section class="card stack"><h3>Delivery time</h3>${g ? `${galiCard()}<p class="slotline">${icon('timer')}<b>${esc(slotText(g.slot))}</b></p>` : days.length ? `<div class="seg" role="group" aria-label="Day">${days.map((d) => `<button type="button" data-day="${d}" aria-pressed="${d === draft.day}">${esc(slotText(d + ' 00:00-00:00').split(',')[0])}</button>`).join('')}</div><div class="pick slots">${times.map((s) => `<label data-key="${esc(s)}"><input type="radio" name="slot" value="${esc(s)}" ${s === draft.slot ? 'checked' : ''} ${shop.full.includes(s) ? 'disabled' : ''}><span>${esc(slotText(s).split(', ')[1])}${shop.full.includes(s) ? '<br><span class="small">Full</span>' : ''}</span></label>`).join('')}</div>` : '<p class="note">No delivery times are open right now. Please check again later.</p>'}
      <div class="stack" style="gap:8px"><b class="small">Tell the rider</b><div class="chips tellchips">${TELL.map(([i, t]) => `<button type="button" class="chip" data-tell="${t}" aria-pressed="${(draft.tell || []).includes(t)}">${icon(i)}${t}</button>`).join('')}</div></div>
      <label class="f">Anything else? (optional)<input name="note" maxlength="100" placeholder="Blue gate, next to the temple" value="${esc(draft.note)}"></label></section>
    <section class="card stack"><h3>How will you pay?</h3><div class="pick">${shop.online && !g ? `<label><input type="radio" name="method" value="online" ${draft.method === 'online' ? 'checked' : ''}>${icon('credit-card')}<span><b>Pay now</b><br><span class="soft small">UPI, card or netbanking</span></span></label>` : ''}<label><input type="radio" name="method" value="cod" ${draft.method === 'cod' ? 'checked' : ''}>${icon('banknote')}<span><b>Pay on delivery</b><br><span class="soft small">Cash to the rider</span></span></label></div></section></div>
    <div class="stack side"><section class="card stack"><div class="row between"><h3>${plural(b.count, 'item')}</h3><button type="button" class="btn plain sm" data-back>Change</button></div><div class="minis">${lines().slice(0, 8).map(({ p }) => p.img ? `<img src="${esc(photo(p.img))}" alt="${esc(p.name)}" style="--t:${tint(p)}">` : '').join('')}</div></section>${user && pot.balance ? `<label class="card toggle potrow"><img src="/art/gullak.svg" alt=""><span class="grow"><b>Use my Gullak</b><br><span class="small soft">${rs(pot.balance)} saved</span></span><input type="checkbox" class="switch" id="usepot" ${usePot ? 'checked' : ''} aria-label="Use my Gullak"></label>` : shop.gullakPct && Math.floor(b.total * shop.gullakPct / 100) ? `<p class="note small" data-key="gp">${user ? `${rs(Math.floor(b.total * shop.gullakPct / 100))} goes into your Gullak when this order is delivered.` : `Log in to get ${rs(Math.floor(b.total * shop.gullakPct / 100))} back in your Gullak.`}</p>` : ''}<section class="card">${billHtml(b)}</section><button class="btn wide desk" ${stuck}>${say}</button></div></form></main>`);
    paint(nav, `<div class="paybar" data-key="pay"><div><span class="soft small">To pay</span><br><span class="price">${rs(b.total)}</span></div><button class="btn" form="form" id="place" ${stuck}>${say}</button></div>`);
  };
  redraw();
  const f = $('#form');
  f.addEventListener('input', (e) => { if (e.target.id === 'usepot') { usePot = e.target.checked; reqId = null; return redraw(); }
    const v = Object.fromEntries(new FormData(f)); draft = { ...draft, ...v }; redraw(); });
  f.addEventListener('click', (e) => { const c = e.target.closest('[data-tell]'); if (c) { const t = c.dataset.tell, l = draft.tell || []; draft.tell = l.includes(t) ? l.filter((x) => x !== t) : [...l, t]; return redraw(); }
    if (e.target.id === 'gquit') { setGali(null); return redraw(); }
    const b = e.target.closest('[data-day]'); if (!b) return; draft.day = b.dataset.day; if (!draft.slot.startsWith(draft.day)) draft.slot = shop.slots.find((s) => s.startsWith(draft.day)) || draft.slot; redraw(); });
  f.onsubmit = (e) => {
    e.preventDefault(); const me = place(); if (!me) { location.hash = '#address'; return; }
    busy(e.submitter || $('#place'), async () => {
      if (!me.sure) { if (!await gateCheck(me)) { location.hash = '#address/' + me.id; return; } places = places.map((x) => x.id === me.id ? { ...x, sure: 1 } : x); savePlaces(); }
      reqId = reqId || newId();
      try {
        const r = await api('/api/orders', { name: me.name, phone: me.phone, address: me.address, lat: me.lat, lng: me.lng, slot: draft.slot, note: [me.tell, ...(draft.tell || []), draft.note].filter(Boolean).join('. ').slice(0, 200), method: draft.method, gali: galiOn() ? gali.code : undefined, total: bill().total, coupon: bill().off ? coupon.code : undefined, gullak: bill().pot || undefined, reqId, items: lines().map((l) => ({ id: l.p.id, qty: l.qty })) });
        store.set('orders', [r.token, ...store.get('orders', []).filter((t) => t !== r.token)].slice(0, 50));
        const paid = bill(), vs0 = { mrp: paid.saved, ride: galiFree() && paid.sub < shop.freeAbove ? shop.fee : 0 }; store.set('saves', { ...store.get('saves', {}), [r.token]: vs0 }); if (galiOn()) store.set('galiDone', [gali.code, ...galiDone()].slice(0, 20));
        store.set('bought', [...new Set([...lines().map((l) => l.p.id), ...store.get('bought', [])])].slice(0, 30));
        getNotes(); if (store.get('alerts', 0)) alertsStart('/api/push', { orders: [r.token] }, true).catch(() => {});
        if (bill().pot) setPot({ ...pot, balance: pot.balance - bill().pot }); usePot = false; cart = {}; setCoupon(null); store.set('cart', cart); draft = {};
        if (r.pay) pay(r.token, r.pay, me).catch((x) => oops(x.message)); else yay();
        location.replace('#o/' + r.token);
      } catch (x) {
        if (x.code) reqId = null; // the server answered, so a new try is a new order
        if (x.code === 409) { if (/Gullak/.test(x.message)) { usePot = false; takeAccount(await api('/api/me')); } await getGali(); await refresh(); location.replace('#cart'); }
        if (x.code === 400) { if (/coupon/i.test(x.message)) setCoupon(null); if (/Gali/.test(x.message)) await getGali(); await refresh(); redraw(); }
        throw x;
      }
    });
  };
}
function yay() { navigator.vibrate?.([20, 60, 30]); const e = document.createElement('div'); e.className = 'yay'; e.setAttribute('role', 'status'); e.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12.5l5.5 5.5L20 7"/></svg><sabzi-art class="ride" name="door"></sabzi-art><h1>Order placed</h1><p>We will start packing it soon.</p>'; document.body.append(e); setTimeout(() => e.remove(), calm() ? 1200 : 2100); }
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = ok; s.onerror = () => no(new Error('The payment page did not open. Try again.')); document.head.append(s); });
}
async function pay(token, p, who = place() || {}) {
  await loadRazorpay();
  new Razorpay({ key: p.key, order_id: p.order, amount: p.amount, currency: 'INR', name: shop.name, prefill: { name: who.name, contact: '+91' + String(who.phone || '').replace(/\D/g, '').slice(-10) }, theme: { color: '#0b7f43' },
    handler: async (r) => { try { await api(`/api/orders/${token}/pay`, r); toast('Payment received'); } catch (e) { oops(e.message); } route(); } }).open();
}

/* ---------- orders ---------- */
async function ordersPage() {
  redraw = () => {}; const here = location.hash;
  app.innerHTML = `<main class="page">${bar('My orders')}<div id="list" class="stack">${store.get('orders', []).length ? bones(3, 150) : ''}</div></main>`;
  const rows = (await Promise.all(store.get('orders', []).map((t) => api('/api/orders/' + t).then((o) => ({ ...o, t })).catch((e) => e.code === 404 ? null : 'offline')))).filter(Boolean);
  if (location.hash !== here || !$('#list')) return;
  const good = rows.filter((o) => o !== 'offline');
  $('#list').innerHTML = good.map((o) => `<article class="card ocard"><button class="nm" data-go="#o/${o.t}"><span class="row between flat"><span><b>${esc(slotText(o.slot))}</b><br><span class="soft small">Order ${o.id}, ${plural(o.items.length, 'item')}</span></span><span class="tag ${o.status}">${STATUS[o.status]}</span></span><span class="row between flat"><span class="minis">${o.items.slice(0, 5).map((i) => i.img ? `<img src="${esc(photo(i.img))}" alt="${esc(i.name)}" style="--t:${tint(i)}">` : '').join('')}${o.items.length > 5 ? `<b class="soft">+${o.items.length - 5}</b>` : ''}</span><span class="price">${rs(o.total)}</span></span></button>${['delivered', 'cancelled'].includes(o.status) ? `<button class="btn plain sm" data-again="${o.t}">${icon('refresh-cw')}Order again</button>` : ''}</article>`).join('')
    || (rows.length ? empty('thela', 'Could not load your orders', 'Check your internet and open this page again.') : empty('ride', 'No orders yet', 'Your orders and live tracking will show here.', '#all', 'Start shopping'));
  $('#list').onclick = (e) => { const b = e.target.closest('[data-again]'); if (b) again(good.find((o) => o.t === b.dataset.again)); };
}
function again(o) {
  const gone = o.items.filter((i) => !P(i.product_id)?.stock).length;
  for (const i of o.items) cart[i.product_id] = i.qty;
  reqId = null; clean(); location.hash = '#cart'; toast(gone ? `${plural(gone, 'item')} not available today` : 'Added to your basket', null, gone ? 'info' : 'ok');
}
const eta = (o, road) => { // by road when we know the road, otherwise a fair guess from the distance
  const d = kmBetween(o.lat, o.lng, o.rider.lat, o.rider.lng); if (d < 0.15) return 'Rider is at your gate';
  return `About ${Math.max(2, Math.round((road ? road.mins : d * 1.35 / 18 * 60) + 1))} min away`;
};
function ahead(line, lat, lng) { // the part of the road still in front of the rider: rest, its length, how far off the road, and where on it
  const p = [lng, lat], c = Math.cos(lat * Math.PI / 180); let best = { d: 1e9, i: 0, q: line[0] };
  for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], dx = (b[0] - a[0]) * c, dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * c * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], d = Math.hypot((q[0] - p[0]) * c, q[1] - p[1]); if (d < best.d) best = { d, i, q }; }
  const rest = [best.q, ...line.slice(best.i + 1)]; let km = 0; for (let i = 1; i < rest.length; i++) km += kmBetween(rest[i - 1][1], rest[i - 1][0], rest[i][1], rest[i][0]);
  return { rest, km, off: best.d * 111, at: best.i };
}
const pickStars = (n, id, sm) => `<span class="rate ${sm ? 'sm' : ''}" data-rate="${id}">${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-n="${i}" class="${i <= n ? 'on' : ''}" aria-label="${i} star${i > 1 ? 's' : ''}">${icon('star')}</button>`).join('')}</span>`;
async function track(token) {
  let map, rider, o, road = null, asked = 0, touched = 0, fixAt = 0; const here = location.hash, given = {}, own = {};
  app.innerHTML = `<main class="page"><header class="status"><button class="icon" data-go="#" aria-label="Back to shop">${icon('chevron-left')}</button><h1>Your order</h1><p>Getting the latest…</p></header>${bones(4, 130)}</main>`;
  const head = () => o.status === 'out' && o.rider?.lat ? eta(o, road && road.left) : { placed: 'We got your order', packed: 'Packed and ready', out: 'On the way' }[o.status] || STATUS[o.status];
  redraw = () => {
    if (!o || location.hash !== here) return;
    const at = ['placed', 'packed', 'out', 'delivered'].indexOf(o.status), moving = !!o.rider?.lat, over = ['delivered', 'cancelled'].includes(o.status);
    paint(app, `<main class="page duo" data-key="track"><header class="status"><button class="icon phone" data-go="#" aria-label="Back to shop">${icon('chevron-left')}</button><h1>${esc(head())}</h1><p>Order ${o.id}${o.status === 'cancelled' ? '' : o.delivered ? `, ${day(o.delivered)} at ${clock(o.delivered)}` : ', ' + esc(slotText(o.slot))}</p></header>
      ${at >= 0 ? `<section class="card over"><ol class="steps">${[['receipt-text', 'Received', o.created], ['package', 'Packed', o.packed], ['bike', 'On the way', o.out], ['house', 'Delivered', o.delivered]].map(([i, s, t], n) => `<li class="${n <= at ? 'on' : ''} ${n === at && !over ? 'at' : ''}"><span>${icon(i)}</span><div>${s}${t && n <= at ? `<br><small>${clock(t)}</small>` : ''}</div></li>`).join('')}</ol></section>` : ''}
      ${o.pay ? `<div class="card stack ${at < 0 ? 'over' : ''}"><p><b>Payment is not complete.</b> We hold your vegetables for 20 minutes.</p><button class="btn wide" id="pay">Pay ${rs(o.total)} now</button></div>` : ''}
      ${o.payStatus === 'refund_due' ? `<p class="note">The shop is sending your refund of ${rs(o.total)}.</p>` : ''}${o.payStatus === 'refunding' ? `<p class="note">Your refund of ${rs(o.total)} is on its way to your bank.</p>` : ''}${o.payStatus === 'refunded' ? `<p class="note">${rs(o.total)} was refunded.</p>` : ''}
      ${moving ? `<div class="map big" data-key="map" data-keep></div><p class="livebar" data-key="lb"><span class="livedot"></span><b>Live</b><span>${road?.left ? `${road.left.km < 1 ? Math.round(road.left.km * 100) * 10 + ' m' : road.left.km.toFixed(1) + ' km'} to your door` : 'Following your rider'}</span></p>` : ''}
      <div class="trackcols"><div class="stack">${o.code && at >= 0 ? `<div class="code"><span><b style="font-size:17px;letter-spacing:0;line-height:1.3">Your delivery code</b><br>Give it to the rider only after you get your bag</span><b>${esc(o.code)}</b></div>` : ''}
      ${o.rider ? `<section class="card row between flat"><span class="row flat"><span class="avatar">${esc(o.rider.name[0])}</span><span><b>${esc(o.rider.name)}</b><br><span class="soft small">is bringing your order</span></span></span><a class="btn sm" href="tel:+91${esc(o.rider.phone)}">${icon('phone')}Call</a></section>` : ''}
      ${o.status === 'delivered' && !o.stars ? `<form class="card stack" id="rate"><h3>How was your order?</h3>${pickStars(given.all || 0, 'all')}${given.all ? `<div>${o.items.map((i) => `<div class="row between flat" style="border-top:1px solid var(--line);padding:4px 0"><span>${esc(i.name)}</span>${pickStars(given[i.product_id] || 0, i.product_id, 1)}</div>`).join('')}</div>` : ''}<label class="f">Tell us more (optional)<input name="review" maxlength="300"></label><button class="btn" id="sendrate" ${given.all ? '' : 'disabled'}>Send rating</button></form>` : ''}
      ${o.stars ? `<p class="stars" style="font-size:16px">${icon('star')}You gave ${o.stars} out of 5. Thank you!</p>` : ''}
      ${o.gali && !['cancelled', 'delivered'].includes(o.status) ? `<section class="galiin" data-key="tg">${icon('users-round')}<span class="grow"><b>Gali order: ${o.gali.count} of ${o.gali.need} homes</b><br><span class="small">${o.gali.free ? 'Delivery is free for everyone' : 'Invite neighbours and delivery gets free'}</span></span><button class="btn plain sm" data-go="#gali/${esc(o.gali.code)}">${o.gali.free ? 'See' : 'Invite'}</button></section>` : ''}${issueHtml(o)}${o.earned && o.status === 'delivered' ? `<button class="open noprint" data-go="#gullak"><img class="gmini" src="/art/gullak.svg" alt=""><b class="grow">${rs(o.earned)} dropped into your Gullak</b>${icon('chevron-right')}</button>` : ''}
      ${over ? '' : alertCard()}
      ${over ? '<button class="btn wide noprint" id="again">Order these again</button>' : ''}
      <p class="fact">${icon('map-pin')}<span>${esc(o.address)}</span></p>
      <div class="row noprint">${shop.phone ? `<a class="btn plain" href="https://wa.me/91${esc(shop.phone)}?text=${encodeURIComponent('Hello, about order ' + o.id)}" target="_blank" rel="noopener">${icon('message-circle')}WhatsApp the shop</a>` : ''}<button class="btn plain" id="print">${icon('printer')}Print bill</button>${['unpaid', 'placed'].includes(o.status) ? '<button class="btn danger" id="cancel">Cancel order</button>' : ''}</div></div>
      <div class="stack"><section class="card">${o.items.map((i) => `<div class="line" style="--t:${tint(i)}"><span class="${pic(i)}">${thumb(i)}</span><span><b>${esc(i.name)}</b><br><span class="soft small">${esc(pack(i.size, i.unit))}</span></span><span class="soft">× ${i.qty}</span><b>${rs(i.qty * i.price)}</b></div>`).join('')}</section>
      <section class="card">${billHtml({ sub: o.subtotal, fee: o.delivery, off: o.discount, pot: o.gullak, total: o.total })}<p class="soft small" style="margin-top:8px">${o.payStatus === 'paid' ? 'Paid' : o.method === 'cod' && at >= 0 ? 'Pay the rider on delivery' : ''}</p></section></div></div></main>`);
    if (moving && !map) startMap(); else if (moving && rider) move(); else if (!moving && map) { map.remove?.(); map = rider = null; }
  };
  let lines = null, ridden = [], follow = true, near = null;
  const bounds = (ms) => map.fitBounds?.([[Math.min(o.lng, o.rider.lng), Math.min(o.lat, o.rider.lat)], [Math.max(o.lng, o.rider.lng), Math.max(o.lat, o.rider.lat)]], { padding: { top: 90, bottom: 60, left: 50, right: 50 }, maxZoom: 17, pitch: 45, duration: calm() ? 0 : ms });
  const drawWay = (at) => { if (!lines) return; const rest = road?.left?.rest; lines(rest ? [at, ...rest.slice(1)] : [at, [o.lng, o.lat]], ridden.length > 1 ? [...ridden, at] : null); };
  const move = () => {
    const was = rider.getLngLat(), far = kmBetween(was.lat, was.lng, o.rider.lat, o.rider.lng), now = Date.now(); if (far < 0.004) return;
    let pts = [[o.rider.lng, o.rider.lat]]; // on the known road the scooter follows every bend of it, not a straight line over the houses
    if (road?.line) { const a = ahead(road.line, was.lat, was.lng), b = ahead(road.line, o.rider.lat, o.rider.lng); if (a.off < .06 && b.off < .06 && b.at >= a.at) { pts = [...road.line.slice(a.at + 1, b.at + 1), b.rest[0]]; road.left = { ...b, mins: road.mins * b.km / Math.max(.05, road.km) }; } }
    const ms = far > 1.5 ? 1200 : Math.min(9000, Math.max(1500, now - fixAt)); fixAt = now; ridden = [...ridden, [was.lng, was.lat]].slice(-600); const passed = pts.slice(0, -1); setTimeout(() => { ridden = ridden.concat(passed); }, ms);
    drive(rider, pts, ms, drawWay); // takes as long as the update took to come, so it never stops and jumps
    if (follow && now - touched > 12000) bounds(1400);
  };
  const roadAhead = async () => { // asks for the road once, and again only if the rider takes another way
    if (o.status !== 'out' || !o.rider?.lat) { road = null; return; }
    if (road) { const l = ahead(road.line, o.rider.lat, o.rider.lng); road.left = { ...l, mins: road.mins * l.km / Math.max(0.05, road.km) }; if (l.off < 0.06) return; }
    if (Date.now() - asked < 6000) return; asked = Date.now();
    const r = await api(`/api/orders/${token}/road`).catch(() => null); if (!r?.line || location.hash !== here || !o.rider?.lat) return;
    const l = ahead(r.line, o.rider.lat, o.rider.lng); road = { ...r, left: { ...l, mins: r.mins * l.km / Math.max(0.05, r.km) } }; if (rider) { const p = rider.getLngLat(); drawWay([p.lng, p.lat]); if (!ridden.length && r.line.length > 1) { rider.face = heading(l.rest[0], l.rest[1] || r.line.at(-1)); rider.setRotation(rider.face); } } redraw();
  };
  const startMap = async () => {
    map = {}; const m = await makeMap($('.map'), o.rider.lat, o.rider.lng, 16); if (!m) return; map = m;
    const door = document.createElement('div'); door.className = 'doorpin'; door.innerHTML = `${icon('house')}<b>${esc(o.name?.split(' ')[0] || 'Home')}</b>`; new m.ml.Marker({ element: door, anchor: 'bottom' }).setLngLat([o.lng, o.lat]).addTo(m);
    if (shop.lat !== null) { const s = document.createElement('div'); s.className = 'shoppin'; s.innerHTML = icon('store'); new m.ml.Marker({ element: s }).setLngLat([shop.lng, shop.lat]).addTo(m); }
    rider = riderPin(m, o.rider.lat, o.rider.lng); fixAt = Date.now(); bounds(0);
    const back = document.createElement('button'); back.type = 'button'; back.className = 'recentre'; back.hidden = true; back.innerHTML = icon('locate-fixed') + 'Follow rider'; $('.map')?.append(back);
    back.onclick = () => { touched = 0; back.hidden = true; bounds(700); };
    ['dragstart', 'wheel', 'touchstart'].forEach((e) => m.on(e, () => { touched = Date.now(); back.hidden = false; }));
    m.on('load', () => { lines = roadLayer(m, 'r'); drawWay([o.rider.lng, o.rider.lat]); });
  };
  const load = async () => { const n = await api('/api/orders/' + token); if (location.hash !== here) return; if (o && n.status !== o.status) { navigator.vibrate?.(40); getNotes(); if (n.status === 'delivered') { fillKitchen(); if (user) api('/api/me').then(takeAccount).catch(() => {}); } } o = n; current = ['delivered', 'cancelled'].includes(o.status) ? null : { ...o, t: token }; redraw(); roadAhead().then(() => { if (road && location.hash === here) redraw(); }).catch(() => {}); };
  app.onclick = (e) => {
    if (location.hash !== here) return; const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.n) { const g = b.parentElement.dataset.rate, n = +b.dataset.n; given[g] = n; if (g === 'all') { for (const i of o.items) if (!own[i.product_id]) given[i.product_id] = n; } else own[g] = 1; redraw(); }
    else if (b.id === 'again') again(o); else if (b.id === 'print') print(); else if (b.id === 'notfresh') issueSheet(o, token, load); else if (b.id === 'pay') busy(b, () => pay(token, o.pay));
    else if (b.id === 'cancel') ask('Cancel this order?', o.payStatus === 'paid' ? 'Your money will be refunded by the shop.' : 'The vegetables go back to the shop.', 'Cancel order', true).then((y) => y && busy(b, async () => { await api(`/api/orders/${token}/cancel`, {}); await load(); }));
  };
  app.onsubmit = (e) => { if (e.target.id !== 'rate') return; e.preventDefault(); busy($('#sendrate'), async () => { await api(`/api/orders/${token}/rate`, { stars: given.all, review: e.target.review.value, items: o.items.map((i) => ({ id: i.product_id, stars: given[i.product_id] })) }); toast('Thank you for rating'); await load(); }); };
  stop = () => { app.onclick = app.onsubmit = null; };
  try { await load(); } catch (e) { if (location.hash === here) app.innerHTML = `<main class="page">${bar('Order')}${empty('thela', e.code === 404 ? 'Order not found' : 'Could not load this order', e.message, '#orders', 'My orders')}</main>`; return; }
  if (location.hash === here) { const end = live(`/api/orders/${token}/live`, () => load().catch(() => {})); stop = () => { end(); map?.remove?.(); app.onclick = app.onsubmit = null; }; }
}

/* ---------- updates: the bell ---------- */
let notes = store.get('notes', []), endFollow = null, following = '';
const unread = () => { const s = store.get('seen', 0); return notes.filter((n) => n.id > s).length; };
async function getNotes(say) {
  if (!mySubjects().orders.length && !plans.length && !favs.length) { notes = []; return; }
  const had = new Set(notes.map((n) => n.id)), r = await api('/api/notes', mySubjects()).catch(() => null); if (!r) return;
  const fresh = r.notes.filter((n) => !had.has(n.id)); if (JSON.stringify(r.notes) === JSON.stringify(notes)) return; notes = r.notes; store.set('notes', notes);
  if (say && fresh.length && location.hash !== fresh[0].link && location.hash !== '#news') { navigator.vibrate?.([40, 40, 40]); toast(fresh[0].title, ['See', () => go(fresh[0].link)], 'bell'); }
  drawNav(); if (atHome() || location.hash === '#news') redraw();
}
function followOrder() { // while an order is on its way, its news arrives on every page
  const t = current && location.hash !== '#o/' + current.t ? current.t : ''; if (t === following) return;
  endFollow?.(); endFollow = null; following = t; if (t) endFollow = live(`/api/orders/${t}/live`, () => { getNotes(true); findCurrent(); });
}
const alertCard = () => canAlert && Notification.permission !== 'denied' && !store.get('alerts', 0) && Date.now() - store.get('asklater', 0) > 3 * 864e5 ? `<section class="alertcard" data-key="ac"><i class="ncoin haldi">${icon('bell-ring')}</i><span class="grow"><b>Know when your order moves</b><br><span class="small">Packed, on the way, and rider at your gate. Works even when the app is closed.</span></span><span class="row flat"><button type="button" class="btn sm" data-alerts>Turn on alerts</button><button type="button" class="btn plain sm" data-later>Not now</button></span></section>` : '';
function newsPage() {
  const seen = store.get('seen', 0);
  redraw = () => paint(app, `<main class="page">${bar('Updates')}${alertCard()}${shop.notice ? `<section class="shopsays"><i class="ncoin haldi">${icon('store')}</i><span><b>${esc(shop.name)} says</b><br>${esc(shop.notice)}</span></section>` : ''}${notes.length ? noteList(notes, seen) : empty('ride', 'No updates yet', 'When you order, every step shows here: packed, on the way and delivered.', '#all', 'Start shopping')}
    ${store.get('alerts', 0) ? `<div class="row between"><span class="row flat soft">${icon('bell-ring')}Alerts are on</span><button class="btn plain sm" data-noalerts>Turn off</button></div>` : ''}</main>`);
  redraw(); getNotes().then(() => { store.set('seen', Math.max(0, ...notes.map((n) => n.id))); drawNav(); });
}

/* ---------- account ---------- */
let joining = false;
function accountPage() {
  const eye = (n, label, auto, extra = '') => `<label class="f">${label}${secret(n, `autocomplete="${auto}" required maxlength="200" ${extra}`)}</label>`;
  redraw = () => {
    if (user?.reset) app.innerHTML = `<main class="page">${bar('New password')}<form class="card stack" id="pwf"><p>The shop gave you a one-time code. Choose your own password now.</p>${eye('password', 'New password (8 or more characters)', 'new-password', 'minlength="8"')}<button class="btn">Save password</button></form></main>`;
    else if (user) app.innerHTML = `<main class="page">${bar('My account')}<section class="card row flat"><span class="avatar">${esc(user.name[0].toUpperCase())}</span><span><b style="font-size:20px">${esc(user.name)}</b><br><span class="soft">${esc(user.phone)}</span></span></section>
      <section class="card melist"><button data-go="#news">${icon('bell')}<span>Updates</span>${icon('chevron-right')}</button><button data-go="#orders">${icon('receipt-text')}<span>My orders</span>${icon('chevron-right')}</button><button data-places>${icon('map-pin')}<span>My addresses</span>${icon('chevron-right')}</button><button data-go="#saved">${icon('heart')}<span>Saved items</span>${icon('chevron-right')}</button>${potOn() ? `<button data-go="#gullak">${icon('piggy-bank')}<span>Gullak</span><b class="num green">${rs(pot.balance)}</b></button>` : ''}<button data-go="#hisaab">${icon('chart-column')}<span>Mera hisaab</span>${icon('chevron-right')}</button><button data-go="#rasoi">${icon('refrigerator')}<span>Meri Rasoi</span>${icon('chevron-right')}</button><button data-go="#weekly">${icon('calendar-sync')}<span>Weekly basket</span>${icon('chevron-right')}</button><button data-go="#map">${icon('map')}<span>Nanded map</span>${icon('chevron-right')}</button></section>
      ${langCard()}
      <details class="card"><summary>Change my name</summary><form class="stack" id="namef"><label class="f">Your name<input name="name" required minlength="2" maxlength="60" value="${esc(user.name)}"></label><button class="btn plain">Save name</button></form></details>
      <details class="card"><summary>${user.noPw ? 'Add a password' : 'Change password'}</summary><form class="stack" id="pwf">${user.noPw ? '' : eye('old', 'Current password', 'current-password')}${eye('password', 'New password (8 or more characters)', 'new-password', 'minlength="8"')}<button class="btn plain">Save password</button></form></details>
      <details class="card"><summary>Delete my account</summary><form class="stack" id="delf"><p class="small">Your login and saved addresses are deleted. The shop keeps the bills of past orders.</p>${user.noPw ? '' : eye('password', 'Your password', 'current-password')}<button class="btn danger">Delete account</button></form></details>
      <button class="btn plain wide" id="out">${icon('log-out')}Log out</button></main>`;
    else app.innerHTML = `<main class="page">${bar(joining ? 'Create account' : 'Log in')}<sabzi-art name="otp" class="meart2"></sabzi-art><ul class="perks">${[['receipt-text', 'All your orders'], ['map-pin', 'Saved addresses'], shop.gullakPct ? ['piggy-bank', `${shop.gullakPct}% back in Gullak`] : ['smartphone', 'On every phone']].map(([i, t]) => `<li>${icon(i)}${t}</li>`).join('')}</ul>
      ${code.on && !code.pw && !joining ? codeForm() : `<form class="card stack" id="inf">${joining ? '<label class="f">Your name<input name="name" autocomplete="name" required minlength="2" maxlength="60"></label>' : ''}<label class="f">Mobile number${tel(place()?.phone, 'autocomplete="username" required')}</label>${joining ? eye('password', 'Password (8 or more characters)', 'new-password', 'minlength="8"') : eye('password', 'Password', 'current-password')}<button class="btn">${joining ? 'Create account' : 'Log in'}</button></form>`}
      <section class="card melist"><button data-go="#saved">${icon('heart')}<span>Saved items</span>${icon('chevron-right')}</button><button data-places>${icon('map-pin')}<span>My addresses</span>${icon('chevron-right')}</button></section>${langCard()}${code.on && !code.pw && !joining ? '' : `<button class="btn plain wide" id="flip">${joining ? 'I already have an account' : 'Create a new account'}</button>`}${code.on && code.pw && !joining ? '<button class="btn plain wide" data-usecode>Log in with a code</button>' : ''}${joining || (code.on && !code.pw) ? '' : `<p class="soft small center">Forgot your password? ${shop.phone ? `<a href="https://wa.me/91${esc(shop.phone)}?text=${encodeURIComponent('Hello, I forgot my app password.')}" target="_blank" rel="noopener">Ask the shop for a new code</a>` : 'Ask the shop for a new code'}.</p>`}</main>`;
    const on = (id, fn) => { const f = $(id); if (f) f.onsubmit = (e) => { e.preventDefault(); busy($('.btn', f), () => fn(Object.fromEntries(new FormData(f)))); }; };
    const welcome = async (r) => { const had = store.get('orders', []); if (had.length || plans.length) r = await api('/api/me/claim', { orders: had, weekly: plans }); takeAccount(r); joining = false; reqId = null; toast(`Welcome, ${user.name}`); findCurrent(); if (user.reset) redraw(); else if (trail.length > 1) goBack(); else redraw(); drawNav(); };
    on('#inf', async (v) => welcome(await api(joining ? '/api/me/signup' : '/api/me/login', v)));
    if (!user) { codeReady(); codeWire(welcome); }
    on('#namef', async (v) => { takeAccount(await api('/api/me/profile', v)); toast('Name saved'); redraw(); drawNav(); });
    on('#pwf', async (v) => { takeAccount(await api('/api/me/profile', v)); toast('Password saved'); redraw(); });
    on('#delf', async (v) => { if (await ask('Delete your account?', 'This cannot be undone.', 'Delete', true)) { await api('/api/me/delete', v); forget(); toast('Account deleted'); } });
    if ($('#flip')) $('#flip').onclick = () => { joining = !joining; redraw(); };
    if ($('#out')) $('#out').onclick = async (e) => { const b = e.currentTarget; if (await ask('Log out?', 'Your orders and addresses are removed from this phone and come back when you log in.', 'Log out')) busy(b, async () => { await api('/api/me/logout', {}); forget(); }); };
  };
  const forget = () => { user = null; places = []; current = null; for (const [k, v] of [['user', null], ['places', []], ['orders', []], ['here', ''], ['me', null], ['weekly', []], ['weeklyData', []]]) store.set(k, v); plans = []; planData = []; setPot(); setStamps(0); setGali(null); spent = {}; usePot = false; for (const k of ['spent', 'saves']) store.set(k, {}); for (const k of ['monthBudget', 'parchi', 'trip']) localStorage.removeItem(k); for (const k of ['rasoi', 'rasoiUsed', 'rasoiSeen', 'galiDone']) store.set(k, []); home0 = []; used = []; redraw(); drawNav(); };
  redraw();
}

/* ---------- moving around ---------- */
const where = {}, trail = [location.hash || '#']; let shopAt = 0;
const goBack = () => { if (trail.length > 1) history.back(); else location.replace('#'); };
function go(h) {
  if (sheet.open) { shutSheet(); if ((location.hash || '#') === h) history.back(); else location.replace(h); return; }
  if ((location.hash || '#') === h) scrollTo({ top: 0, behavior: 'smooth' }); else location.hash = h;
}
function route() {
  $('#toast:has(button)')?.classList.remove('on'); // an Undo belongs to the page it was made on
  stop(); stop = () => {}; redraw = () => {}; const h = location.hash; app.innerHTML = ''; document.body.dataset.page = (h.slice(1).split('/')[0] || 'home');
  try { drawNav(); pages(h); } catch (e) { broken(e); }
}
function broken(e) { // never leave the customer with an empty page
  console.error(e);
  app.innerHTML = `<main class="page">${empty('thela', 'Something went wrong here', 'Your basket is safe. Try opening the page again.')}<button class="btn wide" id="re">Open again</button></main>`;
  $('#re').onclick = () => { try { localStorage.removeItem('shop'); } catch { /* private mode */ } location.replace('/'); location.reload(); };
}
function pages(h) {
  if (h === '#cart') cartPage(); else if (h === '#checkout') checkout(); else if (h === '#address') addressPage(); else if (h.startsWith('#address/')) addressPage(h.slice(9)); else if (h.startsWith('#map/')) mapPage(h.slice(5)); else if (h === '#orders') ordersPage(); else if (h === '#search') searchPage(); else if (h === '#dishes') dishesPage(); else if (h === '#calendar') calendarPage(); else if (h === '#menu') menuPage(); else if (/^#(dish|cook|compare|gyan)\b/.test(h)) { const [k, a = '', b = ''] = h.slice(1).split('/').map(decodeURIComponent); ({ dish: dishPage, cook: cookPage, compare: comparePage, gyan: gyanPage })[k](a, b); } else if (h === '#saved') savedPage(); else if (h === '#me') accountPage(); else if (h === '#news') newsPage(); else if (h === '#weekly') weeklyPage(); else if (h === '#map') mapPage(); else if (h === '#bhaav') bhaavPage(); else if (h === '#rasoi') kitchenPage(); else if (h === '#gullak') gullakPage(); else if (h === '#parchi') parchiPage(); else if (h === '#budget') budgetPage(); else if (h === '#gali') galiPage(); else if (h.startsWith('#gali/')) galiPage(h.slice(6).toUpperCase()); else if (h === '#hisaab') accountsPage(); else if (h === '#kyun') whyPage(); else if (h === '#all') listPage();
  else if (/^#(cat|col)\//.test(h)) listPage(h); else if (h.startsWith('#o/')) track(h.slice(3)); else home();
}
async function refresh() { // new prices and stock, without disturbing the page
  const n = fixShop(await api('/api/shop')); if (!(n.v >= 7)) return oldServer(); shopAt = Date.now();
  if (JSON.stringify(n) === JSON.stringify(shop)) return;
  shop = n; store.set('shop', n); document.title = shop.name; clean(); redraw(); drawNav();
}
addEventListener('hashchange', () => {
  const h = location.hash || '#', back = trail.at(-2) === h, tabs = ['#', '#all', '#rasoi', '#orders', '#weekly'], from = trail.at(-1);
  where[from] = lastY; if (back) trail.pop(); else trail.push(h);
  const dir = back ? 'back' : (tabs.includes(h) || /^#(cat|col)/.test(h)) && (tabs.includes(from) || /^#(cat|col)/.test(from)) ? 'tab' : 'on';
  const turn = () => { route(); scrollTo(0, back ? where[h] || 0 : 0); };
  if (h === '#search') turn(); else swap(turn, dir); // no animation while someone is typing
  if (Date.now() - shopAt > 30000) refresh().catch(() => {});
  if (h === '#') findCurrent(); if (gali && (h === '#cart' || h === '#checkout')) getGali().then(() => { if (location.hash === h) { redraw(); drawNav(); } }); followOrder();
});
let lastY = 0, settle; addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(() => { lastY = scrollY; }, 40); }, { passive: true });
history.scrollRestoration = 'manual';
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || !shop) return; const d = b.dataset;
  if (d.go !== undefined || 'back' in d) lastY = scrollY;
  if (d.go !== undefined) go(d.go); else if ('back' in d) goBack();
  else if (d.d) change(+d.id, +d.d, b); else if (d.open) itemSheet(+d.open); else if (d.dish) go('#dish/' + d.dish);
  else if ('places' in d) placeSheet(); else if (d.edit) { e.preventDefault(); go('#address/' + d.edit); } else if ('coupons' in d) couponSheet(); else if ('nocoupon' in d) { setCoupon(null); redraw(); drawNav(); }
  else if (d.code) { navigator.clipboard?.writeText(d.code).catch(() => {}); toast(`${d.code} copied. Use it in your basket.`); }
  else if (d.note) { const n = notes.find((x) => x.id === +d.note); if (n?.link) go(n.link); } else if ('alerts' in d) busy(b, async () => { await alertsStart('/api/push', mySubjects()); toast('Alerts are on. We will tell you about every order.', null, 'bell'); store.set('alerts', 1); redraw(); })
  ; else if ('noalerts' in d) busy(b, async () => { await alertsStop('/api/push'); store.set('alerts', 0); toast('Alerts are off', null, 'info'); redraw(); });
  else if ('tosum' in d) $('.wsum')?.scrollIntoView({ block: 'end', behavior: calm() ? 'auto' : 'smooth' });
  else if ('toweekly' in d) { wk = newBasket({ ...cart }); wk.from = 'cart'; go('#weekly'); }
  else if ('later' in d) { store.set('asklater', Date.now()); redraw(); }
  else if ('install' in d) { installer?.prompt(); installer = null; redraw(); }
  else if (d.fav) { const id = +d.fav, on = !favs.includes(id); favs = on ? [id, ...favs] : favs.filter((x) => x !== id); store.set('favs', favs); document.querySelectorAll(`[data-fav="${id}"]`).forEach((x) => x.setAttribute('aria-pressed', on)); if (location.hash === '#saved') redraw(); if (store.get('alerts', 0)) alertsStart('/api/push', mySubjects(), true).catch(() => {}); if (on) toast(`${title(P(id))} saved. We tell you when it gets cheaper.`, null, 'bell'); }
});
['focusin', 'input'].forEach((t) => topbar.addEventListener(t, (e) => { if (e.target.id === 'dq' && location.hash !== '#search' && shop) go('#search'); }));
document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !sheet.open) { e.preventDefault(); go('#search'); } });
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; if (atHome()) redraw(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - shopAt > 60000) { refresh().catch(() => {}); findCurrent(); getNotes(true); getPlans(); } });

function oldServer() { // new pages with an old server cannot work, so say what to do
  shop = null; topbar.innerHTML = nav.innerHTML = '';
  app.innerHTML = '<main class="page" style="padding-top:12vh"><h1>Restart the shop server</h1><p>The app was updated, but the old server is still running, so photos, icons and the map cannot load.</p><ol style="font-size:18px;line-height:1.9"><li>Close the old black server window.</li><li>In the <b>sabzi-app</b> folder, double click <b>start.bat</b>.</li><li>Press the button below.</li></ol><button class="btn" id="re">I have restarted it</button></main>';
  $('#re').onclick = () => location.reload();
}

/* ---------- start: show the last known shop at once, then bring fresh prices ---------- */
(async () => {
  shop = store.get('shop', null); shop = shop?.v >= 7 ? fixShop(shop) : null;
  if (shop) { document.title = shop.name; route(); }
  try { const first = !shop; if (first) { const n = fixShop(await api('/api/shop')); if (!(n.v >= 7)) return oldServer(); shop = n; shopAt = Date.now(); store.set('shop', shop); document.title = shop.name; clean(); route(); } else await refresh(); askLang(); findCurrent(); getNotes(true); getPlans(); fillKitchen().catch(() => {}); fillSpent().catch(() => {}); getGali().then(() => { if (gali) redraw(); }); if (store.get('alerts', 0)) alertsStart('/api/push', mySubjects(), true).catch(() => {}); api('/api/me').then((r) => { const was = JSON.stringify(user); takeAccount(r); if (was !== JSON.stringify(user)) { drawNav(); redraw(); } }).catch(() => {}); }
  catch (e) { if (!shop) { app.innerHTML = `<div class="empty" style="padding-top:20vh"><img src="/art/c-carrot.webp" alt=""><h2>We could not open the shop</h2><p>${esc(e.message)}</p><button class="btn" id="retry">Try again</button></div>`; $('#retry').onclick = () => location.reload(); } }
})();
