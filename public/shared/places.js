'use strict';
/* Places in Nanded: the search box, the "nothing found" help, the forms to add or correct a place, and the last look at the gate.
   Used by the address page, the map page and Admin > Places. */
const KINDNAME = { gali: 'Gali or road', road: 'Gali or road', area: 'Colony', village: 'Village', society: 'Housing society', market: 'Market', vegmarket: 'Vegetable market', hall: 'Function hall', mosque: 'Masjid or dargah', temple: 'Mandir', gurudwara: 'Gurudwara', church: 'Church', vihara: 'Buddha vihar', hospital: 'Hospital or clinic', medical: 'Medical store', school: 'School or class', college: 'College', food: 'Food', hotel: 'Hotel or lodge', grocery: 'Kirana shop', shop: 'Shop', bus: 'Bus stop', train: 'Railway station', public: 'Government or public office', office: 'Office', police: 'Police', bank: 'Bank or ATM', fuel: 'Petrol pump', park: 'Park', cinema: 'Cinema', monument: 'Monument', gym: 'Gym', beauty: 'Salon', garage: 'Vehicles', work: 'Business', fort: 'Fort', ghat: 'Ghat', stadium: 'Stadium', statue: 'Statue', air: 'Airport', place: 'Place' };
const KINDICON = { area: 'map-pinned', village: 'map-pinned', society: 'building-2', road: 'navigation', gali: 'navigation', shop: 'store', grocery: 'store', market: 'shopping-bag', vegmarket: 'shopping-basket', food: 'utensils', hospital: 'hospital', medical: 'hospital', school: 'school', college: 'school', mosque: 'landmark', temple: 'landmark', gurudwara: 'landmark', church: 'landmark', vihara: 'landmark', hall: 'users-round', hotel: 'hotel', fuel: 'fuel', bank: 'indian-rupee', public: 'building', office: 'building', park: 'leaf' };
const FORMKINDS = ['gali', 'area', 'society', 'market', 'vegmarket', 'hall', 'mosque', 'temple', 'gurudwara', 'church', 'vihara', 'hospital', 'medical', 'school', 'college', 'food', 'hotel', 'grocery', 'shop', 'bus', 'train', 'public', 'police', 'bank', 'fuel', 'park'];
const awayText = (m) => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
const PIN_SVG = '<svg viewBox="0 0 48 60" aria-hidden="true"><path d="M24 58S4 38 4 22a20 20 0 0 1 40 0c0 16-20 36-20 36z" fill="#cf3426" stroke="#fff" stroke-width="3"/><circle cx="24" cy="22" r="8" fill="#fff"/></svg>';
/* Three honest levels. "numbered" is one of our own gali numbers. */
const PSTATUS = { verified: ['circle-check', 'Checked by the shop'], community: ['users-round', 'Added by a customer, not checked yet'], unverified: ['circle-help', 'From free map data, not checked yet'], numbered: ['info', 'Our own gali number'] };
const statusLine = (p) => PSTATUS[p?.status] ? `<p class="pstat ${p.status}">${icon(PSTATUS[p.status][0])}<span><b>${PSTATUS[p.status][1]}</b>${p.source && p.status !== 'numbered' ? `<br><span class="small">Source: <span data-raw>${esc(p.source)}</span>${p.updated ? `. Updated: ${esc(new Date(p.updated + 'T00:00').toLocaleDateString(typeof LOCALE === 'function' ? LOCALE() : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}` : ''}</span>` : ''}</span></p>` : '';
const placeLine = (p) => [KINDNAME[p.kind], p.area].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('<i class="dotsep"></i>');
const hitHtml = (p, i) => `<button type="button" class="rowhit" data-hit="${i}">${icon(KINDICON[p.kind] || 'map-pin')}<span class="grow"><b>${esc(p.name)}</b>${p.hi || p.ur ? ` <span class="soft">${esc(p.hi || p.ur)}</span>` : ''}${p.status === 'verified' ? `<i class="okmark" title="Checked by the shop">${icon('circle-check')}</i>` : ''}<br><span class="soft small hitline">${placeLine(p)}</span>${p.showAddress && p.address ? `<br><span class="soft small">${esc(p.address)}</span>` : ''}</span>${p.m === undefined ? '' : `<span class="num small">${awayText(p.m)}</span>`}</button>`;
const recentPlaces = () => store.get('placesSeen', []);
const seenPlace = (p) => { if (p.name) store.set('placesSeen', [{ id: p.id, name: p.name, hi: p.hi, kind: p.kind, area: p.area, address: p.address, pin: p.pin, lat: p.lat, lng: p.lng, status: p.status }, ...recentPlaces().filter((x) => x.name !== p.name || x.area !== p.area)].slice(0, 6)); };
const NEARBY = [['Hospital', 'hospital near me'], ['Medical store', 'medical near me'], ['Vegetable market', 'vegetable market near me'], ['Mandir', 'mandir near me'], ['Masjid', 'masjid near me'], ['Gurudwara', 'gurudwara near me'], ['Church', 'church near me'], ['Function hall', 'function hall near me'], ['Bus stop', 'bus stop near me'], ['School', 'school near me']];

/* The search box. o: input, hits, wipe, at() gives [lat, lng] or null, locate() asks the phone, known (places for an empty box), pick(p), add(name) */
function placeSearch(o) {
  const { input, hits, wipe } = o, kept = new Map(); let list = [], turn = 0, wait, spot = o.at?.() || null;
  const clean = () => input.value.replace(/[/?#%]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80), clear = () => { list = []; hits.innerHTML = ''; };
  const rows = (title, l) => { if (!l?.length) return ''; const n = list.length; list.push(...l); return `${title ? `<p class="soft small">${title}</p>` : ''}${l.map((p, i) => hitHtml(p, n + i)).join('')}`; };
  const draw = (r, text) => {
    list = [];
    if (r.needPlace && !r.places.length && !r.here) r = { ...r, missing: true };
    const ask = r.needPlace ? `<button type="button" class="rowhit" data-here>${icon('locate-fixed')}<span class="grow"><b>Use my location</b><br><span class="soft small">To show what is near you</span></span></button>` : '';
    if (!r.missing) { const top = rows(r.around ? `Near ${esc(r.around)}` : '', r.places); hits.innerHTML = ask + top; return; }
    hits.innerHTML = `${ask}<p class="pnone"><b>We could not find “<span data-raw>${esc(text)}</span>”</b><br><span class="soft small">It may be missing from our map. We never guess a place.</span></p><div class="pacts"><button type="button" class="chip" data-drop>${icon('map-pin')}Drop a pin</button>${o.add ? `<button type="button" class="chip" data-add>${icon('plus')}Add this place</button>` : ''}<button type="button" class="chip" data-send>${icon('share-2')}Share my location</button></div>${rows('Addresses that name it', r.inAddress?.map((p) => ({ ...p, showAddress: true })))}${rows(r.guess ? 'Did you mean' : `Others of this type`, r.more)}`;
  };
  const empty = () => { list = []; if (document.activeElement !== input) return clear(); hits.innerHTML = `${rows('Recent searches', recentPlaces())}<p class="soft small">Near me</p><div class="pacts near">${NEARBY.map(([t, q]) => `<button type="button" class="chip" data-ask="${q}">${t}</button>`).join('')}</div>${rows('Known places in Nanded', o.known)}`; };
  const get = async (t, deep) => { const at = spot && /near|pass|paas|jawal|locality|location|पास|जवळ|नज़?दीक|क़?रीब|इलाका|परिसर|قریب|پاس|نزدیک|علاقہ/i.test(t) ? '/' + spot.map((x) => x.toFixed(4)).join(',') : '', key = t.toLowerCase() + at + (deep ? '!' : ''); if (!kept.has(key)) { if (kept.size > 80) kept.clear(); kept.set(key, await api(`/api/${deep ? 'find-place' : 'city-search'}/${encodeURIComponent(t)}${deep ? '' : at}`)); } return kept.get(key); };
  const look = async (deep) => {
    const t = clean(), n = ++turn; if (t.length < 2) return empty();
    try { const r = await get(t, deep); if (n !== turn || !input.isConnected) return; if (r.here && spot) { clear(); return o.here?.(spot); } draw(r, t); } catch (e) { if (n === turn && deep) oops(e.message); }
  };
  const near = async () => { const [a, b] = await locate(); spot = [a, b]; o.found?.(a, b); look(); };
  const pick = (p) => { turn++; clear(); input.value = p.name; input.blur(); if (wipe) wipe.hidden = false; seenPlace(p); o.pick(p); };
  input.oninput = () => { clearTimeout(wait); if (wipe) wipe.hidden = !input.value; wait = setTimeout(look, 160); };
  input.onfocus = () => { spot = spot || o.at?.() || null; if (!input.value) empty(); }; input.onblur = () => setTimeout(() => { if (!input.value && document.activeElement !== input && !hits.contains(document.activeElement)) clear(); }, 200);
  input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(wait); const first = hits.querySelector('.pnone') ? null : list[0]; if (first) pick(first); else look(clean().length > 2); } else if (e.key === 'Escape') clear(); };
  if (wipe) wipe.onclick = () => { input.value = ''; wipe.hidden = true; turn++; clear(); input.focus(); };
  hits.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset, t = clean();
    if (d.hit) return pick(list[+d.hit]);
    if (d.ask) { input.value = T(b.textContent); if (wipe) wipe.hidden = false; const say = d.ask; const go = async () => { const n = ++turn, r = await get(say); if (n === turn) draw(r, say); }; return busy(b, async () => { if (!spot) { const [a, c] = await locate(); spot = [a, c]; o.found?.(a, c); } await go(); }); }
    if ('here' in d) return busy(b, near);
    if ('drop' in d) { turn++; clear(); input.blur(); o.drop?.(); }
    if ('add' in d) { turn++; clear(); input.blur(); o.add(t); }
    if ('send' in d) busy(b, async () => { const [a, c] = await locate(); await sharePlace({ name: '', lat: a, lng: c }); });
  };
  return { clear, end() { clearTimeout(wait); turn++; } };
}
/* Share a place as a link that opens our map at that point */
async function sharePlace(p) {
  const url = `${location.origin}/#map/${p.lat.toFixed(6)},${p.lng.toFixed(6)}`, text = [p.name, p.address || p.area, 'Nanded'].filter(Boolean).join(', ');
  if (navigator.share) try { await navigator.share({ title: p.name || 'Nanded', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Link copied. Send it to anyone.'); } catch { openSheet(`<div class="stack" style="padding:20px 0"><h2>Share this place</h2><label class="f">Copy this link<input readonly value="${esc(url)}" onfocus="this.select()"></label></div>`); }
}
/* A small map with a fixed pin in the middle: the map moves under it */
function pinMap(box, lat, lng, zoom = 17.4) {
  const at = { lat, lng }; let map = null, dead = false; box.innerHTML = `<div class="map" data-keep></div><div class="cross">${PIN_SVG}<i></i></div>`;
  makeMap($('.map', box), lat, lng, zoom, { flat: true, corner: 'bottom-right' }).then((m) => { if (dead) return m?.remove(); map = m; m?.on('move', () => { const c = m.getCenter(); at.lat = c.lat; at.lng = c.lng; }); });
  return { at, end() { dead = true; map?.remove(); map = null; } };
}
/* The form to add or correct a place. more = extra fields for the shop, foot = its buttons, send(values, button) */
function placeForm({ title, intro = '', p, more = '', foot, send, gone }) {
  openSheet(`<div class="sheethead"><h2>${title}</h2><button type="button" class="icon" data-close aria-label="Close">${icon('x')}</button></div><form class="stack placeform" id="plf">${intro}
    <div class="pinbox" id="plm"></div><p class="soft small">Move the map until the pin is exactly on the place.</p>
    <label class="f">Name of the place<input name="name" required minlength="2" maxlength="80" value="${esc(p.name || '')}" placeholder="MK Function Hall"></label>
    <label class="f">What is it?<select name="kind">${FORMKINDS.map((k) => `<option value="${k}" ${k === (p.kind === 'road' ? 'gali' : p.kind) ? 'selected' : ''}>${KINDNAME[k]}</option>`).join('')}</select></label>
    <label class="f">Address (optional)<input name="address" maxlength="200" value="${esc(p.address || '')}"></label>
    <label class="f">PIN code (optional)<input name="pin" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" value="${esc(p.pin || '')}"></label>${more}<div class="foot">${foot}</div></form>`, 'tall', () => { pin.end(); gone?.(); });
  const pin = pinMap($('#plm'), p.lat, p.lng), f = $('#plf');
  f.onsubmit = (e) => { e.preventDefault(); const b = e.submitter || $('.foot .btn', f), v = Object.fromEntries(new FormData(f)); busy(b, () => send({ ...v, lat: +pin.at.lat.toFixed(6), lng: +pin.at.lng.toFixed(6) }, b)); };
}
/* A customer sends a missing place or a correction. The shop checks it before it goes on the map */
function tipForm(what, p) {
  placeForm({ title: what === 'fix' ? 'Correct this place' : 'Add a missing place', p, intro: '<p class="soft">The shop checks every tip before it goes on the map.</p>',
    more: `<label class="f">${what === 'fix' ? 'What is wrong?' : 'How can we find it? (optional)'}<textarea name="note" rows="2" maxlength="300" ${what === 'fix' ? 'required minlength="3"' : ''}></textarea></label>`, foot: '<button type="button" class="btn plain" data-close>Close</button><button class="btn grow">Send to the shop</button>',
    send: async (v) => { await api('/api/places/tip', { ...v, what, id: p.id }); closeSheet(); toast('Thank you. The shop will check it.'); } });
}
/* The last look: is the pin really on the gate? Answers true or false */
function gateCheck(a) {
  const d = document.createElement('dialog'); d.className = 'ask gate';
  d.innerHTML = `<h2>Is this your gate?</h2><div class="pinbox"></div><div class="gatead"><b>${esc(a.address)}</b><br><span class="soft small num">${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}</span></div><p class="soft small">The rider comes to this pin. A wrong pin means a late delivery.</p><div class="two"><button class="btn plain" value="">Move the pin</button><button class="btn" value="1">Yes, this is my gate</button></div>`;
  document.body.append(d); d.showModal(); const pin = pinMap($('.pinbox', d), a.lat, a.lng, 18.4); $('.pinbox', d).classList.add('still');
  return new Promise((ok) => { d.addEventListener('close', () => { pin.end(); ok(d.returnValue === '1'); setTimeout(() => d.remove(), 300); }); d.addEventListener('click', (e) => { const b = e.target.closest('button[value]'); if (b) d.close(b.value); }); });
}
