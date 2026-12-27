'use strict';
/* ---------- the weekly basket: the same basket on the same day, until the customer stops it ---------- */
let plans = store.get('weekly', []), planData = store.get('weeklyData', []), wk = null;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], SHORT = ['Ravi', 'Som', 'Mangal', 'Budh', 'Guru', 'Shukra', 'Shani'];
const mySubjects = () => ({ orders: store.get('orders', []), weekly: plans, favs });
const livePlans = () => planData.filter((p) => p.status !== 'ended');
const longDay = (d) => new Date(d + 'T12:00').toLocaleDateString(LOCALE(), { weekday: 'long', day: 'numeric', month: 'long' });
const slotWords = (s) => s.split('-').map(time12).join(' to ');
/* ready baskets, made only from what is in the shop today: item name and packs */
const SETS = [
  ['do', 'For two', 'Everyday sabzi for 1 to 2 people', 'Tomato 1, Onion 1, Potato 1, Okra 1, Green Chilli 1, Coriander 1, Lemon 1, Banana 1'],
  ['char', 'For a family of four', 'Sabzi, patta and masala for the week', 'Tomato 2, Onion 2, Potato 2, Okra 1, Brinjal 1, Cabbage 1, Carrot 1, Spinach 2, Coriander 1, Green Chilli 1, Ginger 1, Garlic 1, Lemon 1'],
  ['bada', 'For a big family', 'A full crate, with fruits', 'Tomato 3, Onion 3, Potato 3, Okra 2, Brinjal 2, Capsicum 2, Cabbage 1, Carrot 2, Spinach 2, Coriander 2, Green Chilli 2, Ginger 1, Garlic 1, Lemon 2, Banana 2, Apple 2'],
  ['fit', 'Salad and fruit', 'Light, fresh and mostly raw', 'Cucumber 2, Tomato 1, Carrot 1, Beetroot 1, Lemon 1, Apple 1, Banana 1, Pomegranate 1, Papaya 1'],
];
const setItems = (text) => Object.fromEntries(text.split(', ').map((t) => { const m = /^(.+) (\d+)$/.exec(t), p = shop.products.find((x) => x.name === m[1] && x.stock); return p && [p.id, Math.min(+m[2], p.stock)]; }).filter(Boolean));
const cost = (items) => Object.entries(items).reduce((a, [id, n]) => a + (P(id)?.price || 0) * n, 0);
function firstDay(day) { // the same rule as the server: the order is made at 8 PM the evening before
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1);
  while (d.getDay() !== day || d.getTime() - 4 * 36e5 <= Date.now()) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/* the basket picture fills with what you chose. Places are spread so nothing hides the last item */
const SPOTS = [[50, 43, 27], [31, 45, 26], [69, 45, 26], [16, 47, 23], [84, 47, 23], [41, 27, 30], [61, 28, 30], [23, 30, 28], [78, 31, 27], [50, 15, 29], [33, 14, 26], [67, 15, 26]];
function tokri(items) {
  const l = Object.keys(items).map(P).filter(Boolean), back = [...l.slice(0, SPOTS.length).entries()].sort((a, b) => SPOTS[a[0]][1] - SPOTS[b[0]][1]);
  return `<div class="tokri" role="img" aria-label="Your basket with ${l.length} kinds"><img class="tb" src="/art/tokri-back.webp" alt="">${back.map(([i, p]) => { const [x, y, w] = SPOTS[i], own = !p.img?.startsWith('p/'); return `<span class="tv ${own ? 'round' : ''}" data-key="tv${p.id}" style="left:${x}%;top:${y}%;width:${own ? w * 0.7 : w}%;--r:${(i * 37) % 17 - 8}deg">${p.img ? `<img src="${esc(cutout(p.img))}" alt="">` : `<b>${esc(p.emoji || p.name[0])}</b>`}</span>`; }).join('')}<img class="tf" src="/art/tokri-front.webp" alt="">${l.length ? `<span class="ttag">${l.length} kind${l.length === 1 ? '' : 's'}</span>` : ''}</div>`;
}
const wstep = (p) => { const n = wk.items[p.id] || 0; return `<div class="step">${n ? `<div class="qty"><button type="button" data-w="-1" data-wid="${p.id}" aria-label="One less ${esc(p.name)}">${icon('minus')}</button><span>${n}</span><button type="button" data-w="1" data-wid="${p.id}" aria-label="One more ${esc(p.name)}">${icon('plus')}</button></div>` : `<button type="button" class="add" data-w="1" data-wid="${p.id}" aria-label="Add ${esc(p.name)}">Add</button>`}</div>`; };

function planCard(p) {
  const l = p.items.map((i) => P(i.id)).filter(Boolean), paused = p.status === 'paused';
  return `<section class="plan ${paused ? 'paused' : ''}" data-key="pl${p.token}"><div class="ptop"><span class="pdate"><small>${new Date(p.next + 'T12:00').toLocaleDateString(LOCALE(), { month: 'short' })}</small><b>${+p.next.slice(8)}</b><small>${DAYS[p.day].slice(0, 3)}</small></span><span class="grow"><b class="pname">${paused ? 'Paused' : `Comes on ${esc(longDay(p.next))}`}</b><br><span>${esc(slotWords(p.slot))}, every ${p.every === 2 ? 'second ' : ''}${DAYS[p.day]}</span><br><span class="small cut">${esc(p.address)}</span></span></div>
    <div class="row between flat"><span class="minis">${l.slice(0, 5).map((x) => `<img src="${esc(photo(x.img))}" alt="${esc(x.name)}" style="--t:${tint(x)}">`).join('')}${l.length > 5 ? `<b class="soft">+${l.length - 5}</b>` : ''}</span><span class="right"><span class="soft small">about</span><br><span class="price">${rs(p.total)}</span></span></div>
    ${p.missing.length && !paused ? `<p class="note small">Low or sold out right now: ${esc(p.missing.join(', '))}. We send what is available and charge only for that.</p>` : ''}
    <div class="pacts">${paused ? `<button class="btn sm" data-plan="resume" data-t="${p.token}">${icon('play')}Start again</button>` : `<button class="btn plain sm" data-plan="skip" data-t="${p.token}">${icon('calendar-x')}Skip this one</button>`}<button class="btn plain sm" data-plan="change" data-t="${p.token}">${icon('pencil')}Change</button>${paused ? '' : `<button class="btn plain sm" data-plan="pause" data-t="${p.token}">${icon('pause')}Pause</button>`}<button class="btn danger sm" data-plan="stop" data-t="${p.token}">Stop</button></div></section>`;
}
async function getPlans() {
  if (!plans.length) { planData = []; store.set('weeklyData', []); return; }
  const got = await Promise.all(plans.map((t) => api('/api/weekly/' + t).catch((e) => e.code === 404 ? null : planData.find((p) => p.token === t))));
  const was = JSON.stringify(planData); planData = got.filter((p) => p && p.status !== 'ended'); plans = planData.map((p) => p.token); store.set('weekly', plans); store.set('weeklyData', planData);
  const made = planData.flatMap((p) => p.orders), had = store.get('orders', []), fresh = made.filter((t) => !had.includes(t));
  if (fresh.length) { store.set('orders', [...fresh, ...had].slice(0, 50)); findCurrent(); }
  if (was !== JSON.stringify(planData) && (atHome() || (location.hash === '#weekly' && !wk?.edit))) redraw();
}
const newBasket = (items = {}, old = null) => ({ items, day: old?.day ?? 0, slot: old?.slot && shop.times.includes(old.slot) ? old.slot : shop.times[0], every: old?.every || 1, note: old?.note || '', token: old?.token || '', edit: !!old, open: !!old || !!Object.keys(items).length });
function weeklyPage() {
  wk ||= newBasket(); let q = '';
  const top = () => `<header class="whero"><div class="wrap">${`<button class="icon" data-back aria-label="Go back">${icon('chevron-left')}</button>`}<div class="wtxt"><h1>Hafte ki tokri</h1><p>Your sabzi for the week, at your door on the day you choose. Skip, change or stop it any time.</p></div></div><img class="sky" src="/art/nanded.svg" alt=""></header>`;
  redraw = () => {
    const live = livePlans(), n = Object.keys(wk.items).length, sum = cost(wk.items), fee = !n || sum >= shop.freeAbove ? 0 : shop.fee, me = place(), far = farAway(me), short = shop.minOrder - sum, next = firstDay(wk.day), making = wk.open || !live.length;
    const pool = shop.products.filter((p) => !wk.items[p.id] && p.stock && `${p.name} ${p.hindi}`.toLowerCase().includes(q)), chosen = Object.keys(wk.items).map(P).filter(Boolean);
    const last = store.get('bought', []).map(P).filter((p) => p?.stock).slice(0, 14), now = lines();
    const say = !n ? 'Choose what goes in' : short > 0 ? `Add ${rs(short)} more` : !me ? 'Add your address' : wk.token ? 'Save changes' : 'Start my weekly basket', stop0 = !n || short > 0 || (me && far);
    paint(app, `<main class="weekly">${top()}<div class="wrap wbody">
      ${live.length && !wk.edit ? `<div class="plans">${live.map(planCard).join('')}</div>${making ? '' : live.length < 3 ? `<button class="open dash" id="wnew">${icon('plus')}<b class="grow">Make another weekly basket</b></button>` : ''}` : ''}
      ${making ? `<form id="wf" class="wcols"><div class="stack">
        ${wk.edit ? '<h2>Change your basket</h2>' : `<section class="card stack"><h2>Start with a ready basket</h2><div class="sets">${SETS.map(([k, t, d, l]) => { const it = setItems(l); return Object.keys(it).length < 3 ? '' : `<button type="button" class="set" data-set0="${k}" aria-pressed="${wk.from === k}"><span class="sfaces">${Object.keys(it).slice(0, 4).map((id) => `<span>${thumb(P(id))}</span>`).join('')}</span><b>${t}</b><span class="soft small">${d}</span><span class="price">${rs(cost(it))}</span></button>`; }).join('')}</div>${now.length || last.length ? `<div class="chips">${now.length ? `<button type="button" class="chip" data-set0="cart">${icon('shopping-basket')}Use my basket</button>` : ''}${last.length ? `<button type="button" class="chip" data-set0="last">${icon('history')}What I bought before</button>` : ''}</div>` : ''}</section>`}
        <section class="card stack"><h2>${n ? 'In your basket' : 'Or pick item by item'}</h2>${chosen.length ? `<div>${chosen.map((p) => `<div class="line" data-key="w${p.id}" style="--t:${tint(p)}"><span class="${pic(p)}">${thumb(p)}</span><span><b>${esc(title(p))}</b><br><span class="soft small">${esc(pack(p.size, p.unit))}</span></span>${wstep(p)}<b>${rs(p.price * wk.items[p.id])}</b></div>`).join('')}</div>` : ''}
          <label class="wfind">${icon('search')}<input type="search" id="wq" data-live placeholder="Add more sabzi or fruits" aria-label="Find an item to add" autocomplete="off"></label><div class="wpool">${pool.map((p) => `<button type="button" data-w="1" data-wid="${p.id}" data-key="wp${p.id}"><span>${thumb(p)}</span><b>${esc(title(p))}</b><small>${rs(p.price)}</small><i>${icon('plus')}</i></button>`).join('') || '<p class="soft">Nothing else matches.</p>'}</div></section>
        <section class="card stack"><h2>Which day?</h2><div class="days" role="radiogroup" aria-label="Day">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="radio" name="day" value="${d}" ${wk.day === d ? 'checked' : ''}><b>${DAYS[d].slice(0, 3)}</b><small>${SHORT[d]}</small></label>`).join('')}</div>
          <div class="pick slots">${shop.times.map((s) => `<label data-key="t${s}"><input type="radio" name="slot" value="${s}" ${wk.slot === s ? 'checked' : ''}>${esc(slotWords(s))}</label>`).join('')}</div><div class="seg" role="group" aria-label="How often">${[[1, 'Every week'], [2, 'Every second week']].map(([v, t]) => `<button type="button" data-every="${v}" aria-pressed="${wk.every === v}">${t}</button>`).join('')}</div></section>
        <section class="card stack"><h2>Where?</h2>${me ? `<button type="button" class="open" data-places>${icon(LABELS[me.label] || 'house')}<span class="grow"><b>${esc(me.label || 'Home')}</b><br><span class="small">${esc(me.address)}</span></span>${icon('chevron-right')}</button>${far ? `<p class="note">This address is too far. We deliver up to ${shop.radiusKm} km from the shop.</p>` : ''}` : `<button type="button" class="open dash" data-go="#address">${icon('map-pin')}<b class="grow">Add your delivery address</b>${icon('plus')}</button>`}<label class="f">Note for the rider (optional)<input name="note" maxlength="200" value="${esc(wk.note)}" placeholder="Blue gate, next to the temple"></label></section></div>
      <aside class="wside"><section class="card wsum">${tokri(wk.items)}<div class="sum"><span>${plural(Object.values(wk.items).reduce((a, x) => a + x, 0), 'pack')} at today's price</span><b class="num">${rs(sum)}</b></div><div class="sum"><span>Delivery</span><b class="num ${fee ? '' : 'green'}">${fee ? rs(fee) : 'Free'}</b></div><div class="sum total"><span>About, each time</span><span class="num">${rs(sum + fee)}</span></div>
        <ul class="wfacts"><li>${icon('calendar-days')}<span>First one on <b>${esc(longDay(next))}</b></span></li><li>${icon('banknote')}<span>Pay the rider when it comes, at that day's price</span></li><li>${icon('bell-ring')}<span>We remind you the day before. Skip or change until 8 PM.</span></li></ul><button class="btn wide" id="wsave" ${stop0 ? 'disabled' : ''}>${say}</button>${wk.edit ? '<button type="button" class="btn plain wide" id="wback">Keep it as it was</button>' : ''}</section></aside></form>` : ''}</div></main>`);
    drawNav();
  };
  redraw();
  const main = app; main.oninput = (e) => { if (location.hash !== '#weekly') return; if (e.target.id === 'wq') { q = e.target.value.trim().toLowerCase(); redraw(); } else if (e.target.name === 'day') { wk.day = +e.target.value; redraw(); } else if (e.target.name === 'slot') { wk.slot = e.target.value; redraw(); } else if (e.target.name === 'note') wk.note = e.target.value; };
  main.onclick = (e) => {
    if (location.hash !== '#weekly') return; const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.w) { const p = P(d.wid), n = (wk.items[p.id] || 0) + +d.w; if (n > p.stock) return toast(`Only ${p.stock} packs of ${title(p)} right now`, null, 'info'); if (n > 0) wk.items[p.id] = n; else delete wk.items[p.id]; wk.open = true; navigator.vibrate?.(8); redraw(); }
    else if (d.set0) { wk.items = d.set0 === 'cart' ? { ...cart } : d.set0 === 'last' ? Object.fromEntries(store.get('bought', []).map(P).filter((p) => p?.stock).slice(0, 14).map((p) => [p.id, 1])) : setItems(SETS.find((s) => s[0] === d.set0)[3]); wk.from = d.set0; wk.open = true; redraw(); }
    else if (d.every) { wk.every = +d.every; redraw(); } else if (b.id === 'wnew') { wk = newBasket(); wk.open = true; redraw(); } else if (b.id === 'wback') { wk = newBasket(); redraw(); scrollTo(0, 0); }
    else if (d.plan) planAct(b, d.plan, planData.find((p) => p.token === d.t));
  };
  main.onsubmit = (e) => {
    if (e.target.id !== 'wf') return; e.preventDefault(); const me = place(); if (!me) { location.hash = '#address'; return; }
    busy($('#wsave'), async () => {
      const body = { name: me.name, phone: me.phone, address: me.address, lat: me.lat, lng: me.lng, items: Object.entries(wk.items).map(([id, qty]) => ({ id: +id, qty })), day: wk.day, slot: wk.slot, every: wk.every, note: wk.note }, was = wk.token;
      const p = await api('/api/weekly' + (was ? '/' + was : ''), was ? { ...body, do: 'change' } : body);
      planData = was ? planData.map((x) => x.token === was ? p : x) : [p, ...planData]; plans = planData.map((x) => x.token); store.set('weekly', plans); store.set('weeklyData', planData); wk = newBasket();
      getNotes(); if (store.get('alerts', 0)) alertsStart('/api/push', mySubjects(), true).catch(() => {}); redraw(); scrollTo({ top: 0, behavior: 'smooth' }); toast(was ? 'Your weekly basket is changed' : `Done. The first basket comes on ${longDay(p.next)}`);
    });
  };
  stop = () => { main.oninput = main.onclick = main.onsubmit = null; }; getPlans();
}
async function planAct(b, act, p) {
  if (!p) return;
  if (act === 'change') { wk = newBasket(Object.fromEntries(p.items.filter((i) => P(i.id)).map((i) => [i.id, i.qty])), p); redraw(); scrollTo(0, 0); return; }
  if (act === 'stop' && !await ask('Stop this weekly basket?', 'No more baskets will come. An order that is already made still comes.', 'Stop it', true)) return;
  busy(b, async () => {
    const n = await api('/api/weekly/' + p.token, { do: act }); planData = planData.map((x) => x.token === p.token ? n : x).filter((x) => x.status !== 'ended'); plans = planData.map((x) => x.token); store.set('weekly', plans); store.set('weeklyData', planData); redraw();
    toast({ skip: `Skipped. The next one comes on ${longDay(n.next)}`, pause: 'Paused. Start it again whenever you like.', resume: `On again from ${longDay(n.next)}`, stop: 'Your weekly basket is stopped' }[act], null, act === 'resume' ? 'ok' : 'info');
  });
}
const weekCard = () => { const p = livePlans().find((x) => x.status === 'on'); return `<button class="weekcard" data-go="#weekly"><span class="wtext">${p ? `<span class="big">Next tokri: ${esc(longDay(p.next).split(',')[0])}</span><span class="bsub">${esc(longDay(p.next).split(',').slice(1).join(',').trim() || slotWords(p.slot))}, about ${rs(p.total)}</span><span class="bbtn">Skip or change</span>` : '<span class="big">Hafte ki tokri</span><span class="bsub">Same day every week, without ordering again</span><span class="bbtn">Make my basket</span>'}</span><img src="/art/tokri.webp" alt="" width="720" height="624" loading="lazy"></button>`; };
