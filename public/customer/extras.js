'use strict';
/* ---------- Parchi: a list in your own words becomes a basket ---------- */
const CALLED = { // every way people here write or say an item. "|" between names.
  Tomato: 'tamatar|tamater|tamaatar|tomatoes|टमाटर|टोमॅटो', Onion: 'pyaz|pyaaz|piyaz|kanda|onions|प्याज|प्याज़|कांदा|कांदे', Potato: 'aloo|alu|aaloo|batata|potatoes|आलू|बटाटा|बटाटे', Carrot: 'gajar|carrots|गाजर', Brinjal: 'baingan|baigan|vangi|vange|eggplant|बैंगन|वांगी|वांगे',
  Cucumber: 'kheera|khira|kakdi|खीरा|ककड़ी|काकडी', Capsicum: 'shimla mirch|shimla mirchi|dhobli mirchi|bell pepper|शिमला मिर्च|ढोबळी मिरची', 'Green Peas': 'matar|mutter|vatana|peas|मटर|वाटाणा', Broccoli: 'ब्रोकली', 'Sweet Corn': 'makai|bhutta|corn|maka|मक्का|भुट्टा|मका', Spinach: 'palak|paalak|पालक',
  Coriander: 'dhaniya|dhania|kothimbir|kothmir|हरा धनिया|hara dhaniya|धनिया|कोथिंबीर', Garlic: 'lehsun|lahsun|lasun|लहसुन|लसूण', Ginger: 'adrak|aadrak|ale|अदरक|आले|आलं', 'Green Chilli': 'hari mirch|hari mirchi|mirchi|mirch|chilli|chilly|हरी मिर्च|हिरवी मिरची|मिर्च|मिर्ची|मिरची', Lemon: 'nimbu|neembu|limbu|lemons|नींबू|निंबू|लिंबू',
  Okra: 'bhindi|bhendi|ladyfinger|lady finger|भिंडी|भेंडी', Cabbage: 'patta gobhi|patta gobi|band gobhi|kobi|पत्ता गोभी|पत्तागोभी|बंद गोभी|कोबी', Beetroot: 'chukandar|beet|चुकंदर|बीट', Mushroom: 'khumbi|mushrooms|मशरूम', Banana: 'kela|kele|bananas|केला|केले|केळी', Apple: 'seb|apples|सेब|सफरचंद', Mango: 'aam|amba|आम|आंबा|आंबे',
  Pomegranate: 'anaar|anar|dalimb|अनार|डाळिंब', Guava: 'amrood|amrud|peru|jaam|अमरूद|पेरू', Papaya: 'papita|papai|पपीता|पपई', Watermelon: 'tarbooz|tarbuj|kalingad|तरबूज|कलिंगड' };
const COUNT = { aadha: .5, adha: .5, aadhi: .5, half: .5, ardha: .5, 'आधा': .5, 'आधी': .5, 'अर्धा': .5, 'अर्धी': .5, pav: .25, paav: .25, pao: .25, 'पाव': .25, sava: 1.25, 'सवा': 1.25, dedh: 1.5, ded: 1.5, 'डेढ़': 1.5, 'डेढ': 1.5, 'दीड': 1.5, dhai: 2.5, adhai: 2.5, 'ढाई': 2.5, 'अढाई': 2.5, 'अडीच': 2.5,
  ek: 1, one: 1, 'एक': 1, do: 2, two: 2, don: 2, 'दो': 2, 'दोन': 2, teen: 3, tin: 3, three: 3, 'तीन': 3, char: 4, chaar: 4, four: 4, 'चार': 4, paanch: 5, panch: 5, five: 5, 'पांच': 5, 'पाँच': 5, 'पाच': 5, chhe: 6, che: 6, six: 6, 'छह': 6, 'छः': 6, 'सहा': 6, das: 10, ten: 10, 'दस': 10, 'दहा': 10 };
const UNIT = { kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', kilogram: 'kg', 'किलो': 'kg', 'किलोग्राम': 'kg', g: 'g', gm: 'g', gms: 'g', gram: 'g', grams: 'g', 'ग्राम': 'g', 'ग्रॅम': 'g', dozen: 'dz', darjan: 'dz', 'दर्जन': 'dz', 'डझन': 'dz', rs: 'rs', rupaye: 'rs', rupay: 'rs', rupees: 'rs', rupee: 'rs', '₹': 'rs', 'रुपये': 'rs', 'रुपए': 'rs', 'रुपयांची': 'rs',
  piece: 'pc', pieces: 'pc', pcs: 'pc', pc: 'pc', nag: 'pc', 'नग': 'pc', packet: 'pk', packets: 'pk', pack: 'pk', packs: 'pk', 'पैकेट': 'pk', bunch: 'pc', bunches: 'pc', judi: 'pc', juri: 'pc', gaddi: 'pc', 'गड्डी': 'pc', 'जुडी': 'pc', 'जूड़ी': 'pc' };
const FILLER = new Set('aur or and ka ki ke wala wali chahiye chahie dena de please plz bhai bhaiya fresh taza taaza taji acha accha accchi thoda thodi sa of the some mujhe hai bhi le lo hua hari hara green list sabzi और व आणि का की के चाहिए देना दे ताज़ा ताजा ताजी अच्छा थोड़ा थोड़ी भी मुझे है पाहिजे द्या हवे'.split(' '));
function readList(text) {
  const names = []; for (const p of shop.products) for (const n of new Set([p.name, p.hindi, ...(CALLED[p.name] || '').split('|')])) if (n) names.push([n.toLowerCase().normalize('NFC'), p]);
  const exact = new Map(names), got = [], lost = [];
  for (const line of text.toLowerCase().normalize('NFC').replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d)).split(/[\n,;+]+/)) {
    const w = (line.replace(/₹/g, ' ₹ ').replace(/(\d)\s*[-x*]\s*(?=\D|$)/g, '$1 ').replace(/1\/2/g, '0.5').replace(/1\/4/g, '0.25').replace(/(\d)(?=[^\d.\s])/g, '$1 ').replace(/([^\d.\s])(?=\d)/g, '$1 ').match(/[\p{L}\p{M}₹]+|\d+(?:\.\d+)?/gu) || []);
    let amount = null, last = null, odd = [];
    const flush = () => { if (odd.length) lost.push(odd.join(' ')); odd = []; };
    for (let i = 0; i < w.length; i++) {
      let hit = null, n = 0; for (n = 3; n > 0; n--) if (i + n <= w.length && (hit = exact.get(w.slice(i, i + n).join(' ')))) break;
      const num = /^\d/.test(w[i]) ? +w[i] : COUNT[w[i]], rs0 = w[i] === '₹' && /^\d/.test(w[i + 1] || '');
      if (!hit && num === undefined && !UNIT[w[i]] && !FILLER.has(w[i]) && w[i].length > 3) { const near1 = names.map(([k, p]) => [near(w[i], k), p, k]).filter(([d, , k]) => d <= (w[i].length > 5 ? 2 : 1) && k[0] === w[i][0]).sort((a, b) => a[0] - b[0])[0]; if (near1) { hit = near1[1]; n = 1; } }
      if (hit) { flush(); last = { p: hit, a: amount, line: line.trim() }; got.push(last); amount = null; i += n - 1; }
      else if (num !== undefined || rs0) {
        let v = rs0 ? +w[++i] : num, u = rs0 ? 'rs' : UNIT[w[i + 1]]; if (!rs0 && v < 1 && COUNT[w[i]] && /^\d/.test(w[i + 1] || '') === false && u) i++; else if (!rs0 && u) i++; else if (!rs0 && v < 1) u = 'kg';
        flush(); const a = { v, u }; if (last && !last.a) { last.a = a; } else amount = a;
      } else if (!FILLER.has(w[i]) && !UNIT[w[i]] && w[i].length > 1) odd.push(w[i]);
    }
    flush();
  }
  const by = new Map(); for (const g of got) { const n = packs(g.p, g.a), old = by.get(g.p.id); by.set(g.p.id, { p: g.p, n: Math.min(g.p.stock, (old?.n || 0) + n), want: n, a: g.a }); }
  return { got: [...by.values()], lost: [...new Set(lost)].slice(0, 6) };
}
function packs(p, a) { // how many of our packs cover what was asked
  if (!a || !(a.v > 0)) return 1; const kg = p.unit === 'kg', up = (x) => Math.max(1, Math.min(50, Math.ceil(x - 0.01)));
  if (a.u === 'rs') return Math.max(1, Math.min(50, Math.floor(a.v / p.price)));
  if (a.u === 'pk') return up(a.v); if (a.u === 'kg' || a.u === 'g') return kg ? up((a.u === 'g' ? a.v / 1000 : a.v) / p.size) : 1;
  const v = a.u === 'dz' ? a.v * 12 : a.v; return kg ? a.u ? 1 : up((v > 20 ? v / 1000 : v) / p.size) : up(v / p.size); // "aloo 2" means two kilos, "aloo 500" means grams
}
const LISTS = ['aadha kilo tamatar\n1 kilo pyaz, 1 kilo aloo\ndhaniya 10 rupaye ka\nhari mirch 100 gram', 'आधा किलो भिंडी\nदो किलो आलू\nपाव किलो अदरक\nएक दर्जन केले'];
const Hear = window.SpeechRecognition || window.webkitSpeechRecognition;
function parchiPage() {
  const over = {}; let text = store.get('parchi', ''), ear = null;
  app.innerHTML = `<main class="page wide2 parchi">${bar('Sabzi ki parchi')}<div class="pcols"><section class="paper"><i class="tape" aria-hidden="true"></i><label for="ptext">Likho, paste karo ya bolo</label><textarea id="ptext" rows="8" maxlength="1500" spellcheck="false" placeholder="${esc(LISTS[0])}">${esc(text)}</textarea><div class="ptools">${Hear ? `<button class="btn mic" id="mic">${icon('mic')}<span>Bolo</span></button>` : ''}<button class="btn plain" id="ptry">Example</button><button class="btn plain" id="pclear">Clear</button></div>${Hear ? '<p class="small" id="heard" role="status">Speaking uses your browser\'s own voice service.</p>' : ''}</section><section id="pout" class="stack" aria-live="polite"></section></div></main>`;
  const t = $('#ptext'), read = () => { const r = readList(t.value); r.got.forEach((g) => { if (over[g.p.id] !== undefined) g.n = Math.min(over[g.p.id], g.p.stock); }); return r; };
  redraw = () => {
    store.set('parchi', t.value); const { got, lost } = read(), ok = got.filter((g) => g.p.stock && g.n), sum = ok.reduce((a, g) => a + g.n * g.p.price, 0);
    paint($('#pout'), got.length || lost.length ? `<h2>${ok.length ? `${plural(ok.length, 'item')} ready` : 'Nothing found yet'}</h2><section class="card">${got.map((g) => `<div class="line" data-key="q${g.p.id}" style="--t:${tint(g.p)}"><button class="${pic(g.p)}" data-open="${g.p.id}" aria-label="See ${esc(g.p.name)}">${thumb(g.p)}</button><span><b>${esc(title(g.p))}</b><br><span class="soft small">${esc(pack(g.p.size, g.p.unit))} × ${g.n}</span></span>${g.p.stock ? `<div class="step"><div class="qty"><button data-q="${g.p.id}" data-by="-1" aria-label="One less">${icon('minus')}</button><span>${g.n}</span><button data-q="${g.p.id}" data-by="1" aria-label="One more">${icon('plus')}</button></div></div><b>${rs(g.n * g.p.price)}</b>` : '<span class="sold">Sold out</span><span></span>'}</div>`).join('')}</section>${lost.length ? `<p class="note">We could not find: <b>${esc(lost.join(', '))}</b></p>` : ''}${ok.length ? `<button class="btn wide" id="pall">Add all to my basket, ${rs(sum)}</button>` : ''}` : `<div class="pempty"><img src="/art/tokri.webp" alt="" width="720" height="624"><h2>Your list fills the basket</h2><p>Hindi, Marathi, English or a mix. Even "dhaniya 10 rupaye ka" works.</p></div>`);
  };
  const quiet = () => { ear?.stop(); ear = null; const m = $('#mic'); if (m) { m.classList.remove('on'); $('span', m).textContent = 'Bolo'; } };
  t.oninput = redraw; redraw();
  $('#ptry').onclick = () => { t.value = LISTS[t.value === LISTS[0] ? 1 : 0]; redraw(); }; $('#pclear').onclick = () => { t.value = ''; for (const k in over) delete over[k]; redraw(); t.focus(); };
  if (Hear) $('#mic').onclick = () => {
    if (ear) return quiet(); const base = t.value.trim(), h = $('#heard'); ear = new Hear(); ear.lang = LANG === 'mr' ? 'mr-IN' : 'hi-IN'; ear.interimResults = true; ear.continuous = true;
    ear.onresult = (e) => { t.value = [base, [...e.results].map((r) => r[0].transcript.trim()).join('\n')].filter(Boolean).join('\n'); redraw(); };
    ear.onerror = (e) => { h.textContent = { 'not-allowed': 'The microphone is blocked. Allow it in your browser, or type your list.', 'no-speech': 'We did not hear anything. Tap and speak again.', network: 'Speaking needs internet. You can still type your list.' }[e.error] || 'Speaking did not work here. You can type your list.'; quiet(); };
    ear.onend = quiet; ear.start(); $('#mic').classList.add('on'); $('#mic span').textContent = 'Sun rahe hain, tap to stop'; h.textContent = 'Say it like you tell your sabziwala: "aadha kilo tamatar, ek kilo aloo".';
  };
  app.onclick = (e) => {
    if (location.hash !== '#parchi') return; const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.q) { const g = read().got.find((x) => x.p.id === +b.dataset.q); over[g.p.id] = Math.max(0, Math.min(g.p.stock, g.n + +b.dataset.by)); redraw(); }
    else if (b.id === 'pall') { const l = read().got.filter((g) => g.p.stock && g.n); addMany(l.map((g) => [g.p.id, g.n])); t.value = ''; store.set('parchi', ''); go('#cart'); }
  };
  stop = () => { quiet(); app.onclick = null; };
}
function addMany(list) { let n = 0; for (const [id, q] of list) { const p = P(id); if (!p?.stock) continue; cart[id] = Math.min(p.stock, (cart[id] || 0) + q); n++; } reqId = null; store.set('cart', cart); drawNav(); toast(`${plural(n, 'item')} added to your basket`); }

/* ---------- Budget basket: tell us the money, we fill the basket ---------- */
const FILL = { roz: ['Roz ka khana', 'Tomato, Onion, Potato, Green Chilli, Coriander, Spinach, Okra, Ginger, Garlic, Brinjal, Carrot, Cabbage, Lemon, Capsicum, Green Peas, Cucumber, Beetroot, Banana'], fit: ['Salad and fruit', 'Cucumber, Tomato, Carrot, Banana, Lemon, Beetroot, Guava, Papaya, Apple, Pomegranate, Coriander, Sweet Corn, Watermelon, Broccoli'], max: ['Most for the money', ''] };
let bud = { money: 300, people: 4, kind: 'roz', turn: 0 };
function fillFor({ money, people, kind, turn }) {
  const all0 = shop.products.filter((p) => p.stock); let l = kind === 'max' ? [...all0].sort((a, b) => a.price - b.price) : FILL[kind][1].split(', ').map((n) => all0.find((p) => p.name === n)).filter(Boolean);
  const base = l.slice(0, 3), rest = l.slice(3), k = rest.length ? turn * 3 % rest.length : 0; l = [...base, ...rest.slice(k), ...rest.slice(0, k)];
  const out = {}; let left = money;
  for (let round = 0; round < 8; round++) for (const p of l) { const n = out[p.id] || 0, most = Math.min(p.stock, base.includes(p) ? Math.ceil(people / 2) + 1 : Math.ceil(people / 3)); if (n <= round && n < most && p.price <= left) { out[p.id] = n + 1; left -= p.price; } }
  return { items: out, left };
}
function budgetPage() {
  const least = Math.max(100, shop.minOrder); bud.money = Math.max(least, bud.money);
  redraw = () => {
    const { items, left } = fillFor(bud), l = Object.entries(items).map(([id, n]) => [P(id), n]), sum = bud.money - left, kilos = l.reduce((a, [p, n]) => a + (p.unit === 'kg' ? p.size * n : 0), 0);
    paint(app, `<main class="page wide2 budget">${bar('Budget ki tokri')}<div class="bcols"><section class="bstage"><p>Itne paise mein</p><output class="bmoney" for="money">${rs(bud.money)}</output><input type="range" id="money" min="${least}" max="1500" step="10" value="${bud.money}" aria-label="Your budget in rupees" style="--p:${(bud.money - least) / (1500 - least) * 100}%"><div class="bchips">${[200, 300, 500, 800].filter((x) => x >= least).map((x) => `<button data-money="${x}" aria-pressed="${x === bud.money}">${rs(x)}</button>`).join('')}</div>${tokri(items)}</section>
      <section class="stack"><div class="card stack"><b>How many people?</b><div class="seg">${[2, 4, 6, 8].map((n) => `<button data-people="${n}" aria-pressed="${n === bud.people}">${n}</button>`).join('')}</div><b>What do you like?</b><div class="chips">${Object.entries(FILL).map(([k, [t]]) => `<button class="chip" data-kind="${k}" aria-pressed="${k === bud.kind}">${t}</button>`).join('')}</div></div>
      <div class="bfacts"><span><b>${l.length}</b>kinds</span><span><b>${kilos ? pack(Math.round(kilos * 100) / 100, 'kg') : '0 kg'}</b>by weight</span><span><b>${rs(Math.max(1, Math.round(sum / bud.people / 7)))}</b>a person a day, for a week</span></div>
      <div class="card">${l.map(([p, n]) => `<div class="bline" data-key="b${p.id}"><span class="vspic">${thumb(p)}</span><span><b>${esc(title(p))}</b><br><small>${esc(pack(p.size, p.unit))} × ${n}</small></span><b>${rs(p.price * n)}</b></div>`).join('')}</div>
      <div class="row flat bdo"><button class="btn plain" id="bturn">${icon('refresh-cw')}Change the mix</button><button class="btn grow" id="badd">Add all, ${rs(sum)}</button></div><p class="soft small">${left ? `${rs(left)} of your budget is left. ` : ''}Today's prices. ${sum >= shop.freeAbove ? 'Delivery is free.' : `Delivery ${rs(shop.fee)} is extra.`}</p></section></div></main>`);
  };
  redraw(); let raf = 0;
  app.oninput = (e) => { if (e.target.id === 'money') { bud.money = +e.target.value; cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); } };
  app.onclick = (e) => { if (location.hash !== '#budget') return; const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.money) bud.money = +d.money; else if (d.people) bud.people = +d.people; else if (d.kind) { bud.kind = d.kind; bud.turn = 0; } else if (b.id === 'bturn') bud.turn++; else if (b.id === 'badd') { addMany(Object.entries(fillFor(bud).items).map(([id, n]) => [+id, n])); return go('#cart'); } else return; redraw(); };
  stop = () => { app.onclick = app.oninput = null; cancelAnimationFrame(raf); };
}

/* ---------- Gali order: neighbours together, one trip, free delivery ---------- */
let gali = store.get('gali', null); // the Gali order this phone is part of
const setGali = (g) => { gali = g; store.set('gali', g); reqId = null; };
const galiDone = () => store.get('galiDone', []), galiOn = () => !!(gali && gali.open);
const galiFree = () => galiOn() && (gali.free || gali.count + (galiDone().includes(gali.code) ? 0 : 1) >= gali.need);
const galiFar = (a) => galiOn() && a && a.lat != null && kmBetween(a.lat, a.lng, gali.lat, gali.lng) > gali.km;
async function getGali() { if (!gali) return; try { const g = await api('/api/gali/' + gali.code); setGali(g.open ? g : null); } catch (e) { if (e.code === 404) setGali(null); } }
const WALLS = [['#f2a65a', '#c9702c'], ['#7fb7a3', '#4a8a75'], ['#e98a7b', '#b9523f'], ['#f3cf6b', '#c99a25'], ['#9fb3dd', '#6478ad'], ['#d9a5c0', '#a8688a']];
function street(need, names = [], cls = '', side = 0) { // a light goes on in a house when its family joins. side: quiet houses on both ends of a wide screen
  const n = Math.max(3, Math.min(6, Math.max(need, names.length))), W = 150, x0 = -side * W, w = (n + side * 2) * W + 40;
  const house = (i) => { const x = 20 + i * W, far = i < 0 || i >= n, on = !far && i < names.length, [c, d] = far ? ['#53649a', '#40507f'] : WALLS[i % 6], h = [176, 214, 158, 198, 168, 206][(i + 6) % 6], y = 270 - h, glass = on ? '#ffe08a' : '#2b4a5c', two = h > 190, door = far ? '#33416c' : ['#7a3e1d', '#1f6f5c', '#8a2f25'][i % 3], pale = far ? '#8894bd' : '#fff4dc';
    const win = (a, b) => `<g><rect x="${a - 4}" y="${b - 4}" width="42" height="48" rx="3" fill="${pale}"/><rect x="${a}" y="${b}" width="34" height="40" fill="${glass}"/>${on ? `<path d="M${a} ${b}h9q-1 24-9 34zM${a + 34} ${b}h-9q1 24 9 34z" fill="#e8743b" opacity=".8"/>` : ''}<path d="M${a + 17} ${b}v40M${a} ${b + 17}h34" stroke="${pale}" stroke-width="3"/><rect x="${a - 7}" y="${b + 43}" width="48" height="6" rx="2" fill="${d}"/></g>`;
    return `<g class="${on ? 'lit' : ''}"><rect x="${x}" y="${y}" width="138" height="${h}" fill="${c}"/><rect x="${x + 116}" y="${y}" width="22" height="${h}" fill="${d}" opacity=".45"/><rect x="${x - 6}" y="${y - 12}" width="150" height="14" rx="2" fill="${d}"/>${Array.from({ length: 9 }, (_, k) => `<rect x="${x + 2 + k * 15}" y="${y - 26}" width="7" height="15" rx="3" fill="${pale}"/>`).join('')}<rect x="${x - 3}" y="${y - 30}" width="144" height="5" rx="2" fill="${pale}"/>${i % 2 ? `<g><rect x="${x + 88}" y="${y - 62}" width="34" height="30" rx="5" fill="#8fa3b8"/><path d="M${x + 94} ${y - 32}v6m22-6v6" stroke="#8fa3b8" stroke-width="4"/></g>` : `<g fill="#3f8f4e"><path d="M${x + 18} ${y - 30}q-16-22 2-34 6 12 4 34z"/><path d="M${x + 24} ${y - 30}q0-30 20-34 2 20-14 34z"/><path d="M${x + 12} ${y - 30}h26l-4 14h-18z" fill="#b4532a"/></g>`}
      ${two ? win(x + 16, y + 20) + win(x + 76, y + 20) + `<g fill="none" stroke="${pale}" stroke-width="3"><path d="M${x + 6} ${y + 84}h122M${x + 6} ${y + 104}h122"/>${Array.from({ length: 11 }, (_, k) => `<path d="M${x + 8 + k * 11.800} ${y + 84}v20"/>`).join('')}</g><rect x="${x + 2}" y="${y + 104}" width="130" height="7" fill="${d}"/>` : win(x + 80, y + 40)}
      <path d="M${x + 18} 270v-66q22-22 44 0v66z" fill="${door}"/><path d="M${x + 40} 200v70" stroke="#0003" stroke-width="2"/><circle cx="${x + 47}" cy="238" r="2.500" fill="#ffd45e"/>${[0, 1, 2, 3, 4].map((k) => `<path d="M${x + 16 + k * 10} 199q5 ${on ? 17 : 13} 10 0z" fill="${k % 2 ? '#f28a1c' : '#2f8a46'}"/>`).join('')}${two ? win(x + 82, 206) : ''}</g>`; };
  const lamps = Array.from({ length: n * 5 }, (_, k) => { const t = k / (n * 5 - 1), span = t * (n - 1) % 1; return `<circle cx="${20 + t * (n * W)}" cy="${24 + Math.sin(span * Math.PI) * 26}" r="4.500" fill="${['#ffcf4d', '#e8503a', '#fff4dc'][k % 3]}"/>`; }).join('');
  return `<svg class="street ${cls}" viewBox="${x0} -14 ${w} 384" role="img" aria-label="${names.length} of ${need} homes have joined">${lamps}${Array.from({ length: n + side * 2 }, (_, i) => house(i - side)).join('')}<rect x="${x0}" y="270" width="${w}" height="32" fill="#d9c8a4"/><rect x="${x0}" y="302" width="${w}" height="70" fill="#4b5a57"/><path d="M${x0} 340h${w}" stroke="#ffe9b0" stroke-width="4" stroke-dasharray="34 26"/>${names.map((t, i) => i < n ? `<g><rect x="${20 + i * W + 8}" y="272" width="122" height="28" rx="8" fill="#fff"/><text x="${20 + i * W + 69}" y="293" text-anchor="middle" font-size="19" font-weight="700" fill="#14301f">${esc(t.length > 11 ? t.slice(0, 10) + '…' : t)}</text></g>` : '').join('')}</svg>`;
}
const galiLine = (g) => g.free ? 'Delivery is free for every home' : `${g.need - g.count} more ${g.need - g.count === 1 ? 'home' : 'homes'} for free delivery`;
const galiLink = (g) => `${location.origin}/#gali/${g.code}`;
const galiWords = (g) => `${g.place} ke padosiyon, chalo saath mein sabzi mangate hain! ${g.need} ghar order karein to sabki delivery free. ${slotText(g.slot)}. ${galiLink(g)}`;
const galiCard = () => galiOn() ? `<section class="galiin" data-key="gin">${icon('users-round')}<span class="grow"><b>Gali order, ${esc(gali.place)}</b><br><span class="small">${galiFree() ? 'Your delivery is free' : galiLine(gali)}</span></span><button class="btn plain sm" data-go="#gali/${esc(gali.code)}">See</button></section>` : '';
function galiPage(code) {
  let g = null, map = null, pin = null, name = '', where0 = ''; const here = location.hash, me = place(); // code: a neighbour's invitation, or your own
  const head = (names, need, h, p) => `<section class="gsky"><div><h1>${h}</h1><p>${p}</p></div>${street(need, names, '', innerWidth > 899 ? 2 : 0)}<img class="gride" src="/art/rider.svg" alt=""></section>`;
  redraw = () => {
    if (code) {
      if (!g) return; const mineNow = gali?.code === g.code, done = galiDone().includes(g.code);
      paint(app, `<main class="galip">${head(g.who, g.need, esc(g.place), `${esc(g.by)} started this Gali order for <b>${esc(slotText(g.slot))}</b>`)}<div class="page"><section class="card gcount"><b class="vsbig">${g.count} of ${g.need}</b><span>${g.free ? `homes joined. <b>Delivery is free for everyone!</b>` : `homes joined. ${galiLine(g)}.`}</span></section>
        ${!g.open ? '<p class="note">This Gali order has closed. You can start a new one.</p><button class="btn wide" data-go="#gali">Start a new one</button>' : done ? `<p class="note">Your order is in. Now tell your neighbours.</p>` : `<button class="btn wide" id="gjoin">${mineNow ? lines().length ? 'Go to my basket' : 'Choose my sabzi' : 'Join and choose my sabzi'}</button>`}
        ${g.open ? `<a class="btn wide wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(galiWords(g))}">${icon('message-circle')}Send to neighbours on WhatsApp</a><button class="open" id="gcopy">${icon('copy')}<span class="grow"><b>Copy the link</b><br><span class="small soft">Code ${esc(g.code)}</span></span></button>` : ''}
        <section class="card stack"><h3>How it works</h3><ol class="how"><li>Every home orders and pays for its own sabzi.</li><li>All orders come at the same time, within ${Math.round(g.km * 1000)} m of ${esc(g.place)}.</li><li>When ${g.need} homes have ordered, delivery is free for all. Until then each order shows the normal fee.</li><li>Pay the rider on delivery.</li></ol></section>${mineNow && !done ? '<button class="btn plain wide" id="gleave">Leave this Gali order</button>' : ''}<p class="soft small">Neighbours see only first names, never your number or house.</p></div></main>`);
      return;
    }
    paint(app, `<main class="galip">${head([T('You')], shop.galiMin || 3, 'Gali order', 'Padosi ke saath mangao, sabki delivery free')}<div class="page">${!shop.galiMin ? '<p class="note">The shop has not started Gali orders yet.</p>' : !shop.slots.length ? '<p class="note">No delivery times are open right now. Please check again later.</p>' : `
      ${galiOn() ? galiCard() : ''}<form class="card stack" id="gform"><h2>Start one for your building or gali</h2><label class="f">Building or gali name<input name="place" required minlength="3" maxlength="60" placeholder="Shanti Apartments, Shri Nagar" value="${esc(where0)}"></label><label class="f">Your first name<input name="name" required minlength="2" maxlength="60" autocomplete="given-name" value="${esc(name || user?.name || me?.name || '')}"></label>
      <label class="f">Delivery time<select name="slot">${shop.slots.map((s) => `<option value="${esc(s)}">${esc(slotText(s))}</option>`).join('')}</select></label>${me?.lat != null ? `<p class="fact">${icon('map-pin')}<span>Around <b>${esc(me.address)}</b>. Homes within 500 m can join. <button type="button" class="link" data-places>Change</button></span></p>` : `<button type="button" class="open dash" data-go="#address">${icon('map-pin')}<b class="grow">First set your address on the map</b>${icon('plus')}</button>`}<button class="btn wide" ${me?.lat != null ? '' : 'disabled'}>Start and invite neighbours</button></form>`}
      <section class="card stack"><h3>Got a code from a neighbour?</h3><form id="gcode" class="row flat"><input class="field grow" name="code" required minlength="6" maxlength="6" placeholder="ABC234" autocapitalize="characters" autocomplete="off" aria-label="Gali order code"><button class="btn">Open</button></form></section></div></main>`);
  };
  const load = async () => { const n = await api('/api/gali/' + code); if (location.hash !== here) return; if (g && n.count > g.count) navigator.vibrate?.([20, 50, 20]); g = n; if (gali?.code === n.code) setGali(n.open ? n : null); redraw(); };
  app.oninput = (e) => { if (e.target.name === 'place') where0 = e.target.value; if (e.target.name === 'name') name = e.target.value; };
  app.onsubmit = (e) => { e.preventDefault(); const f = e.target; if (f.id === 'gcode') return go('#gali/' + f.code.value.trim().toUpperCase()); if (f.id !== 'gform') return; const a = place(); busy($('.btn.wide', f), async () => { const r = await api('/api/gali', { place: f.place.value, name: f.elements.name.value, slot: f.slot.value, lat: a.lat, lng: a.lng }); setGali(r); go('#gali/' + r.code); }); };
  app.onclick = (e) => { if (location.hash !== here) return; const b = e.target.closest('button'); if (!b) return; if (b.id === 'gjoin') { setGali(g); toast(`You joined ${g.by}'s Gali order`, null, 'bell'); go(lines().length ? '#cart' : '#all'); } else if (b.id === 'gcopy') navigator.clipboard?.writeText(galiLink(g)).then(() => toast('Link copied')).catch(() => oops('Could not copy the link')); else if (b.id === 'gleave') { setGali(null); toast('You left the Gali order', null, 'info'); redraw(); } };
  stop = () => { app.onclick = app.onsubmit = app.oninput = null; };
  if (!code) return redraw();
  app.innerHTML = `<main class="page">${bones(3, 160)}</main>`;
  load().then(() => { if (location.hash !== here) return; const end = live(`/api/gali/${code}/live`, () => load().catch(() => {})), was = stop; stop = () => { end(); was(); }; }).catch((e) => { if (location.hash === here) app.innerHTML = `<main class="page">${bar('Gali order')}${empty('ride', e.code === 404 ? 'We could not find this Gali order' : 'Could not load it', e.message, '#gali', 'Start your own')}</main>`; });
}

/* ---------- Aaj ki mandi: the shop's own photos of today's sabzi ---------- */
const seenStory = () => store.get('stories', []);
const storyRow = () => shop.stories.length ? `<section class="storyrow" data-key="stories"><div><h2>Aaj ki mandi</h2><p>Photos the shop took today</p></div><div class="rail">${shop.stories.map((s, i) => `<button data-story="${i}" class="${seenStory().includes(s.id) ? 'seen' : ''}" data-key="sr${s.id}"><span><img src="/img/${esc(s.img)}" alt="" loading="lazy"></span><small>${esc(s.product && P(s.product) ? title(P(s.product)) : clock(s.at))}</small></button>`).join('')}</div></section>` : '';
function openStory(i) {
  const l = shop.stories; let k = i, t = 0;
  const show = () => {
    const s = l[k], p = s.product && P(s.product); clearTimeout(t); store.set('stories', [s.id, ...seenStory().filter((x) => x !== s.id)].slice(0, 60));
    paint($('#sbox'), `<div class="sbars" data-key="x${s.id}">${l.map((_, n) => `<i class="${n < k ? 'full' : n === k ? 'now' : ''}"></i>`).join('')}</div><img class="sphoto" data-key="ph${s.id}" src="/img/${esc(s.img)}" alt="${esc(s.text || 'Today at the shop')}"><div class="stop2"><b>${esc(shop.name)}</b><span>${ago(s.at)}</span><button class="icon" data-close aria-label="Close">${icon('x')}</button></div><button class="sprev" id="sprev" aria-label="Photo before"></button><button class="snext" id="snext" aria-label="Next photo"></button><div class="sfoot">${s.text ? `<p>${esc(s.text)}</p>` : ''}${p ? `<div class="sprod"><span><b>${esc(title(p))}</b><br>${rs(p.price)} for ${esc(pack(p.size, p.unit))}</span>${step(p)}</div>` : ''}</div>`);
    $('#sprev').onclick = () => { if (k) { k--; show(); } }; $('#snext').onclick = next; if (!calm()) t = setTimeout(next, 6000);
  }, next = () => { if (k < l.length - 1) { k++; show(); } else closeSheet(); };
  openSheet('<div id="sbox"></div>', 'storybox', () => { clearTimeout(t); if (atHome()) redraw(); }); show();
}

/* ---------- Sabzi card: a stamp for every delivered order ---------- */
let stamps = store.get('stamps', 0); const setStamps = (n) => { stamps = n || 0; store.set('stamps', stamps); };
const STAMPS = ['tomato', 'carrot', 'brinjal', 'capsicum', 'corn', 'onion', 'broccoli', 'lemon', 'banana', 'pomegranate', 'okra', 'cabbage'];
function stampCard() {
  const n = shop.stampEvery; if (!n || !shop.stampGift) return ''; const have = user ? stamps % n : 0, full = user && stamps && !have;
  return `<section class="stampcard" data-key="stamp"><div class="shead"><b>Sabzi card</b><span>${full ? `Card full! ${rs(shop.stampGift)} is in your Gullak` : `${n - have} more ${n - have === 1 ? 'order' : 'orders'} for ${rs(shop.stampGift)}`}</span></div><ol style="--n:${Math.min(n, 5)}">${Array.from({ length: Math.min(n, 20) }, (_, i) => { const on = full || i < have; return `<li class="${on ? 'on' : ''}">${on ? `<img src="/products/${STAMPS[i % 12]}.webp" alt="Stamp ${i + 1}">` : i === n - 1 ? `<b>${rs(shop.stampGift)}</b>` : i + 1}</li>`; }).join('')}</ol>${user ? '' : '<button class="btn plain sm" data-go="#me">Log in to collect stamps</button>'}</section>`;
}

/* ---------- Mera hisaab: what you spend and save ---------- */
let spent = store.get('spent', {});
async function fillSpent() { // finished orders are kept, so each one is asked for only once
  const todo = store.get('orders', []).filter((t) => !spent[t]).slice(0, 25); let n = 0;
  await Promise.all(todo.map(async (t) => { const o = await api('/api/orders/' + t).catch((e) => e.code === 404 ? { status: 'cancelled' } : null); if (!o) return; if (o.status === 'delivered') { spent[t] = { at: o.delivered, total: o.total, off: o.discount, pot: o.gullak, items: o.items.map((i) => [i.product_id, i.name, i.qty * i.price]) }; n++; } else if (o.status === 'cancelled') { spent[t] = { at: 0 }; n++; } }));
  if (n) store.set('spent', spent); return n;
}
const monthKey = (t) => { const d = new Date(t); return d.getFullYear() * 12 + d.getMonth(); };
const inMonth = (m) => Object.entries(spent).filter(([t, o]) => o.at && store.get('orders', []).includes(t) && monthKey(o.at) === m).map(([t, o]) => ({ ...o, ...store.get('saves', {})[t] }));
const sumOf = (l, k) => l.reduce((a, o) => a + (o[k] || 0), 0);
function budgetLine(extra) { const b = store.get('monthBudget', 0); if (!b) return ''; const used = sumOf(inMonth(monthKey(Date.now())), 'total') + extra; return `<button class="open" data-go="#hisaab">${icon('wallet')}<span class="grow"><b>${used > b ? `${rs(used - b)} over this month's budget` : `${rs(b - used)} of your budget is left after this`}</b><br><span class="small soft">Your sabzi budget: ${rs(b)} a month</span></span>${icon('chevron-right')}</button>`; }
function accountsPage() {
  redraw = () => {
    const now = monthKey(Date.now()), m = inMonth(now), total = sumOf(m, 'total'), b = store.get('monthBudget', 0), six = Array.from({ length: 6 }, (_, i) => now - 5 + i).map((k) => [new Date(Math.floor(k / 12), k % 12, 1).toLocaleDateString(LOCALE(), { month: 'short' }), sumOf(inMonth(k), 'total')]), top = Math.max(1, ...six.map((x) => x[1])), by = {};
    for (const o of m) for (const [id, n, a] of o.items) { by[id] ||= { n, a: 0, id }; by[id].a += a; } const most = Object.values(by).sort((x, y) => y.a - x.a).slice(0, 5), save = [['Coupons', sumOf(m, 'off')], ['Gullak', sumOf(m, 'pot')], ['Below market price', sumOf(m, 'mrp')], ['Free delivery', sumOf(m, 'ride')]].filter((x) => x[1]), saveAll = save.reduce((a, x) => a + x[1], 0);
    paint(app, `<main class="page wide2 hisaab">${bar('Mera hisaab')}<section class="hhero"><div><span>${new Date().toLocaleDateString(LOCALE(), { month: 'long' })} mein sabzi</span><b class="gbig">${rs(total)}</b><p>${plural(m.length, 'order')} delivered</p></div>${saveAll ? `<div class="hsave"><span>You saved</span><b>${rs(saveAll)}</b></div>` : ''}
      ${b ? `<div class="hbar ${total > b ? 'over' : ''}"><i style="width:${Math.min(100, total / b * 100)}%"></i></div><p class="hleft">${total > b ? `${rs(total - b)} over your budget of ${rs(b)}` : `${rs(b - total)} left of your ${rs(b)} budget`}</p>` : ''}</section>
      <div class="hcols"><form class="card stack" id="bform"><h3>${b ? 'Change' : 'Set'} your monthly budget</h3><div class="row flat"><span class="telbox grow"><i>₹</i><input name="b" type="number" inputmode="numeric" min="0" max="100000" step="50" value="${b || ''}" placeholder="2000" aria-label="Monthly sabzi budget"></span><button class="btn">Save</button></div><p class="soft small">Your basket then shows what is left before you order.</p></form>
      <section class="card"><h3>Last 6 months</h3><ol class="hmonths">${six.map(([n, v], i) => `<li title="${n}: ${rs(v)}"><b>${v ? rs(v) : ''}</b><i style="height:${v / top * 110}px" class="${i === 5 ? 'now' : ''}"></i><span>${n}</span></li>`).join('')}</ol></section>
      ${most.length ? `<section class="card"><h3>Where it went</h3>${most.map((x) => `<div class="hitem" data-key="h${x.id}"><span class="vspic">${P(x.id) ? thumb(P(x.id)) : ''}</span><span class="grow"><b>${esc(P(x.id) ? title(P(x.id)) : x.n)}</b><i style="width:${x.a / most[0].a * 100}%"></i></span><b>${rs(x.a)}</b></div>`).join('')}</section>` : ''}
      ${save.length ? `<section class="card"><h3>How you saved</h3>${save.map(([t, v]) => `<div class="sum"><span>${t}</span><b class="num green">${rs(v)}</b></div>`).join('')}</section>` : ''}${stampCard()}</div>
      ${m.length ? '' : `<p class="soft">Delivered orders are added here by themselves.</p>`}<p class="soft small">This page is made on your phone from your own orders.</p></main>`);
  };
  redraw(); fillSpent().then((n) => { if (n && location.hash === '#hisaab') redraw(); });
  app.onsubmit = (e) => { if (e.target.id !== 'bform') return; e.preventDefault(); store.set('monthBudget', Math.max(0, +e.target.b.value || 0)); toast('Budget saved'); redraw(); }; stop = () => { app.onsubmit = null; };
}

/* ---------- Kyun yahan se: the honest case for ordering here ---------- */
let trip = store.get('trip', { go: 40, mins: 45, times: 8 });
const tripSum = () => { const ride = shop.fee; return { money: trip.go * trip.times, hours: trip.mins * trip.times / 60, ride: ride * trip.times }; };
const hoursText = (h) => h < 1 ? `${Math.round(h * 60)} minutes` : `${h % 1 ? h.toFixed(1) : h} hours`;
const reasons = () => [
  ['Bhaav pehle, order baad mein', 'Every price is open. What you see is what you pay.', '#bhaav'],
  [`${rs(shop.freeAbove)} ke upar delivery free`, shop.galiMin ? `Or order with ${shop.galiMin} homes in your gali, and it is free for all.` : 'No handling, rain or rush charge at any time.', shop.galiMin ? '#gali' : '#all'],
  ...(shop.freshHours ? [['Kharab nikle to batao', `You have ${shop.freshHours} hours to tell us from your order.`, '']] : []),
  ['Parchi do, basket lo', 'Write or speak your list. No searching item by item.', '#parchi'],
  ['Budget aap tay karo', 'Say how much you want to spend, we fill the basket.', '#budget'],
];
const whyBand = () => `<section class="whyband" data-key="why"><div class="wrap"><div><h2>Sabzi yahin se kyun?</h2><ol>${reasons().slice(0, 4).map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ol><button class="btn" data-go="#kyun">See the full comparison</button></div><sabzi-art name="thela"></sabzi-art></div></section>`;
function whyPage() {
  redraw = () => {
    const t = tripSum(), f = shop.facts, wins = shop.products.filter((p) => p.stock && under(p)), all0 = shop.products.filter((p) => p.stock && rivals(p).length);
    const range = (k, label, min, max, st, say) => `<label class="wrange"><span>${label}<output>${say}</output></span><input type="range" name="${k}" min="${min}" max="${max}" step="${st}" value="${trip[k]}" style="--p:${(trip[k] - min) / (max - min) * 100}%"></label>`;
    paint(app, `<main class="why"><section class="yhero"><div class="wrap"><button class="icon" data-back aria-label="Go back">${icon('chevron-left')}</button><div><h1>Sabzi yahin se kyun?</h1><p>Do not take our word for it. Look at the bill, the time and the way it works.</p></div><sabzi-art name="thela"></sabzi-art></div></section>
      <div class="wrap whybody">${billsHtml()}
      <section class="tarika" data-key="ways3"><h2>Teen tarike, ek sabzi</h2><div class="t3scroll" tabindex="0" role="region" aria-label="Comparison of three ways to buy sabzi"><table><thead><tr><td></td><th scope="col">${esc(shop.name)}</th><th scope="col">Going to the bazaar</th><th scope="col">10 minute apps</th></tr></thead><tbody>
        ${[['When it comes', 'At the time you choose', 'When you go', 'In minutes, if they serve your area'],
          ['Your work', 'One list, then nothing', `About ${trip.mins} minutes each time`, 'Search item by item'],
          ['Choosing by hand', shop.freshHours ? `No. Not fresh? Tell us within ${shop.freshHours} hours` : 'No, the shop packs it', 'Yes, you pick each one', 'No'],
          ['Paying', 'Cash after you check the bag, or online', 'Cash or UPI', 'Cash or online'],
          ['A problem', shop.phone ? 'WhatsApp the shop directly' : 'Tell the shop from your order', 'Go back to the shop', 'Their help chat'],
          ['Best for', 'Sabzi for the day or the week', 'When you want to touch and choose', 'When you need it right now']].map(([h, ...c], i, l) => `<tr class="${i === l.length - 1 ? 'best' : ''}"><th scope="row">${h}</th>${c.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
      <section class="wcalc" data-key="calc"><h2>Bazaar jaane mein kitna lagta hai?</h2><div class="wtwo"><form id="tripf" class="stack">${range('go', 'Petrol or auto for one trip', 0, 200, 5, rs(trip.go))}${range('mins', 'Time for one trip', 10, 180, 5, `${trip.mins} min`)}${range('times', 'Trips in a month', 1, 30, 1, trip.times)}</form>
        <div class="wres"><div><span>Bazaar trips</span><b>${rs(t.money)}</b><small>and ${hoursText(t.hours)} of your time</small></div><div class="us"><span>Delivery from here</span><b>${rs(t.ride)}</b><small>or ₹0 when each basket is above ${rs(shop.freeAbove)}</small></div></div></div>
        <p class="wsay">${t.money > t.ride ? `You keep <b>${rs(t.money - t.ride)}</b> and <b>${hoursText(t.hours)}</b> every month.` : `The trip costs ${t.money === t.ride ? 'the same' : `${rs(t.ride - t.money)} less`}, but takes <b>${hoursText(t.hours)}</b> a month.`}</p><p class="small">The sliders start with example numbers. This is only the cost of getting the sabzi home, not the sabzi itself.</p></section>
      <section class="wlist" data-key="list"><h2>Aur fayde</h2><ol>${reasons().map(([a, b, go]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span>${go ? `<button class="link" data-go="${go}">Open${icon('chevron-right')}</button>` : ''}</li>`).join('')}</ol></section>
      ${all0.length > 2 && wins.length ? `<section class="wprice" data-key="price"><h2>${wins.length} of ${all0.length} items are cheaper here</h2><p>than every price we checked in other apps and the bazaar. We show the ones where we are not, too.</p><button class="btn haldi" data-go="#bhaav">Open Bhaav check</button></section>` : ''}
      ${f.delivered || f.stars ? `<section class="realnums" data-key="facts"><h2>Our real numbers</h2><div>${f.delivered ? `<span><b>${f.delivered}</b>orders delivered</span><span><b>${f.onTime}%</b>came on time</span>` : ''}${f.stars ? `<span><b>${f.stars}</b>out of 5, from ${f.ratings} ratings</span>` : ''}</div></section>` : ''}
      ${shop.story ? `<section class="wstory" data-key="story"><h2>From the shop</h2><p>${esc(shop.story)}</p></section>` : ''}
      <button class="btn wide wgo" data-go="#all">Start with today's sabzi</button></div></main>`);
  };
  redraw(); let raf = 0; app.oninput = (e) => { if (e.target.form?.id !== 'tripf') return; trip = { ...trip, [e.target.name]: +e.target.value }; store.set('trip', trip); cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); }; stop = () => { app.oninput = null; cancelAnimationFrame(raf); };
}

/* ---------- the four quick ways on the home page ---------- */
const ways = () => `<div class="ways"><button class="way y-parchi" data-go="#parchi"><span class="wt"><b>Parchi do, sabzi lo</b><small>Write, paste or speak your list. We fill the basket.</small></span><span class="lines" aria-hidden="true">aadha kilo tamatar<br>1 kilo aloo<br>dhaniya 10 ka<br><em>हरी मिर्च 100 ग्राम</em></span></button>
  <button class="way y-budget" data-go="#budget"><span class="wt"><b>${rs(Math.max(200, Math.ceil(shop.minOrder / 50) * 50))} mein tokri</b><small>You set the money</small></span><img src="/art/tokri.webp" alt="" loading="lazy"></button>
  <button class="way y-week" data-go="#weekly"><span class="wt"><b>Hafte ki tokri</b><small>Same day, every week</small></span><sabzi-art name="door"></sabzi-art></button>
  ${shop.galiMin ? `<button class="way y-gali" data-go="#gali"><span class="wt"><b>Gali order</b><small>${shop.galiMin} homes order together, delivery is free for all</small></span>${street(4, ['Asha', 'Imran', 'Meena'], 'mini')}</button>` : `<button class="way y-dish" data-go="#dishes"><span class="wt"><b>Aaj kya banega?</b><small>Pick a dish, get everything it needs</small></span><sabzi-art name="cook"></sabzi-art></button>`}</div>`;
document.addEventListener('click', (e) => { const b = e.target.closest('[data-story]'); if (b && shop) openStory(+b.dataset.story); });
