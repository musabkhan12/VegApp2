/* The kitchen side of the shop: calendar, dishes, recipes, cook along, compare, menu for the week and sabzi gyan. Data is in recipes.js and calendar.js. */
const recipe = (id) => RECIPES.find((r) => r.id === id), byName = (n) => shop.products.find((p) => p.name === n), RUPEE = (n) => rs(Math.round(n)), COLD = ['koshimbir', 'kachumber', 'fruit-chaat', 'mango-lassi'];
let serv = Math.min(12, Math.max(1, +store.get('serv', 4) || 4)), meal = 'all', homeHas = new Set(store.get('homehas', [])), calMonth = null, calPick = null;
const MEAL = { b: 'Breakfast', l: 'Lunch', s: 'Snack', d: 'Dinner' }, LEVEL = ['', 'Easy', 'Medium', 'Needs time'];
const seasonOf = (iso) => { const m = +iso.slice(5, 7); return m >= 11 || m <= 2 ? 'w' : m <= 5 ? 's' : 'r'; }, SEASON = { w: 'winter', s: 'summer', r: 'the rains' };
const amount = (a, u) => u === 'bunch' && a <= 0.5 ? 'half a bunch' : u === 'kg' ? (a < 1 ? `${Math.max(5, Math.round(a * 200) * 5)} g` : `${+a.toFixed(2)} kg`) : `${+(Math.round(a * 2) / 2 || 0.5)} ${u}${u === 'bunch' && a > 1 ? 'es' : u === 'piece' && a > 1 ? 's' : ''}`;
/* what a dish needs from the shop: amount for this many people, packs to buy and the cost of what is really used */
function needOf(r, people = serv) {
  return r.need.map((x) => { const p = byName(x.n), a = x.a * people / 4, same = p && p.unit === x.u; return { ...x, a, p, packs: p ? Math.max(1, same ? Math.ceil(a / p.size - 0.02) : 1) : 0, cost: p ? p.price * (same ? a / p.size : 1) : 0 }; });
}
const DISH_PIC = Object.fromEntries(RECIPES.map((r) => [r.name, r.pic]));
const dishes = () => RECIPES.map((r) => { const have = r.need.map((x) => byName(x.n)).filter((p) => p?.stock), main = byName(r.need[0].n); return { id: r.id, r, name: r.name, have, missing: r.need.length - have.length, ok: !!main?.stock }; }).filter((d) => d.ok && (!d.missing || (d.missing === 1 && d.have.length > 2)));
const perHead = (r) => needOf(r, 4).reduce((a, x) => a + x.cost, 0) / 4;
const inBasket = (d) => d.have.every((p) => cart[p.id]);
const dishTag = (r) => r.tag.includes('v') ? 'Fine for upvas' : r.tag.includes('n') ? 'No onion, no garlic' : r.min <= 20 ? 'Quick' : '';
const dishCard = (d, note = '') => `<button class="dish" data-key="d-${d.id}" data-go="#dish/${d.id}"><span class="dpic"><img src="/photos/${d.r.pic}.webp" alt="" loading="lazy" decoding="async"><span class="dmin">${icon('timer')}${d.r.min} min</span></span><span class="txt">${note ? `<small class="dnote">${esc(note)}</small>` : ''}<h3>${esc(d.name)}</h3><span class="dsub">${LEVEL[d.r.hard]}, about ${RUPEE(perHead(d.r))} a person</span>${dishTag(d.r) ? `<span class="dtag">${dishTag(d.r)}</span>` : ''}</span></button>`;
const addPacks = (l) => { let n = 0; for (const { p, packs } of l) { const want = Math.min(packs, p.stock), now = cart[p.id] || 0; if (want > now) { change(p.id, want - now); n++; } } return n; };

/* ---------- which dish on which day ---------- */
const calDays = () => allDays(shop.days), today0 = () => isoOf(Date.now());
const spin = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 10;
function ranked(iso, m = '') { // festival first, then season, then a new order every day
  const ev = onDay(calDays(), iso), fast = ev.some((e) => e.k === 'vrat' && !e.long), sea = seasonOf(iso);
  return dishes().map((d) => { let s = spin(iso + d.id), why = ''; ev.forEach((e) => { const i = e.do.indexOf(d.id); if (i >= 0) { s += (e.long ? 34 : 90) - i * 6; why ||= e.n; } });
    if (fast) s += d.r.tag.includes('v') ? 60 : -40; if (d.r.sea.includes(sea)) { s += 14; if (d.r.sea.length < 3) why ||= `Good in ${SEASON[sea]}`; } if (m) s += d.r.meal.includes(m) ? 200 : -200; return { ...d, s, why }; }).sort((a, b) => b.s - a.s);
}
function dayMeals(iso) { const used = new Set(); return ['b', 'l', 'd'].map((m) => { const d = ranked(iso, m).find((x) => x.r.meal.includes(m) && !used.has(x.id)); if (d) used.add(d.id); return d && { ...d, m }; }).filter(Boolean); }
const calNotice = () => { const t = today0(), l = calDays(), now = onDay(l, t)[0], soon = nextDays(l, t, 5); return [...soon.slice(0, 2), ...(now ? [now] : [])].map((e) => sayDay(e, t)); };
const buyList = (e) => e.buy.map(byName).filter((p) => p?.stock);

/* ---------- the tear-off calendar ---------- */
const leaf = (iso) => { const d = dateOf(iso), p = panchang(iso), e = onDay(calDays(), iso)[0]; return `<div class="calleaf ${d.getDay() === 0 || e?.k === 'utsav' ? 'red' : ''}"><i class="clip" aria-hidden="true"></i><span class="cl-m">${d.toLocaleDateString(LOCALE(), { month: 'long', year: 'numeric' })}</span><b class="cl-d">${d.getDate()}</b><span class="cl-w"><b>${d.toLocaleDateString(LOCALE(), { weekday: 'long' })}</b><span lang="mr">${d.toLocaleDateString('mr-IN', { weekday: 'long' })}</span></span>${p ? `<span class="cl-t">${p.maas}, ${p.half === 'Shukla' || p.t === 15 ? 'Shukla' : 'Krishna'} ${p.name}</span>` : ''}</div>`; };
function calHome() {
  const now = today0(), late = new Date().getHours() >= 15, iso = late ? dayAdd(now, 1) : now, l = calDays(), ev = onDay(l, now)[0], next = nextDays(l, now, 21).slice(0, 4), meals = dayMeals(iso), star = [...nextDays(l, now, 5), ...(ev ? [ev] : [])].find((e) => buyList(e).length);
  return `<section class="panna" data-key="panna"><button class="leafbtn" data-go="#calendar" aria-label="Open the calendar">${leaf(now)}</button>
    <div class="pday"><h2>${ev ? esc(ev.n) : 'Aaj ka panna'}</h2><p>${esc(ev ? ev.t : star ? `${star.n} is ${whenText(star.d, now)}. ${star.t}` : `Sabzi that is good in ${SEASON[seasonOf(now)]}, and what to cook with it.`)}</p>
      ${star ? `<button class="btn" data-buyday="${esc(star.key)}">${icon('shopping-basket')}Get the ${esc(star.n)} sabzi, ${RUPEE(buyList(star).reduce((a, p) => a + p.price, 0))}</button>` : ''}
      <ul class="pnext">${next.map((e) => `<li><button data-caldate="${e.d}"><b>${dateOf(e.d).getDate()}</b><span>${dateOf(e.d).toLocaleDateString(LOCALE(), { month: 'short' })}</span><em>${esc(e.n)}</em></button></li>`).join('')}</ul></div>
    ${meals.length ? `<div class="pcook"><div class="head"><h3>${late ? 'Kal' : 'Aaj'} kya banayein?</h3><button data-go="#dishes">All ${dishes().length} dishes ${icon('chevron-right')}</button></div><div class="pmeals">${meals.map((d) => dishCard(d, MEAL[d.m])).join('')}</div></div>` : ''}</section>`;
}
function calendarPage() {
  const now = today0(); calPick ||= now; calMonth ||= calPick.slice(0, 7);
  redraw = () => {
    const l = calDays(), first = dateOf(calMonth + '-01'), lead = first.getDay(), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), ev = onDay(l, calPick), cook = ranked(calPick).slice(0, 4), can = (k) => { const d = new Date(first.getFullYear(), first.getMonth() + k, 1), m = isoOf(d).slice(0, 7); return m >= now.slice(0, 7) && m <= CAL_TO.slice(0, 7) ? m : ''; };
    const cells = [...Array(lead).fill('<span></span>'), ...Array.from({ length: n }, (_, i) => { const iso = `${calMonth}-${String(i + 1).padStart(2, '0')}`, e = onDay(l, iso), m = e.find((x) => !x.long), p = panchang(iso); return `<button data-calday="${iso}" class="${iso < now ? 'past' : ''} ${(lead + i) % 7 === 0 ? 'sun' : ''} ${m ? 'k-' + m.k : e.length ? 'k-long' : ''} ${iso === now ? 'now' : ''}" aria-pressed="${iso === calPick}" aria-label="${dateOf(iso).toLocaleDateString(LOCALE(), { day: 'numeric', month: 'long' })}${m ? ', ' + esc(m.n) : ''}"><b>${i + 1}</b><small>${p ? (p.t === 15 ? '○' : p.t === 30 ? '●' : (p.t - 1) % 15 + 1) : ''}</small><em>${m ? esc(m.n.split(/,| and /)[0]) : ''}</em></button>`; })];
    paint(app, `<main class="page wide2 calpage">${bar('Sabzi calendar')}<div class="calgrid"><section class="calsheet"><div class="calhead"><button class="icon" data-calmonth="${can(-1)}" ${can(-1) ? '' : 'disabled'} aria-label="Month before">${icon('chevron-left')}</button><h2>${first.toLocaleDateString(LOCALE(), { month: 'long', year: 'numeric' })}</h2><button class="icon" data-calmonth="${can(1)}" ${can(1) ? '' : 'disabled'} aria-label="Next month">${icon('chevron-right')}</button></div>
      <div class="calweek" aria-hidden="true">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((x) => `<span>${x}</span>`).join('')}</div><div class="calcells">${cells.join('')}</div>
      <p class="calkey"><span class="k-utsav">Festival</span><span class="k-vrat">Upvas</span><span class="k-din">Special day</span></p><p class="small soft">Small numbers are the tithi at sunrise in Nanded. Festival dates can differ by a day between calendars, and Eid depends on the moon.</p></section>
      <section class="calside" data-key="side">${leaf(calPick)}${ev.length ? ev.map((e) => `<article class="calev" data-key="${esc(e.key)}"><h2>${esc(e.n)}</h2>${e.h ? `<p class="hi" lang="mr">${esc(e.h)}</p>` : ''}<p>${esc(e.t)}</p>${buyList(e).length ? `<div class="buyrow">${buyList(e).map((p) => `<button data-open="${p.id}">${thumb(p)}<span>${esc(title(p))}</span></button>`).join('')}</div><button class="btn" data-buyday="${esc(e.key)}">${icon('shopping-basket')}Add all, ${RUPEE(buyList(e).reduce((a, p) => a + p.price, 0))}</button>` : ''}</article>`).join('') : `<article class="calev"><h2>A normal, good day</h2><p>Nothing special on the calendar. Cook what is fresh in ${SEASON[seasonOf(calPick)]}.</p></article>`}</section></div>
      ${cook.length ? `<section class="sec"><div class="head"><h2>Good to cook that day</h2>${more('#dishes')}</div><div class="dishes">${cook.map((d) => dishCard(d, d.why)).join('')}</div></section>` : ''}</main>`);
  };
  redraw();
}

/* ---------- all dishes ---------- */
const FILTERS = [['all', 'For today'], ['b', 'Breakfast'], ['l', 'Lunch'], ['s', 'Snack'], ['d', 'Dinner'], ['v', 'Upvas'], ['n', 'No onion, garlic'], ['q', 'Under 25 min'], ['t', 'Tiffin'], ['x', 'Light']];
function dishesPage() {
  redraw = () => {
    const now = today0(), f = (d) => meal === 'all' ? true : 'blsd'.includes(meal) ? d.r.meal.includes(meal) : meal === 'q' ? d.r.min <= 25 : d.r.tag.includes(meal === 'x' ? 'l' : meal), l = ranked(now).filter(f), top = l[0];
    paint(app, `<main class="wrap stack dishpage">${bar('Aaj kya banayein?')}<div class="cats filt">${FILTERS.map(([k, t]) => `<button class="chip ${meal === k ? 'on' : ''}" data-meal="${k}" aria-pressed="${meal === k}">${t}</button>`).join('')}</div>
      ${top ? `<button class="dtop" data-go="#dish/${top.id}" data-key="top"><img src="/photos/${top.r.pic}.webp" alt=""><span class="dtxt"><small>${esc(top.why || 'Pick of the day')}</small><span class="big">${esc(top.name)}</span><span>${esc(top.r.why)}</span><span class="dfacts">${icon('timer')}${top.r.min} min <i></i>${icon('wallet')}About ${RUPEE(perHead(top.r))} a person</span></span></button>` : ''}
      <div class="dtools"><button class="open" data-go="#menu">${icon('calendar-days')}<span class="grow"><b>Menu for the week</b><br><span class="small soft">Seven dinners, one basket</span></span>${icon('chevron-right')}</button><button class="open" data-go="#compare">${icon('scale')}<span class="grow"><b>Compare two dishes</b><br><span class="small soft">Time, cost and work</span></span>${icon('chevron-right')}</button><button class="open" data-go="#gyan">${icon('leaf')}<span class="grow"><b>Sabzi gyan</b><br><span class="small soft">How to pick, cut and keep</span></span>${icon('chevron-right')}</button></div>
      <div class="dishes">${l.slice(1).map((d) => dishCard(d, meal === 'all' ? d.why : '')).join('')}</div>${l.length ? '' : '<p class="empty">Nothing here right now. Try another filter.</p>'}</main>`);
  };
  redraw();
}

/* ---------- one recipe ---------- */
function shareRecipe(r) { const l = needOf(r).map((x) => `${x.p ? title(x.p) : x.n}: ${amount(x.a, x.u)}`).join('\n'); return `https://wa.me/?text=${encodeURIComponent(`${r.name} for ${serv}\n\n${l}\n\nAt home: ${r.home.join(', ')}\n\n${location.origin}/#dish/${r.id}`)}`; }
function dishPage(id) {
  const r = recipe(id); if (!r) return dishesPage();
  redraw = () => {
    const l = needOf(r), buy = l.filter((x) => x.p?.stock && !homeHas.has(x.n) && (cart[x.p.id] || 0) < Math.min(x.packs, x.p.stock)), total = buy.reduce((a, x) => a + x.p.price * (x.packs - (cart[x.p.id] || 0)), 0), ready = l.every((x) => homeHas.has(x.n) || (x.p && cart[x.p.id]) || !x.p?.stock), like = ranked(today0()).filter((d) => d.id !== id && d.r.meal.split('').some((m) => r.meal.includes(m))).slice(0, 6), other = like[0];
    const addBtn = ready && !buy.length ? `<button class="btn" data-key="incart" data-go="#cart">${icon('check')}In your basket</button>` : `<button class="btn" data-key="adddish" data-adddish="${id}" ${buy.length ? '' : 'disabled'}>Add ${plural(buy.length, 'item')}, ${RUPEE(total)}</button>`;
    paint(app, `<main class="recipe" data-key="r-${id}"><section class="rhead"><div class="wrap rheadin"><button class="icon round rback" data-back aria-label="Go back">${icon('chevron-left')}</button><figure><img src="/photos/${r.pic}.webp" alt="${esc(r.pic.startsWith('d-') ? r.name : 'Fresh ' + r.need[0].n.toLowerCase())}"></figure><div class="rtitle"><h1>${esc(r.name)}</h1><p>${esc(r.why)}</p><ul class="rfacts"><li>${icon('timer')}<b>${r.min} min</b></li><li>${icon('chef-hat')}<b>${LEVEL[r.hard]}</b></li><li>${icon('wallet')}<b>About ${RUPEE(perHead(r))}</b> a person</li><li>${icon('utensils')}<b>${r.meal.split('').map((m) => MEAL[m]).join(', ')}</b></li></ul>${dishTag(r) ? `<span class="dtag">${dishTag(r)}</span>` : ''}</div></div></section>
      <div class="wrap rcols"><div class="rmain"><section class="rstage">${stageHtml(r)}</section>
        <section class="rsteps"><div class="head"><h2>Method</h2><button class="btn" data-go="#cook/${id}">${icon('play')}Cook with me</button></div><ol>${r.steps.map((s) => `<li><span class="rmin">${s.m} min</span><b>${esc(s.t)}</b><p>${esc(s.text)}</p></li>`).join('')}</ol><p class="rtip"><b>Kitchen tip</b> ${esc(r.tip)}</p><p class="soft">Serve with ${esc(r.with.charAt(0).toLowerCase() + r.with.slice(1))}.</p></section></div>
      <aside class="rside"><section class="rlist"><div class="rserv"><h2>Sabzi list</h2><span class="servs" role="group" aria-label="People"><button class="icon" data-serv="-1" aria-label="One person less" ${serv < 2 ? 'disabled' : ''}>${icon('minus')}</button><b>${serv}</b><button class="icon" data-serv="1" aria-label="One person more" ${serv > 11 ? 'disabled' : ''}>${icon('plus')}</button></span></div><p class="small soft">For ${plural(serv, 'person').replace('persons', 'people')}. Untick what you have at home.</p>
        ${l.map((x) => `<label class="rneed ${homeHas.has(x.n) ? 'has' : ''}" data-key="n-${esc(x.n)}"><input type="checkbox" data-has="${esc(x.n)}" ${homeHas.has(x.n) ? '' : 'checked'}>${x.p ? thumb(x.p) : '<span></span>'}<span class="grow"><b>${esc(x.p ? title(x.p) : x.n)}</b> ${amount(x.a, x.u)}<br><small>${esc(x.how)}</small></span><span class="rbuy">${!x.p?.stock ? '<small class="red">Sold out</small>' : homeHas.has(x.n) ? '<small>At home</small>' : `<b>${rs(x.p.price * x.packs)}</b><small>${x.packs > 1 ? x.packs + ' × ' : ''}${esc(pack(x.p.size, x.p.unit))}</small>`}</span></label>`).join('')}
        <div class="radd">${addBtn}</div><h3>From your kitchen</h3><ul class="rhome">${r.home.map((h) => `<li>${esc(h)}</li>`).join('')}</ul></section>
        <div class="rmore"><a class="open" href="${esc(shareRecipe(r))}" target="_blank" rel="noopener">${icon('share-2')}<span class="grow"><b>Send the list on WhatsApp</b></span></a>${other ? `<button class="open" data-go="#compare/${id}/${other.id}">${icon('scale')}<span class="grow"><b>Compare with ${esc(other.name)}</b></span>${icon('chevron-right')}</button>` : ''}</div></aside></div>
      <div class="wrap"><section class="sec"><h2>What is good in it</h2><div class="gyrow">${l.filter((x) => x.p && GYAN[x.n]).slice(0, 4).map((x) => `<button class="gy" data-go="#gyan/${encodeURIComponent(x.n)}">${thumb(x.p)}<span><b>${esc(title(x.p))}</b>${esc(GYAN[x.n][0])}</span></button>`).join('')}</div></section>
      ${like.length ? `<section class="sec"><h2>Or make this</h2><div class="rail">${like.map((d) => dishCard(d)).join('')}</div></section>` : ''}</div>
      <div class="rfoot"><span><b>${RUPEE(total)}</b><small>for ${serv}</small></span>${addBtn}</div></main>`);
    watchStage();
  };
  redraw();
}

/* ---------- cook along: one big step at a time, with timers ---------- */
const bakes = new Map(); let tick = 0;
function ding() { try { const c = new AudioContext(); [0, 0.25, 0.5].forEach((t, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = [660, 880, 1100][i]; g.gain.setValueAtTime(0.0001, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, c.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.5); o.connect(g).connect(c.destination); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.55); }); setTimeout(() => c.close(), 1500); } catch { /* no sound here */ } navigator.vibrate?.([200, 100, 200]); }
function runBakes() { // timers go on even when you look at another page
  clearInterval(tick); if (!bakes.size) return;
  tick = setInterval(() => { for (const [k, b] of bakes) { const left = Math.ceil((b.end - Date.now()) / 1000); if (left <= 0) { bakes.delete(k); ding(); toast(`${b.t}: time is up`, null, 'bell'); if (location.hash.startsWith('#cook/')) redraw(); } } const el = $('#cktime'), b = el && bakes.get(el.dataset.k); if (b) el.textContent = mmss(b.end - Date.now()); if (!bakes.size) clearInterval(tick); }, 500);
}
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function cookPage(id) {
  const r = recipe(id); if (!r) return dishesPage();
  let i = 0, wake = null; const hold = async () => { try { wake = await navigator.wakeLock?.request('screen'); } catch { /* the screen may sleep */ } }, back = () => { if (!document.hidden) hold(); }; hold(); document.addEventListener('visibilitychange', back);
  const say = (t) => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(T(t)); u.lang = LOCALE(); u.rate = 0.92; speechSynthesis.speak(u); };
  redraw = () => {
    const s = r.steps[i], k = id + i, b = bakes.get(k), end = i === r.steps.length;
    paint(app, `<main class="cookalong"><header><button class="icon round" data-back aria-label="Stop cooking">${icon('x')}</button><b>${esc(r.name)}</b><span>${end ? 'Ready' : `Step ${i + 1} of ${r.steps.length}`}</span></header><div class="ckbar">${r.steps.map((_, n) => `<i class="${n < i ? 'done' : n === i ? 'on' : ''}"></i>`).join('')}</div>
      ${end ? `<section class="ckstep ckend" data-key="end"><img src="/photos/${r.pic}.webp" alt=""><h1>Khana taiyaar!</h1><p>Serve ${esc(r.name)} with ${esc(r.with.charAt(0).toLowerCase() + r.with.slice(1))}.</p><button class="btn haldi" data-go="#dishes">Plan the next one</button></section>` : `<section class="ckstep" data-key="s${i}"><h1>${esc(s.t)}</h1><p>${esc(s.text)}</p><div class="cktimer">${b ? `<b id="cktime" data-keep data-key="t${k}" data-k="${k}">${mmss(b.end - Date.now())}</b><button class="btn plain" data-ck="stop">Stop timer</button>` : `<button class="btn haldi" data-ck="time">${icon('timer')}Start ${s.m} min timer</button>`}${'speechSynthesis' in window ? `<button class="btn plain" data-ck="say">${icon('mic')}Read it to me</button>` : ''}</div>${i === r.steps.length - 1 ? `<p class="cktip">${esc(r.tip)}</p>` : ''}</section>`}
      <footer><button class="btn plain" data-ck="prev" ${i ? '' : 'disabled'}>${icon('arrow-left')}Back</button>${end ? '' : `<button class="btn haldi" data-ck="next">${i === r.steps.length - 1 ? 'Done' : 'Next step'}${icon('arrow-right')}</button>`}</footer></main>`);
  };
  const act = (e) => { const x = e.target.closest?.('[data-ck]')?.dataset.ck || ({ ArrowRight: 'next', ArrowLeft: 'prev' })[e.key]; if (!x) return; if (x === 'next') i = Math.min(r.steps.length, i + 1); else if (x === 'prev') i = Math.max(0, i - 1); else if (x === 'time') { bakes.set(id + i, { end: Date.now() + r.steps[i].m * 60000, t: `${r.name}, ${r.steps[i].t.toLowerCase()}` }); runBakes(); } else if (x === 'stop') bakes.delete(id + i); else if (x === 'say') say(`${r.steps[i].t}. ${r.steps[i].text}`); redraw(); };
  app.addEventListener('click', act); document.addEventListener('keydown', act);
  stop = () => { app.removeEventListener('click', act); document.removeEventListener('keydown', act); document.removeEventListener('visibilitychange', back); wake?.release().catch(() => {}); if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  redraw();
}

/* ---------- compare two dishes ---------- */
function comparePage(a, b) {
  const all = dishes(); if (!all.length) return dishesPage();
  let x = recipe(a) || ranked(today0())[0].r, y = recipe(b) && b !== x.id ? recipe(b) : (ranked(today0()).find((d) => d.id !== x.id) || all[0]).r;
  redraw = () => {
    const pick = (v, n) => `<select class="field" data-cmp="${n}" aria-label="Dish ${n + 1}">${RECIPES.filter((r) => all.some((d) => d.id === r.id) || r === v).map((r) => `<option value="${r.id}" ${r === v ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>`, cx = perHead(x), cy = perHead(y), win = (p, q, t) => p < q ? `<em>${t}</em>` : '', kinds = (r) => r.need.length;
    const good = (r) => r.need.slice(0, 3).filter((n) => GYAN[n.n]).map((n) => `<b>${esc(byName(n.n) ? title(byName(n.n)) : n.n)}</b> ${esc(GYAN[n.n][0].charAt(0).toLowerCase() + GYAN[n.n][0].slice(1))}`).join('<br>');
    const rows = [['Time', `${x.min} min${win(x.min, y.min, 'Quicker')}`, `${y.min} min${win(y.min, x.min, 'Quicker')}`], ['Sabzi cost, one person', `${RUPEE(cx)}${win(Math.round(cx), Math.round(cy), 'Cheaper')}`, `${RUPEE(cy)}${win(Math.round(cy), Math.round(cx), 'Cheaper')}`], ['Work', `${LEVEL[x.hard]}${win(x.hard, y.hard, 'Less work')}`, `${LEVEL[y.hard]}${win(y.hard, x.hard, 'Less work')}`], ['Kinds of sabzi', `${kinds(x)}${win(kinds(y), kinds(x), 'More variety')}`, `${kinds(y)}${win(kinds(x), kinds(y), 'More variety')}`], ['Best for', x.meal.split('').map((m) => MEAL[m]).join(', '), y.meal.split('').map((m) => MEAL[m]).join(', ')], ['Good to know', dishTag(x) || (x.tag.includes('f') ? 'Deep fried' : 'Has onion or garlic'), dishTag(y) || (y.tag.includes('f') ? 'Deep fried' : 'Has onion or garlic')], ['What is in it', good(x), good(y)], ['Eat with', esc(x.with), esc(y.with)]];
    paint(app, `<main class="page wide2 cmppage">${bar('Which one today?')}<div class="cmp"><div class="cmphead"><span></span>${[x, y].map((r, n) => `<div><img src="/photos/${r.pic}.webp" alt="">${pick(r, n)}</div>`).join('')}</div>${rows.map(([t, p, q]) => `<div class="cmprow"><span>${t}</span><div>${p}</div><div>${q}</div></div>`).join('')}<div class="cmprow cmpgo"><span></span>${[x, y].map((r) => `<div><button class="btn" data-go="#dish/${r.id}">Make this</button></div>`).join('')}</div></div></main>`);
    app.querySelectorAll('[data-cmp]').forEach((s) => { s.onchange = () => { if (s.dataset.cmp === '0') { const o = x; x = recipe(s.value); if (x === y) y = o; } else { const o = y; y = recipe(s.value); if (x === y) x = o; } redraw(); }; });
  };
  redraw();
}

/* ---------- a menu for seven days, and one basket for it ---------- */
const weekDish = (iso) => { const fast = onDay(calDays(), iso).some((e) => e.k === 'vrat' && !e.long); return ranked(iso).filter((d) => fast && d.r.tag.includes('v') ? !/lassi|chaat/.test(d.id) : /[ld]/.test(d.r.meal) && !d.r.tag.includes('l')); };
function menuPage() {
  let m = store.get('menu', null); const start = dayAdd(today0(), 1);
  const fill = () => { const used = new Set(), prev = m, late = Array.from({ length: 7 }, (_, i) => { const iso = dayAdd(start, i); return onDay(calDays(), iso).some((e) => !e.long) ? [iso, weekDish(iso)[0]?.id] : null; }).filter(Boolean), kept = new Map(late); m = { from: start, days: Array.from({ length: 7 }, (_, i) => { const iso = dayAdd(start, i), old = prev?.days.find((d) => d.d === iso); if (old && recipe(old.id)) { used.add(old.id); return old; } const l = weekDish(iso), d = l.find((q) => !used.has(q.id) && (kept.get(iso) === q.id || ![...kept.values()].includes(q.id))) || l[0]; if (d) used.add(d.id); return d && { d: iso, id: d.id }; }).filter(Boolean) }; store.set('menu', m); };
  if (m?.from !== start) fill();
  const list = () => { const by = new Map(); for (const d of m.days) if (!d.out) for (const x of needOf(recipe(d.id))) if (x.p?.stock) { const o = by.get(x.n) || { p: x.p, a: 0, u: x.u, packs: 0 }; o.a += x.a; o.packs = x.p.unit === x.u ? Math.ceil(o.a / x.p.size - 0.02) : o.packs + 1; by.set(x.n, o); } return [...by.values()]; };
  redraw = () => {
    const l = list(), days = calDays(), left = l.filter((x) => (cart[x.p.id] || 0) < Math.min(x.packs, x.p.stock)), total = left.reduce((a, x) => a + x.p.price * (Math.min(x.packs, x.p.stock) - (cart[x.p.id] || 0)), 0);
    paint(app, `<main class="page wide2 menupage">${bar('Menu for the week')}<div class="menucols"><section class="menucard"><h2>Is hafte ka menu</h2><p>One main dish a day for <span class="servs"><button class="icon" data-serv="-1" aria-label="One person less" ${serv < 2 ? 'disabled' : ''}>${icon('minus')}</button><b>${serv}</b><button class="icon" data-serv="1" aria-label="One person more" ${serv > 11 ? 'disabled' : ''}>${icon('plus')}</button></span></p>
      ${m.days.map((d, i) => { const r = recipe(d.id), e = onDay(days, d.d).find((q) => !q.long); return `<div class="mday ${d.out ? 'out' : ''}" data-key="m${d.d}"><span class="mdate"><b>${dateOf(d.d).toLocaleDateString(LOCALE(), { weekday: 'short' })}</b>${dateOf(d.d).getDate()}</span><button class="mdish" data-go="#dish/${r.id}"><img src="/photos/${r.pic}.webp" alt=""><span><b>${esc(r.name)}</b><small>${e ? `<i>${esc(e.n)}</i>` : `${r.min} min`}</small></span></button><button class="icon" data-mswap="${i}" aria-label="Another dish for ${esc(dateOf(d.d).toLocaleDateString(LOCALE(), { weekday: 'long' }))}">${icon('refresh-cw')}</button><button class="icon" data-mout="${i}" aria-label="${d.out ? 'Cook at home' : 'Not cooking'} on ${esc(dateOf(d.d).toLocaleDateString(LOCALE(), { weekday: 'long' }))}">${icon(d.out ? 'plus' : 'x')}</button></div>`; }).join('')}</section>
      <aside class="card stack menubuy"><h2>One basket for all</h2><div>${l.map((x) => `<div class="mbuy" data-key="b${x.p.id}">${thumb(x.p)}<span class="grow"><b>${esc(title(x.p))}</b> ${amount(x.a, x.u)}</span><span>${x.packs > 1 ? x.packs + ' × ' : ''}${esc(pack(x.p.size, x.p.unit))}</span></div>`).join('')}</div><p class="small soft">Leafy sabzi keeps for two or three days. For the later days, order it fresh or use a weekly basket.</p>${left.length ? `<button class="btn wide" data-key="madd" data-menuadd>Add ${plural(left.length, 'item')}, ${RUPEE(total)}</button>` : `<button class="btn wide" data-key="min" data-go="#cart">${icon('check')}All in your basket</button>`}</aside></div></main>`);
  };
  const act = (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.mswap) { const x = m.days[d.mswap], l = weekDish(x.d).filter((q) => !m.days.some((z) => z !== x && z.id === q.id)), k = l.findIndex((q) => q.id === x.id); x.id = l[(k + 1) % l.length].id; store.set('menu', m); redraw(); } else if (d.mout) { const x = m.days[d.mout]; x.out = !x.out; store.set('menu', m); redraw(); } else if ('menuadd' in d) { const n = addPacks(list()); toast(`${plural(n, 'item')} for the week added`); redraw(); drawNav(); } };
  app.addEventListener('click', act); stop = () => app.removeEventListener('click', act); redraw();
}

/* ---------- sabzi gyan ---------- */
const CUTS = ['carrot', 'tomato', 'onion', 'potato', 'cucumber', 'brinjal', 'capsicum', 'lemon'];
function gyanPage(name) {
  const l = shop.products.filter((p) => GYAN[p.name]), p = l.find((x) => x.name === name) || l.find((x) => x.stock) || l[0]; if (!p) return home();
  redraw = () => {
    const g = GYAN[p.name], cut = p.name.toLowerCase(), ds = dishes().filter((d) => d.have.some((x) => x.name === p.name)), sea = g[3].split('').map((s) => SEASON[s]);
    paint(app, `<main class="page wide2 gyanpage">${bar('Sabzi gyan')}<div class="cats filt gypick">${l.map((x) => `<button class="gychip ${x === p ? 'on' : ''}" data-go="#gyan/${encodeURIComponent(x.name)}" aria-pressed="${x === p}">${thumb(x)}<span>${esc(title(x))}</span></button>`).join('')}</div>
      <div class="gymain" data-key="g-${p.id}"><section class="rstage">${CUTS.includes(cut) ? stageHtml(null, cut) : `<img class="gyphoto" src="${esc(p.img?.startsWith('p/') ? '/photos/' + p.img.slice(2) : photo(p.img || ''))}" alt="">`}</section><section class="gytext"><h1>${esc(title(p))}</h1><p class="soft">${esc(also(p))}</p><dl><div><dt>Known for</dt><dd>${esc(g[0])}</dd></div><div><dt>How to pick</dt><dd>${esc(g[1])}</dd></div><div><dt>How to cut</dt><dd>${esc(g[2])}</dd></div>${p.tip ? `<div><dt>How to keep</dt><dd>${esc(p.tip)}</dd></div>` : ''}<div><dt>Best season</dt><dd>${sea.length > 2 ? 'All year' : esc(sea.join(' and ').replace(/^./, (c) => c.toUpperCase()))}</dd></div></dl><div class="gybuy"><b class="price">${rs(p.price)}</b><span class="soft">${esc(pack(p.size, p.unit))}</span>${step(p)}</div></section></div>
      ${ds.length ? `<section class="sec"><h2>Cook with ${esc(title(p).toLowerCase())}</h2><div class="rail">${ds.map((d) => dishCard(d)).join('')}</div></section>` : ''}<p class="small soft">Food facts come from public tables of the US FDA and the Arkansas Department of Health. They are general facts, not medical advice.</p></main>`);
    watchStage(); $('.gychip.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  };
  redraw();
}
const gyanBit = (p) => { const g = GYAN[p.name]; return g ? `<div class="gybit"><p><b>Known for</b>${esc(g[0])}</p><p><b>How to pick</b>${esc(g[1])}</p><p><b>How to cut</b>${esc(g[2])}</p><button class="link" data-go="#gyan/${encodeURIComponent(p.name)}">${CUTS.includes(p.name.toLowerCase()) ? 'Watch it being cut' : 'More about it'} ${icon('chevron-right')}</button></div>` : ''; };

/* ---------- the cutting board: real photos, moved only with transforms, played once ---------- */
const stageHtml = (r, cut = r.cut) => `<div class="stage9" data-keep data-key="st-${r ? r.id : cut}" data-cut="${cut}" data-pic="${r && r.pic.startsWith('d-') ? r.pic : ''}" data-pan="${r && !COLD.includes(r.id) ? 1 : ''}" data-cold="${r && COLD.includes(r.id) ? 1 : ''}" role="img" aria-label="${r ? `Cutting the ${esc(cut)} for ${esc(r.name)}` : `Cutting a ${esc(cut)}`}"><div class="s9board"></div>${r && COLD.includes(r.id) ? '' : '<div class="s9pan"><img src="/art/k-kadhai.webp" alt=""></div>'}<img class="s9veg" src="/art/k-${cut}.webp" alt=""><img class="s9end" src="/art/f-${cut}.webp" alt="">${`<img class="s9bit" src="/art/f-${cut}.webp" alt="">`.repeat(7)}<img class="s9knife" src="/art/k-knife.webp" alt="">${r && r.pic.startsWith('d-') ? `<span class="s9dish"><img src="/photos/${r.pic}.webp" alt=""></span>` : ''}<i class="s9steam"></i><i class="s9steam"></i><i class="s9steam"></i><button class="s9again" data-again aria-label="Play again">${icon('refresh-cw')}</button></div>`;
let eyes = null;
function watchStage() { const s = $('.stage9'); if (!s || s.dataset.seen) return; s.dataset.seen = 1; eyes?.disconnect(); eyes = new IntersectionObserver((e) => { if (e[0].isIntersecting) { eyes.disconnect(); playStage(s); } }, { threshold: 0.55 }); eyes.observe(s); }
async function playStage(s) {
  s.getAnimations({ subtree: true }).forEach((a) => a.cancel()); s.classList.remove('played');
  await Promise.all([...s.querySelectorAll('img')].map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })); if (!s.isConnected) return;
  const W = s.clientWidth, H = s.clientHeight, veg = $('.s9veg', s), round = !['carrot', 'cucumber', 'brinjal'].includes(s.dataset.cut), pan = !!s.dataset.pan, N = 7, ratio = veg.naturalWidth / veg.naturalHeight;
  let w = W * (round ? 0.3 : 0.52), h = w / ratio; if (h > H * 0.62) { h = H * 0.62; w = h * ratio; }
  const x0 = W * 0.06, y0 = H * 0.5, one = 330, t0 = 450, cutEnd = t0 + N * one, T = pan ? cutEnd + 3300 : s.dataset.cold ? cutEnd + 1500 : cutEnd + 700, at = (t) => Math.min(1, Math.max(0, t / T)), run = (el, frames, o = {}) => el.animate(frames, { duration: T, fill: 'both', ...o });
  const f = (k) => 1 - (k + 1) * (0.86 / N), cx = (k) => x0 + w * f(k), high = (k) => round ? h * Math.max(0.35, Math.sqrt(Math.max(0, 1 - (2 * f(k) - 1) ** 2))) : h * (f(k) < 0.12 ? 0.7 : 0.96);
  Object.assign(veg.style, { width: w + 'px', left: x0 + 'px', top: y0 - h / 2 + 'px' });
  const gone = cutEnd + 350, vf = [{ offset: 0, clipPath: 'inset(-2% 0 -2% -2%)', transform: 'none', opacity: 1 }];
  for (let k = 0; k < N; k++) { const t = t0 + k * one + 130, was = k ? (1 - f(k - 1)) * 100 : 0; vf.push({ offset: at(t), clipPath: `inset(-2% ${was}% -2% -2%)`, transform: 'none', opacity: 1 }, { offset: at(t + 1), clipPath: `inset(-2% ${(1 - f(k)) * 100}% -2% -2%)`, transform: 'none', opacity: 1 }); }
  if (pan) vf.push({ offset: at(cutEnd + 100), clipPath: `inset(-2% ${(1 - f(N - 1)) * 100}% -2% -2%)`, transform: 'none', opacity: 1 }, { offset: at(gone + 250), clipPath: `inset(-2% ${(1 - f(N - 1)) * 100}% -2% -2%)`, transform: `translateX(${-w}px)`, opacity: 0 }, { offset: 1, clipPath: `inset(-2% ${(1 - f(N - 1)) * 100}% -2% -2%)`, transform: `translateX(${-w}px)`, opacity: 0 }); else vf.push({ offset: 1, clipPath: `inset(-2% ${(1 - f(N - 1)) * 100}% -2% -2%)`, transform: 'none', opacity: 1 });
  run(veg, vf);
  const base = 210, put = (x, y, sx, sy, r = 0) => `translate(${x - base / 2}px,${y - base / 2}px) rotate(${r}deg) scale(${sx},${sy})`, end = $('.s9end', s), ef = [{ offset: 0, opacity: 0, transform: put(cx(0), y0, 0.1, high(0) / base) }];
  for (let k = 0; k < N; k++) { const t = t0 + k * one + 130, z = high(k) / base, m = put(cx(k), y0, z * 0.2, z); ef.push({ offset: at(t), opacity: k ? 1 : 0, transform: k ? put(cx(k - 1), y0, high(k - 1) / base * 0.2, high(k - 1) / base) : m }, { offset: at(t + 1), opacity: 1, transform: m }); }
  if (pan) { const z = high(N - 1) / base; ef.push({ offset: at(cutEnd + 100), opacity: 1, transform: put(cx(N - 1), y0, z * 0.2, z) }, { offset: at(gone + 250), opacity: 0, transform: put(cx(N - 1) - w, y0, z * 0.2, z) }, { offset: 1, opacity: 0, transform: put(cx(N - 1) - w, y0, z * 0.2, z) }); } else ef.push({ ...ef.at(-1), offset: 1 }); run(end, ef);
  const R = H * 0.44, px = W * 0.5, py = H * 0.5, stepX = W * 0.62 / N; // the pan sits in the middle
  s.querySelectorAll('.s9bit').forEach((b, k) => { const t = t0 + k * one + 130, z = high(k) / base, big = Math.max(z, H * 0.34 / base), X = W * 0.88 - k * stepX, Y = y0 + (k % 2 ? 1 : -1) * H * 0.045, r = k * 47 % 60 - 30, a = k * 2.4, q = R * (k ? 0.42 : 0), fx = px + q * Math.cos(a), fy = py + q * Math.sin(a), fz = Math.min(big, R * 0.62 / base), drop = gone + 420 + k * 75;
    const fr = [{ offset: 0, opacity: 0, transform: put(cx(k), y0, z * 0.2, z) }, { offset: at(t), opacity: 0, transform: put(cx(k), y0, z * 0.2, z) }, { offset: at(t + 1), opacity: 1, transform: put(cx(k), y0, z * 0.2, z), easing: 'cubic-bezier(.2,.8,.3,1)' }, { offset: at(t + 300), opacity: 1, transform: put(X, Y, big, big, r) }];
    if (pan) fr.push({ offset: at(drop), opacity: 1, transform: put(X, Y, big, big, r), easing: 'cubic-bezier(.3,0,.6,1)' }, { offset: at(drop + 200), opacity: 1, transform: put((X + fx) / 2, H * 0.12, big * 1.08, big * 1.08, r + 70), easing: 'cubic-bezier(.4,0,.8,.6)' }, { offset: at(drop + 420), opacity: 1, transform: put(fx, fy, fz, fz, r + 150), easing: 'ease-in-out' }, { offset: at(drop + 1300), opacity: 1, transform: put(px + q * Math.cos(a + 0.9), py + q * Math.sin(a + 0.9), fz, fz, r + 210) }, { offset: 1, opacity: 1, transform: put(px + q * Math.cos(a + 0.9), py + q * Math.sin(a + 0.9), fz, fz, r + 210) }); else fr.push({ ...fr.at(-1), offset: 1 }); run(b, fr); });
  const kn = $('.s9knife', s), kw = H * 1.25; kn.style.width = kw + 'px'; // the knife stands across the vegetable, handle towards you
  const blade = (k, up) => `translate(${cx(k) + (up ? H * 0.05 : 0) - kw / 2 + H * 0.035}px,${y0 + kw * 0.21 - (up ? 0 : H * 0.05)}px) rotate(${up ? 94 : 90}deg) scale(${up ? 1.05 : 1})`, kf = [{ offset: 0, opacity: 0, transform: `translate(${W}px,${H}px) rotate(110deg)` }, { offset: at(t0 - 150), opacity: 1, transform: blade(0, 1) }];
  for (let k = 0; k < N; k++) kf.push({ offset: at(t0 + k * one), opacity: 1, transform: blade(k, 1), easing: 'cubic-bezier(.5,0,.8,.5)' }, { offset: at(t0 + k * one + 130), opacity: 1, transform: blade(k, 0), easing: 'cubic-bezier(.2,.6,.4,1)' });
  kf.push({ offset: at(cutEnd + 260), opacity: 0, transform: `translate(${-W * 0.5}px,${H}px) rotate(70deg)` }, { offset: 1, opacity: 0, transform: `translate(${-W * 0.5}px,${H}px) rotate(70deg)` }); run(kn, kf);
  if (pan) {
    const pn = $('.s9pan', s), out = `translate(${W}px,0) rotate(40deg)`; run(pn, [{ offset: 0, transform: out }, { offset: at(gone - 150), transform: out, easing: 'cubic-bezier(.2,.8,.3,1)' }, { offset: at(gone + 400), transform: 'none' }, { offset: 1, transform: 'none' }]);
    s.querySelectorAll('.s9steam').forEach((q, k) => run(q, [{ offset: 0, opacity: 0, transform: 'translateY(20px) scale(.6)' }, { offset: at(cutEnd + 1500 + k * 260), opacity: 0, transform: 'translateY(20px) scale(.6)' }, { offset: at(cutEnd + 2150 + k * 260), opacity: 0.55, transform: `translateY(${-H * 0.12}px) scale(1)` }, { offset: at(cutEnd + 2750 + k * 260), opacity: 0, transform: `translateY(${-H * 0.3}px) scale(1.5)` }, { offset: 1, opacity: 0, transform: `translateY(${-H * 0.3}px) scale(1.5)` }]));
  }
  const ready = pan ? cutEnd + 2350 : cutEnd + 600, di = $('.s9dish', s); if (di) run(di, [{ offset: 0, opacity: 0, transform: 'scale(.8)' }, { offset: at(ready), opacity: 0, transform: 'scale(.8)', easing: 'cubic-bezier(.2,.8,.3,1)' }, { offset: at(ready + 600), opacity: 1, transform: 'none' }, { offset: 1, opacity: 1, transform: 'none' }]);
  const all = s.getAnimations({ subtree: true }), done = () => s.classList.add('played'); if (calm()) all.forEach((a) => a.finish()); Promise.all(all.map((a) => a.finished)).then(done).catch(() => {});
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button'); if (!b || !shop) return; const d = b.dataset;
  if ('again' in d) playStage(b.closest('.stage9'));
  else if (d.serv) { serv = Math.min(12, Math.max(1, serv + +d.serv)); store.set('serv', serv); redraw(); }
  else if (d.meal) { meal = d.meal; redraw(); }
  else if (d.adddish) { const r = recipe(d.adddish), n = addPacks(needOf(r).filter((x) => x.p?.stock && !homeHas.has(x.n))); toast(`${plural(n, 'item')} for ${r.name.toLowerCase()} added`); redraw(); drawNav(); }
  else if (d.buyday) { const x = calDays().find((q) => q.key === d.buyday); if (x) { const n = addPacks(buyList(x).map((p) => ({ p, packs: 1 }))); toast(n ? `${plural(n, 'item')} for ${x.n} added` : 'All of it is already in your basket'); redraw(); drawNav(); } }
  else if (d.calday) { calPick = d.calday; redraw(); if (innerWidth < 900) $('.calside')?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }
  else if (d.calmonth) { calMonth = d.calmonth; calPick = calMonth === today0().slice(0, 7) ? today0() : (calDays().find((x) => !x.off && !x.long && x.d.startsWith(calMonth))?.d || calMonth + '-01'); redraw(); }
  else if (d.caldate) { calPick = d.caldate; calMonth = calPick.slice(0, 7); go('#calendar'); }
});
document.addEventListener('change', (e) => { const n = e.target.dataset?.has; if (!n) return; if (e.target.checked) homeHas.delete(n); else homeHas.add(n); store.set('homehas', [...homeHas]); redraw(); });
