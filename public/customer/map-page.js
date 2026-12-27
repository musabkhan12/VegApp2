'use strict';
/* ---------- the Nanded map page: every gali, what is near it, and whether we deliver there ---------- */
const GROUPS = [['Hospitals', 'hospital', ['hospital', 'medical']], ['Schools', 'school', ['school']], ['Temples and masjids', 'temple', ['temple', 'mosque', 'gurudwara', 'church']], ['Shops', 'store', ['shop', 'beauty', 'garage']], ['Food', 'utensils', ['food']], ['Banks and offices', 'landmark', ['bank', 'office', 'police', 'work']], ['Hotels and halls', 'hotel', ['hotel', 'hall', 'cinema']], ['Petrol', 'fuel', ['fuel']]];
const KINDNAME = { hospital: 'Hospital or clinic', medical: 'Medical store', school: 'School or class', bank: 'Bank or ATM', fuel: 'Petrol pump', police: 'Police', office: 'Office', park: 'Park', cinema: 'Cinema', hotel: 'Hotel', food: 'Food', monument: 'Monument', shop: 'Shop', train: 'Railway', bus: 'Bus stop', mosque: 'Masjid', church: 'Church', temple: 'Temple', gurudwara: 'Gurudwara', hall: 'Function hall', gym: 'Gym', beauty: 'Salon', garage: 'Vehicles', work: 'Business', gali: 'Gali', area: 'Colony', fort: 'Fort', ghat: 'Ghat', stadium: 'Stadium', statue: 'Statue', air: 'Airport' };
const awayText = (m) => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
const googlePhoto = (lat, lng) => `https://www.google.com/maps/@?api=1&map_action=map&center=${lat.toFixed(6)}%2C${lng.toFixed(6)}&zoom=19&basemap=satellite`;
function skyButton(map, box) { // street map or satellite photo, only when the shop has added its key
  if (!shop.sat || !map) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'skyb'; let on = false;
  const draw = () => { b.innerHTML = icon(on ? 'map' : 'layers') + (on ? 'Street map' : 'Satellite'); b.setAttribute('aria-pressed', on); }; draw(); box.append(b);
  b.onclick = () => { on = !on; map.city.satellite(map, on); box.classList.toggle('sat', on); draw(); };
}
function laneCard(r) { // everything we know about this lane. The number is ours: most lanes here have no official name on any free map
  const g = r.gali; if (!g) return ''; const mins = Math.max(1, Math.round(g.len / 75));
  return `<section class="gali"><div class="gsign"><span>Gali</span><b>G${g.no}</b></div><div class="grow"><b class="gt">${esc(g.name || `Gali G${g.no}`)}</b><p>${esc(g.area)}</p></div>
    <dl><div><dt>${icon('ruler')}Length</dt><dd>${g.len} m, ${mins} min walk</dd></div><div><dt>${icon('house')}Buildings</dt><dd>About ${g.homes}</dd></div>${g.joins.length ? `<div><dt>${icon('milestone')}Opens on</dt><dd>${esc(g.joins.join(', '))}</dd></div>` : ''}${g.more.length ? `<div><dt>${icon('split')}Meets</dt><dd>${g.more.slice(0, 6).map((n) => 'G' + n).join(', ')}</dd></div>` : ''}</dl>
    <p class="gnote">${icon('info')}<span>G${g.no} is our own number for this gali, so you and the rider mean the same one.</span></p></section>`;
}
function mapPage() {
  const start = place(), at = start?.lat ? [start.lat, start.lng] : [shop.lat, shop.lng]; let map, dot, me, wait, n = 0, list = [], group = null, turn = 0;
  app.innerHTML = `<main class="citypage"><section class="cmap"><div class="map" data-keep></div><div class="asearch"><div class="apill"><button type="button" class="icon" data-back aria-label="Go back">${icon('arrow-left')}</button><input id="cq" placeholder="Search a gali, colony or shop" aria-label="Search in Nanded" autocomplete="off" enterkeyhint="search"><button type="button" class="icon" id="cx" aria-label="Clear" hidden>${icon('x')}</button></div><div id="phits"></div></div>
    <div class="cgroups" role="group" aria-label="Show on the map">${GROUPS.map(([t, i, k], j) => `<button type="button" class="chip" data-group="${j}" aria-pressed="false">${icon(i)}${t}</button>`).join('')}</div><button type="button" class="btn" id="cgps">${icon('locate-fixed')}Where am I?</button></section>
    <aside class="cside" id="cside"><div class="cintro"><sabzi-art name="ride" class="desk"></sabzi-art><h1>Nanded, gali by gali</h1><p>Tap any house, gali or shop on the map to see what it is, what is near it and if we deliver there.</p></div></aside></main>`;
  const side = $('#cside'), mark = (lat, lng) => { if (!map?.ml) return; if (!dot) { const e = document.createElement('div'); e.className = 'droppin'; e.innerHTML = '<svg viewBox="0 0 48 60" aria-hidden="true"><path d="M24 58S4 38 4 22a20 20 0 0 1 40 0c0 16-20 36-20 36z" fill="#cf3426" stroke="#fff" stroke-width="3"/><circle cx="24" cy="22" r="8" fill="#fff"/></svg>'; dot = new map.ml.Marker({ element: e, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(map); } else dot.setLngLat([lng, lat]); };
  const show = async (lat, lng, hit) => {
    mark(lat, lng); const k = ++turn; side.classList.add('wait'); const r = await api(`/api/around/${lat.toFixed(5)},${lng.toFixed(5)}`).catch((e) => ({ bad: e.message })); if (k !== turn || !side.isConnected) return; side.classList.remove('wait');
    const km = shop.lat === null ? null : kmBetween(lat, lng, shop.lat, shop.lng), yes = km !== null && km <= shop.radiusKm, name = hit?.name || r.road || (r.gali && `Gali G${r.gali.no}`) || (r.area ? `A gali in ${r.area}` : 'This place'), near = (r.near || []).filter((x) => x.name !== hit?.name);
    map?.city?.pickGali(map, r.gali?.line);
    side.innerHTML = r.bad || r.inside === false ? `<div class="cintro"><h2>${r.bad ? 'Could not look this up' : 'Outside Nanded'}</h2><p>${esc(r.bad || 'Our map and our delivery cover only Nanded.')}</p></div>` : `<div class="chead">${hit?.kind ? `<span class="tag">${esc(KINDNAME[hit.kind] || 'Place')}</span>` : ''}<h2>${esc(name)}</h2>${hit?.hi ? `<p class="chi">${esc(hit.hi)}</p>` : ''}<p class="soft">${esc([r.road !== name && r.road, r.area, 'Nanded'].filter(Boolean).join(', '))}</p></div>
      ${km === null ? '' : `<p class="cdel ${yes ? 'yes' : 'no'}">${icon(yes ? 'bike' : 'circle-x')}<span><b>${yes ? 'We deliver here' : 'Too far for us now'}</b><br>${km.toFixed(1)} km from the shop${yes && nextSlot() ? `. Next: ${esc(nextSlot())}` : ''}</span></p>`}
      ${laneCard(r)}${near.length ? `<h3>Close by</h3><ul class="cnear">${near.map((x, i) => `<li><button type="button" data-near="${i}"><span class="grow"><b>${esc(x.name)}</b>${x.hi ? ` <span class="soft">${esc(x.hi)}</span>` : ''}<br><span class="soft small">${esc(KINDNAME[x.kind] || '')}</span></span><span class="num">${awayText(x.m)}</span></button></li>`).join('')}</ul>` : ''}
      <div class="cacts">${yes ? `<button type="button" class="btn wide" id="cuse">${icon('map-pin')}Deliver to this place</button>` : ''}<a class="btn plain wide" target="_blank" rel="noopener" href="${googlePhoto(lat, lng)}">${icon('satellite')}See the satellite photo on Google</a></div>`;
    side.querySelectorAll('[data-near]').forEach((b) => { b.onclick = () => { const x = near[+b.dataset.near]; fly(x.lat, x.lng, 18); show(x.lat, x.lng, x); }; });
    if ($('#cuse')) $('#cuse').onclick = () => { store.set('pinned', { lat, lng }); location.hash = '#address'; };
    side.scrollTop = 0;
  };
  const fly = (lat, lng, zoom) => map?.flyTo?.({ center: [lng, lat], zoom, duration: calm() ? 0 : 1100 });
  makeMap($('.cmap .map'), at[0], at[1], 16.2, { corner: 'bottom-right', sat: shop.sat }).then((m) => {
    map = m; if (!m) return; if (shop.lat !== null) { zone(m, shop.lat, shop.lng, shop.radiusKm); const s = document.createElement('div'); s.className = 'shoppin'; s.innerHTML = icon('store'); s.title = shop.name; new m.ml.Marker({ element: s }).setLngLat([shop.lng, shop.lat]).addTo(m); }
    skyButton(m, $('.cmap'));
    const layers = () => ['sight', 'own', 'spots1', 'spots2', 'spots3', 'spots4', 'small', 'area'].filter((l) => m.getLayer(l));
    m.on('click', (e) => { const b = 6, f = m.queryRenderedFeatures([[e.point.x - b, e.point.y - b], [e.point.x + b, e.point.y + b]], { layers: layers() })[0]; if (f) { const [lng, lat] = f.geometry.coordinates; show(lat, lng, { name: f.properties.name, hi: f.properties.hi, kind: f.layer.id === 'area' ? 'area' : f.layer.id === 'small' ? (f.properties.road ? 'gali' : 'area') : f.properties.kind }); } else show(e.lngLat.lat, e.lngLat.lng); });
    m.on('mousemove', (e) => { m.getCanvas().style.cursor = m.queryRenderedFeatures(e.point, { layers: layers() }).length ? 'pointer' : ''; });
    if (group !== null) pickGroup(group);
  });
  const pickGroup = (j) => { group = j; app.querySelectorAll('[data-group]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.group === j && j !== null)); if (map?.isStyleLoaded || map?.getLayer) map.city.onlyKinds(map, j === null ? null : GROUPS[j][2]); if (j !== null && map && map.getZoom() < 14) map.easeTo({ zoom: 14.5 }); };
  $('.cgroups').onclick = (e) => { const b = e.target.closest('[data-group]'); if (b) pickGroup(group === +b.dataset.group ? null : +b.dataset.group); };
  $('#cgps').onclick = (e) => busy(e.currentTarget, async () => { const [a, b, acc] = await locate(); if (map && !map.inCity(a, b)) return toast('You are outside Nanded right now', null, 'info'); if (map) { const el = document.createElement('div'); el.className = 'me'; me?.remove(); me = new map.ml.Marker({ element: el }).setLngLat([b, a]).addTo(map); } fly(a, b, acc > 400 ? 15.5 : 18); show(a, b); });
  const q = $('#cq'), hits = $('#phits'), draw = (l, none) => { list = l; hits.innerHTML = l.map((p, i) => `<button type="button" class="rowhit" data-hit="${i}">${icon(SPOT[p.kind] || 'map-pin')}<span><b>${esc(p.name)}</b>${p.hi ? ` <span class="soft">${esc(p.hi)}</span>` : ''}<br><span class="soft small">${esc([p.area, 'Nanded'].filter(Boolean).join(', '))}</span></span></button>`).join('') || (none ? '<p class="soft small">Nothing found. Try a colony or landmark close to it.</p>' : ''); };
  q.oninput = () => { clearTimeout(wait); $('#cx').hidden = !q.value; wait = setTimeout(async () => { const t = q.value.trim().replace(/[/?#%]/g, ' ').slice(0, 80), k = ++n; if (t.length < 2) return draw([]); const r = await api('/api/city-search/' + encodeURIComponent(t)).catch(() => ({ places: [] })); if (k === n && q.isConnected) draw(r.places, true); }, 130); };
  const pick = (p) => { n++; draw([]); q.value = p.name; q.blur(); fly(p.lat, p.lng, ['area', 'village'].includes(p.kind) ? 16.4 : 18); show(p.lat, p.lng, { ...p, kind: p.kind === 'road' ? 'gali' : p.kind === 'village' ? 'area' : p.kind }); };
  q.onkeydown = (e) => { if (e.key === 'Enter' && list[0]) { e.preventDefault(); pick(list[0]); } else if (e.key === 'Escape') draw([]); };
  $('#cx').onclick = () => { q.value = ''; $('#cx').hidden = true; n++; draw([]); q.focus(); }; hits.onclick = (e) => { const b = e.target.closest('[data-hit]'); if (b) pick(list[+b.dataset.hit]); };
  if (start?.lat) show(start.lat, start.lng);
  stop = () => { clearTimeout(wait); map?.remove?.(); map = null; };
}
