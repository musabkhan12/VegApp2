// The Nanded map: its colours, its place badges and the hand-drawn icons of the main sights. The map data itself comes from /tiles (see map/nanded.db).
export const CITY = { bounds: [[77.2, 19.05], [77.42, 19.25]], center: [77.3155, 19.1545] };
export const inCity = (lat, lng) => lat >= 19.05 && lat <= 19.25 && lng >= 77.2 && lng <= 77.42;
const GLYPH = {
  hospital: '<path d="M4 9a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h4a1 1 0 0 1 1 1v4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-4a1 1 0 0 1 1-1h4a2 2 0 0 0 2-2v-2a2 2 0 0 0-2-2h-4a1 1 0 0 1-1-1V4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4a1 1 0 0 1-1 1z"/>',
  medical: '<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7"/><path d="m8.5 8.5 7 7"/>',
  school: '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
  bank: '<path d="M10 18v-7"/><path d="M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M3 22h18"/><path d="M6 18v-7"/>',
  fuel: '<path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 4 0v-6.998a2 2 0 0 0-.59-1.42L18 5"/><path d="M14 21V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16"/><path d="M2 21h13"/><path d="M3 9h11"/>',
  police: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  office: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
  park: '<path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0"/><path d="M7 16v6"/><path d="M13 19v3"/><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"/>',
  cinema: '<path d="m12.296 3.464 3.02 3.956"/><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m6.18 5.276 3.1 3.899"/>',
  hotel: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/><path d="M12 4v6"/><path d="M2 18h20"/>',
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7"/>',
  monument: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/><path d="M15 3v18"/>',
  shop: '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
  train: '<path d="M8 3.1V7a4 4 0 0 0 8 0V3.1"/><path d="m9 15-1-1"/><path d="m15 15 1-1"/><path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z"/><path d="m8 19-2 3"/><path d="m16 19 2 3"/>',
  bus: '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2s-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
  mosque: '<path d="M18 5h4"/><path d="M20 3v4"/><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>',
  church: '<path d="M10 9h4"/><path d="M12 7v5"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="m18 9 3.52 2.147a1 1 0 0 1 .48.854V19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6.999a1 1 0 0 1 .48-.854L6 9"/><path d="M6 21V7a1 1 0 0 1 .376-.782l5-3.999a1 1 0 0 1 1.249.001l5 4A1 1 0 0 1 18 7v14"/>',
  temple: '<path d="M12 2v3M12 5c-3 3-4 6-4.500 9h9c-.5-3-1.500-6-4.500-9zM5 14h14v7H5zM10 21v-4h4v4"/>',
  hall: '<path d="M4 21V9l8-6 8 6v12"/><path d="M9 21v-6a3 3 0 0 1 6 0v6"/><path d="M2 21h20"/>',
  gym: '<path d="M6.500 6.500v11M17.500 6.500v11M3 9v6M21 9v6M6.500 12h11"/>',
  beauty: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.120 15.880M14.470 14.480 20 20M8.120 8.120 12 12"/>',
  garage: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.700-1.500-1.900L18 10l-2.700-3.400A2 2 0 0 0 13.700 6H6.300a2 2 0 0 0-1.700 1L2.300 11.500c-.2.300-.3.700-.3 1V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  work: '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
  grocery: '<path d="M4 7h16l-1.500 12a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z"/><path d="M8 7a4 4 0 0 1 8 0"/>', vegmarket: '<path d="M4 11h16l-2 9H6z"/><path d="M8 11c0-4 2-6 4-6s4 2 4 6"/><path d="M12 5c0-2 1-3 3-3"/>', market: '<path d="M4 9l1.500-5h13L20 9"/><path d="M4 9a2.700 2.700 0 0 0 5.300 0 2.700 2.700 0 0 0 5.400 0A2.700 2.700 0 0 0 20 9"/><path d="M5 12v9h14v-9M10 21v-5h4v5"/>',
  society: '<path d="M4 21V6l8-3v18M12 9h8v12"/><path d="M8 8v.1M8 12v.1M8 16v.1M16 13v.1M16 17v.1M2 21h20"/>', college: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.500V17c3 2.500 9 2.500 12 0v-5.500M22 9v6"/>', public: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M3 10l9-6 9 6z"/>', vihara: '<path d="M12 2v3M7 9c0-3 2-4 5-4s5 1 5 4M4 13c0-2 1-4 3-4h10c2 0 3 2 3 4zM6 13v8h12v-8M10 21v-4a2 2 0 0 1 4 0v4"/>',
  stadium: '<ellipse cx="12" cy="12" rx="10" ry="7"/><ellipse cx="12" cy="12" rx="5" ry="3"/>', statue: '<circle cx="12" cy="5" r="2.500"/><path d="M8 21h8M10 18V9h4v9z"/>', fort: '<path d="M3 21V8h3v3h3V8h6v3h3V8h3v13zM10 21v-4a2 2 0 0 1 4 0v4"/>', ghat: '<path d="M3 8h6v4h6v4h6M3 20c2-1.500 4 1.500 6 0s4 1.500 6 0 4 1.500 6 0"/>', air: '<path d="M10 14 3 11l1-2 8 1 5-6c1-1 3-1 3 0s0 2-1 3l-5 4-1 9-2 1z"/>', area: '<path d="M3 21V11l6-5 6 5v10zM15 13h6v8M8 21v-5h2v5"/>', village: '<path d="M3 21V11l6-5 6 5v10zM15 13h6v8M8 21v-5h2v5"/>', place: '<path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/>',
  gurudwara: '<path d="M12 2v3M12 5c4 2.500 5 5 3.500 8h-7C7 10 8 7.500 12 5zM4 13h16v8H4zM10 21v-4a2 2 0 0 1 4 0v4"/>',
};
const COLOUR = { hospital: '#d64545', medical: '#d64545', school: '#7a5bb5', bank: '#4a6d8c', fuel: '#4a6d8c', police: '#34557d', office: '#5d6f7d', park: '#2f8f4e', cinema: '#a5487f', hotel: '#a5487f', food: '#d9772b', monument: '#8a6a3b', shop: '#3b7fc4', train: '#34557d', bus: '#34557d', mosque: '#2f7d6b', church: '#6b6f9c', temple: '#d9772b', gurudwara: '#d99a00', hall: '#a5487f', gym: '#5d6f7d', beauty: '#b8568f', garage: '#4a6d8c', work: '#76828c', grocery: '#2f8f4e', vegmarket: '#2f8f4e', market: '#3b7fc4', society: '#5d6f7d', college: '#7a5bb5', public: '#5d6f7d', vihara: '#8a5bb5', stadium: '#2f8f4e', statue: '#8a6a3b', fort: '#8a6a3b', ghat: '#3b7fc4', air: '#34557d', area: '#0b7f43', village: '#0b7f43', place: '#5d6f7d' };
const L = 'stroke="#23322a" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
const SIGHT = { // small drawings on a 48 by 48 sheet
  gurudwara: `<g ${L}><path fill="#fff" d="M8 40V26h32v14z"/><path fill="#f4b51e" d="M24 8c8 5 9 11 6 17H18c-3-6-2-12 6-17z"/><path fill="#f4b51e" d="M11 19c3 2 3 5 2 7H9c-1-2-1-5 2-7zM37 19c3 2 3 5 2 7h-4c-1-2-1-5 2-7z"/><path fill="none" d="M24 8V4M11 19v-3M37 19v-3"/><path fill="#e98a15" d="M24 4l6 1.800L24 8z"/><path fill="#8fc3e8" d="M20 40v-6a4 4 0 0 1 8 0v6zM12 40v-5a2 2 0 0 1 4 0v5zM32 40v-5a2 2 0 0 1 4 0v5z"/></g>`,
  temple: `<g ${L}><path fill="#f0a24a" d="M24 9c-5 6-8 11-9 18h18c-1-7-4-12-9-18z"/><path fill="none" d="M18.500 19h11M16.500 23.500h15M24 9V5"/><path fill="#e2503f" d="M24 5l6 2-6 2z"/><path fill="#fbe3bd" d="M10 27h28v13H10z"/><path fill="#7a4a21" d="M20 40v-7h8v7z"/></g>`,
  train: `<g ${L}><path fill="#e8dcc0" d="M5 25h38v15H5z"/><path fill="#cf3426" d="M3 25l6-9h30l6 9z"/><circle cx="24" cy="15" r="6" fill="#fff"/><path fill="none" d="M24 11.500V15l2.500 1.500"/><path fill="#8fc3e8" d="M10 30h6v10h-6zM21 30h6v10h-6zM32 30h6v10h-6z"/></g>`,
  bus: `<g ${L}><rect x="6" y="12" width="36" height="23" rx="4" fill="#cf3426"/><path fill="#d6ecfa" d="M10 16h8v8h-8zM20 16h8v8h-8zM30 16h8v8h-8z"/><path fill="none" stroke="#fff" d="M9 28.500h30"/><circle cx="14" cy="35" r="4" fill="#fff"/><circle cx="34" cy="35" r="4" fill="#fff"/></g>`,
  air: `<g ${L}><path fill="#fff" d="M6 27l4-2 7 1 9-7-13-9 4-1 17 6 6-4c3-2 6-1 5 1s-3 4-6 6l-2 18-3 1-4-14-9 5-1 6-3 1-2-6z"/><path fill="#3b7fc4" d="M6 27l4-2 7 1-6 3z"/></g>`,
  fort: `<g ${L}><path fill="#c98f5a" d="M6 40V18h4v4h4v-4h4v7h12v-7h4v4h4v-4h4v22z"/><path fill="#6b4423" d="M19 40v-6a5 5 0 0 1 10 0v6z"/><path fill="none" d="M10 29h4M34 29h4M10 35h3M35 35h3M12 18V9"/><path fill="#e98a15" d="M12 9l8 2.500-8 2.500z"/></g>`,
  ghat: `<g ${L}><path fill="#e8d3ae" d="M8 26h8v-5h8v-5h16v15H8z"/><path fill="#f0a24a" d="M29 16c0-5 2-7 4-9 2 2 4 4 4 9z"/><path fill="#7cc0e8" d="M4 31c4-3 6 2 10 0s6 2 10 0 6 2 10 0 6 2 10 0v9H4z"/><path fill="none" stroke="#fff" d="M9 36c3-1.500 5 1.500 8 0M24 36c3-1.500 5 1.500 8 0"/></g>`,
  stadium: `<g ${L}><ellipse cx="24" cy="27" rx="20" ry="13" fill="#d8dee3"/><ellipse cx="24" cy="26" rx="13" ry="7.500" fill="#5fb364"/><path fill="none" stroke="#fff" d="M24 18.500v15"/><path fill="none" d="M8 19V8M40 19V8"/><path fill="#ffc933" d="M5 5h6v4H5zM37 5h6v4h-6z"/></g>`,
  park: `<g ${L}><path fill="#8a5a2b" d="M15 28h3v12h-3zM31 30h3v10h-3z"/><circle cx="16.500" cy="20" r="10" fill="#5fb364"/><circle cx="32.500" cy="24" r="8" fill="#86c96b"/><path fill="none" d="M6 40h36"/></g>`,
  hospital: `<g ${L}><path fill="#fff" d="M9 40V14h30v26z"/><path fill="#d64545" d="M21 17h6v4h4v6h-4v4h-6v-4h-4v-6h4z"/><path fill="#8fc3e8" d="M20 40v-5h8v5z"/><path fill="none" d="M5 40h38"/></g>`,
  school: `<g ${L}><path fill="#f3dcb0" d="M6 24h36v16H6z"/><path fill="#cf5a3c" d="M14 24l10-10 10 10z"/><path fill="none" d="M24 14V6"/><path fill="#2f8f4e" d="M24 6l7 2-7 2.500z"/><path fill="#8fc3e8" d="M10 29h5v5h-5zM33 29h5v5h-5z"/><path fill="#7a4a21" d="M20 40v-9h8v9z"/></g>`,
  statue: `<g ${L}><path fill="#b9b2a5" d="M13 34h22v7H13z"/><path fill="#c98f5a" d="M13 33l2-9 6-2 3-5 5 1 5-5 3 4-3 5 1 11h-3l-2-7-7 1-2 6zM23 17l-2-6 4-3 3 4z"/><path fill="none" d="M27 11l7-5"/></g>`,
};
const pictures = new Map();
const badge = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="${COLOUR[k] || '#5d6f7d'}" stroke="#fff" stroke-width="4"/><g transform="translate(10.500 10.500) scale(.96)" fill="none" stroke="#fff" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round">${GLYPH[k]}</g></svg>`;
const sight = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="92" height="104" viewBox="0 0 92 104"><path d="M46 102 34 84h24z" fill="#fff"/><rect x="3" y="3" width="86" height="86" rx="28" fill="#fff" stroke="#23322a" stroke-opacity=".18" stroke-width="2"/><rect x="8" y="8" width="76" height="76" rx="23" fill="#fdf6e3"/><g transform="translate(10 9) scale(1.500)">${SIGHT[k]}</g></svg>`;
function picture(id) {
  if (!pictures.has(id)) pictures.set(id, new Promise((ok, no) => { const [t, k] = id.split('-'), i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml,' + encodeURIComponent(t === 'sight' ? sight(k) : badge(k)); }));
  return pictures.get(id);
}
export const ICONS = [...Object.keys(SIGHT).map((k) => 'sight-' + k), ...Object.keys(GLYPH).map((k) => 'spot-' + k)];
export const drawIcons = (map) => Promise.all(ICONS.map(async (id) => { const i = await picture(id); if (!map.hasImage(id)) map.addImage(id, i, { pixelRatio: 2 }); }));

const wide = (...z) => ['interpolate', ['exponential', 1.6], ['zoom'], ...z];
const by = (n) => ['<=', ['get', 'rank'], n];
const FONT = ['Anek'], halo = (c = '#fff', w = 1.6) => ({ 'text-halo-color': c, 'text-halo-width': w });
export const KINDS = Object.keys(GLYPH);
export function cityStyle(sat) {
  const line = (id, src, filter, color, width, more = {}) => ({ id, type: 'line', source: 'city', 'source-layer': src, ...(filter ? { filter } : {}), layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': color, 'line-width': width, ...more } });
  const text = (id, src, layout, paint, more = {}) => ({ id, type: 'symbol', source: 'city', 'source-layer': src, ...more, layout: { 'text-font': FONT, 'text-max-width': 8, ...layout }, paint });
  const spots = (id, minzoom, test) => text(id, 'place', { 'icon-image': ['concat', 'spot-', ['get', 'kind']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 13, .72, 17, 1], 'icon-padding': 5, 'symbol-sort-key': ['get', 'order'], 'text-field': ['get', 'name'], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 11.5, 18, 14], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.05, 'text-justify': 'auto', 'text-optional': true },
    { 'text-color': ['match', ['get', 'kind'], ...Object.entries(COLOUR).flat(), '#4a5a52'], ...halo('#fffffff0') }, { minzoom, ...(test ? { filter: test } : {}) });
  return {
    version: 8, name: 'Nanded',
    sources: { city: { type: 'vector', tiles: [location.origin + '/tiles/{z}/{x}/{y}.pbf'], minzoom: 9, maxzoom: 16, bounds: [77.2, 19.05, 77.42, 19.25], attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>, <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>' },
      picked: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, own: { type: 'geojson', data: location.origin + '/api/map-names' }, found: { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 46, clusterMaxZoom: 15 }, ...(sat ? { sky: { type: 'raster', tiles: [location.origin + '/sat/{z}/{x}/{y}'], tileSize: 256, minzoom: 10, maxzoom: 19, bounds: [77.2, 19.05, 77.42, 19.25], attribution: 'Powered by <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a> | Esri, Maxar, Earthstar Geographics, and the GIS User Community' } } : {}) },
    light: { anchor: 'viewport', color: '#fff', intensity: .25 },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': '#f4f5f3' } },
      { id: 'land', type: 'fill', source: 'city', 'source-layer': 'land', paint: { 'fill-color': ['match', ['get', 'kind'], 'park', '#c5e8c5', 'school', '#e9ebf7', 'hospital', '#fbe6e6', 'industry', '#eaebee', 'farm', '#e7f1da', 'rail', '#e6e7ee', '#f0f1ef'], 'fill-opacity': .9 } },
      { id: 'air', type: 'fill', source: 'city', 'source-layer': 'air', paint: { 'fill-color': '#d5d8e2' } },
      line('stream', 'stream', null, '#8fd0f2', wide(11, .8, 17, 7)),
      { id: 'water', type: 'fill', source: 'city', 'source-layer': 'water', paint: { 'fill-color': '#8fd0f2' } },
      { id: 'waterline', type: 'line', source: 'city', 'source-layer': 'water', paint: { 'line-color': '#76bfe6', 'line-width': 1 } },
      line('lane-edge', 'road', ['>=', ['get', 'rank'], 4], '#c9cfd6', wide(12, .5, 14, 2.6, 17, 13, 19, 34), { 'line-opacity': ['interpolate', ['linear'], ['zoom'], 13, .5, 15, 1] }),
      line('street-edge', 'road', ['==', ['get', 'rank'], 3], '#b9c1ca', wide(11, 1, 14, 5, 17, 19, 19, 46)),
      line('main-edge', 'road', by(2), '#e0982a', wide(9, 1, 14, 7.4, 17, 25, 19, 60)),
      line('lane', 'road', ['>=', ['get', 'rank'], 4], '#fff', wide(12, .3, 14, 1.8, 17, 10.5, 19, 30)),
      line('street', 'road', ['==', ['get', 'rank'], 3], '#fff', wide(11, .5, 14, 3.6, 17, 16, 19, 42)),
      line('main', 'road', by(2), '#ffd56b', wide(9, .6, 14, 5.4, 17, 21, 19, 54)),
      line('rail-bed', 'rail', null, '#8d93a0', wide(10, 1, 14, 3, 18, 8)),
      line('rail-ties', 'rail', null, '#fff', wide(10, .5, 14, 1.8, 18, 5), { 'line-dasharray': [3, 3] }),
      { id: 'picked0', type: 'line', source: 'picked', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0b7f43', 'line-width': wide(13, 4, 17, 17, 19, 38), 'line-opacity': .95 } },
      { id: 'picked', type: 'line', source: 'picked', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#c9f2d7', 'line-width': wide(13, 2, 17, 11, 19, 29) } },
      { id: 'houses', type: 'fill', source: 'city', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': ['match', ['get', 'tone'], 0, '#e4e6ea', 1, '#e9e8e4', 2, '#e1e4e9', '#eae6e1'], 'fill-outline-color': '#c3c8cf', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, .5, 15.5, 1] } },
      { id: 'houses3d', type: 'fill-extrusion', source: 'city', 'source-layer': 'building', minzoom: 15.5, layout: { visibility: 'none' }, paint: { 'fill-extrusion-color': ['match', ['get', 'tone'], 0, '#eceef1', 1, '#f1efea', 2, '#e8ebef', '#f2ede7'], 'fill-extrusion-height': ['match', ['get', 'tone'], 0, 5, 1, 7.5, 2, 4, 9], 'fill-extrusion-opacity': .85 } },
      ...(sat ? [{ id: 'sky', type: 'raster', source: 'sky', layout: { visibility: 'none' }, paint: { 'raster-fade-duration': 150 } }] : []),
      text('river-name', 'stream', { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['get', 'name'], 'text-size': 15, 'text-letter-spacing': .18 }, { 'text-color': '#2f7fa8', ...halo('#d8f0fb') }, { filter: ['==', ['get', 'kind'], 'river'] }),
      text('road-name', 'road', { 'symbol-placement': 'line', 'symbol-spacing': 320, 'text-field': ['get', 'name'], 'text-size': 12.5 }, { 'text-color': '#55606c', ...halo() }, { minzoom: 13, filter: ['has', 'name'] }),
      text('house-name', 'building', { 'text-field': ['get', 'name'], 'text-size': 11.5 }, { 'text-color': '#7a7361', ...halo('#f4f5f3') }, { minzoom: 16.5, filter: ['has', 'name'] }),
      spots('spots4', 16, ['>=', ['get', 'order'], 300]), spots('spots3', 15, ['all', ['>=', ['get', 'order'], 200], ['<', ['get', 'order'], 300]]), spots('spots2', 14, ['all', ['>=', ['get', 'order'], 100], ['<', ['get', 'order'], 200]]), spots('spots1', 13, ['<', ['get', 'order'], 100]),
      text('small', 'small', { 'text-field': ['get', 'name'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 12, 18, 15], 'symbol-sort-key': ['-', 0, ['get', 'n']], 'text-padding': 6 }, { 'text-color': ['match', ['get', 'road'], 1, '#6d6248', '#3d4f45'], ...halo('#fffffff0', 2) }, { minzoom: 15 }),
      { id: 'own', type: 'symbol', source: 'own', minzoom: 14, layout: { 'text-font': FONT, 'text-max-width': 8, 'icon-image': ['match', ['get', 'kind'], ['gali', 'area'], '', ['concat', 'spot-', ['get', 'kind']]], 'icon-size': .95, 'text-field': ['format', ['get', 'name'], {}, ['case', ['==', ['get', 'hi'], ''], '', ['concat', '\n', ['get', 'hi']]], { 'font-scale': .92 }], 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 12, 18, 15], 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.05, 'text-optional': true }, paint: { 'text-color': '#0b5c33', ...halo('#fff', 2.2) } },
      text('gali', 'gali', { 'symbol-placement': 'line', 'symbol-spacing': 260, 'text-field': ['concat', 'G', ['get', 'no']], 'text-size': ['interpolate', ['linear'], ['zoom'], 15.8, 10.5, 18, 14], 'text-padding': 3, 'text-max-angle': 40, 'text-letter-spacing': .04 }, { 'text-color': '#7b8794', ...halo('#fff', 1.8) }, { minzoom: 15.8 }),
      text('area', 'area', { 'text-field': ['get', 'name'], 'text-size': ['interpolate', ['linear'], ['zoom'], 11, ['match', ['get', 'size'], 3, 12.5, 11], 16, ['match', ['get', 'size'], 3, 20, 2, 17, 15]], 'text-letter-spacing': .02, 'symbol-sort-key': ['-', 0, ['get', 'size']], 'text-padding': 4 }, { 'text-color': '#3d4f45', 'text-opacity': ['interpolate', ['linear'], ['zoom'], 16.5, 1, 18, .55], ...halo('#ffffffd9', 2) }),
      text('sight', 'sight', { 'icon-image': ['concat', 'sight-', ['get', 'kind']], 'icon-anchor': 'bottom', 'icon-size': ['interpolate', ['linear'], ['zoom'], 10, .5, 13, .78, 17, 1.05], 'icon-padding': 0, 'symbol-sort-key': ['get', 'order'], 'text-field': ['step', ['zoom'], '', 12.5, ['format', ['get', 'name'], { 'font-scale': 1 }, '\n', {}, ['get', 'hi'], { 'font-scale': .92 }]], 'text-size': ['interpolate', ['linear'], ['zoom'], 12.5, 12, 17, 15], 'text-anchor': 'top', 'text-offset': [0, .15], 'text-optional': true, 'text-max-width': 9 }, { 'text-color': '#7a3d00', ...halo('#fffdf5', 2) }),
      { id: 'found', type: 'symbol', source: 'found', filter: ['!', ['has', 'point_count']], layout: { 'text-font': FONT, 'text-max-width': 9, 'icon-image': ['concat', 'spot-', ['get', 'kind']], 'icon-size': 1.05, 'icon-allow-overlap': true, 'text-field': ['step', ['zoom'], '', 14, ['get', 'name']], 'text-size': 13, 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 1.1, 'text-optional': true }, paint: { 'text-color': '#23322a', ...halo('#fff', 2.2) } },
      { id: 'found-many', type: 'circle', source: 'found', filter: ['has', 'point_count'], paint: { 'circle-color': '#0b7f43', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3, 'circle-radius': ['step', ['get', 'point_count'], 17, 10, 21, 40, 26, 120, 31] } },
      { id: 'found-count', type: 'symbol', source: 'found', filter: ['has', 'point_count'], layout: { 'text-font': FONT, 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 14, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } },
    ],
  };
}

// colours one gali, or none
export const pickGali = (map, line) => { const f = () => map.getSource('picked')?.setData({ type: 'FeatureCollection', features: line ? [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: line } }] : [] }); if (map.getSource('picked')) f(); else map.once('load', f); };
// satellite photo on or off: the drawn ground and houses hide, the names stay and turn white
const DRAWN = ['land', 'air', 'stream', 'water', 'waterline', 'lane-edge', 'street-edge', 'main-edge', 'houses', 'rail-bed', 'rail-ties'], THIN = ['lane', 'street', 'main'];
export function satellite(map, on) {
  if (!map.getLayer('sky')) return; map.setLayoutProperty('sky', 'visibility', on ? 'visible' : 'none');
  for (const id of [...DRAWN, ...THIN, 'houses3d']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on || (id === 'houses3d' && !map.getPitch()) ? 'none' : 'visible');
  for (const l of map.getStyle().layers) if (l.type === 'symbol' && l.id !== 'sight') { map.setPaintProperty(l.id, 'text-color', on ? '#fff' : cityStyle(true).layers.find((x) => x.id === l.id).paint['text-color']); map.setPaintProperty(l.id, 'text-halo-color', on ? '#10231add' : cityStyle(true).layers.find((x) => x.id === l.id).paint['text-halo-color']); }
}
// the places a customer asked for: near ones are joined into one circle with a number. Other names step back meanwhile
export function found(map, data) {
  const f = () => { map.getSource('found')?.setData(data || { type: 'FeatureCollection', features: [] }); for (const id of ['spots1', 'spots2', 'spots3', 'spots4', 'small']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', data ? 'none' : 'visible'); };
  if (map.getSource('found')) f(); else map.once('load', f);
}
// names the shop has closed or replaced do not show on the drawn map any more
export async function hideNames(map) {
  const r = await fetch('/api/map-names').then((x) => x.json()).catch(() => null); if (!r?.hide?.length) return;
  const f = () => { for (const id of ['spots1', 'spots2', 'spots3', 'spots4', 'small', 'area', 'sight']) if (map.getLayer(id)) { const b = map.getFilter(id), not = ['!', ['in', ['get', 'name'], ['literal', r.hide]]]; map.setFilter(id, b ? ['all', b, not] : not); } };
  if (map.getLayer('spots1')) f(); else map.once('load', f);
}
