'use strict';
/* English, Hindi and Marathi.
   The pages are written in English. This file changes every visible text to the chosen language, using public/lang/<lang>.js.
   Those files are made by tools/lang/build.js from tools/lang/texts.txt. Loaded before common.js.
   A text that starts with KEEP stays as it is, for example the English name under a Hindi one. */
const LANGS = { en: 'English', hi: 'हिंदी', mr: 'मराठी' }, KEEP = '\u2060';
const LANG = (() => { try { const l = JSON.parse(localStorage.getItem('lang')); return LANGS[l] ? l : 'en'; } catch { return 'en'; } })();
document.documentElement.lang = LANG;
document.write(`<script src="/lang/${LANG}.js"><\/script>`);

let T = (s) => s; // T('Add') gives the text in the chosen language
function setLang(l) { try { localStorage.setItem('lang', JSON.stringify(l)); } catch { /* private mode */ } location.reload(); }
const langButtons = () => `<div class="langs" role="group" aria-label="Language">${Object.entries(LANGS).map(([k, v]) => `<button type="button" data-lang="${k}" lang="${k}" aria-pressed="${k === LANG}"><b data-raw>${v}</b><span data-raw>${{ en: 'Fresh vegetables', hi: 'ताज़ी सब्ज़ी', mr: 'ताजी भाजी' }[k]}</span></button>`).join('')}</div>`;
document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-lang]'); if (b && b.dataset.lang !== LANG) setLang(b.dataset.lang); });
function startLang({ words = {}, forms = [] }) { // called by the language file
  const exact = new Map(Object.entries(words)), seen = new Map(), latin = /[A-Za-z]/;
  const rules = forms.map(([re, out, bit]) => [new RegExp(re, 's'), out, bit]);
  const fill = (out, m) => { let n = 0; return out.replace(/\{(-?\d+)?\}/g, (_, k) => { const v = m[k === undefined ? ++n : k < 0 ? m.length + +k : +k] ?? ''; return v && translate(v, 1); }); };
  // "7 AM to 10 AM" is "सुबह 7 से 10 बजे" in Hindi
  const DAYPART = { hi: ['सुबह', 'दोपहर', 'शाम', 'रात', 'से', 'बजे'], mr: ['सकाळी', 'दुपारी', 'संध्याकाळी', 'रात्री', 'ते', 'वाजता'] }[LANG];
  const part = (t, ap) => { const h = parseInt(t, 10) % 12 + (ap === 'PM' ? 12 : 0); return DAYPART[h < 12 ? 0 : h < 16 ? 1 : h < 19 ? 2 : 3]; };
  const time = (s) => DAYPART && s.replace(/(\d{1,2}(?::\d\d)?) ?(AM|PM)(?: (?:to|-|–) (\d{1,2}(?::\d\d)?) ?(AM|PM))?/gi, (_, a, x, b, y) => { x = x.toUpperCase(); if (!b) return `${part(a, x)} ${a} ${DAYPART[5]}`; y = y.toUpperCase(); return `${part(a, x)} ${a} ${DAYPART[4]} ${part(b, y) === part(a, x) ? '' : part(b, y) + ' '}${b}${LANG === 'hi' ? ' बजे' : ''}`; });
  const find = (s, inside, raw0 = s) => {
    if (exact.has(s)) return exact.get(s);
    if (inside && /^[a-z]/.test(s)) { const up = exact.get(s[0].toUpperCase() + s.slice(1)); if (up) return up; }
    if (DAYPART && /\d ?(AM|PM)\b/i.test(s)) { const t = time(s); if (!latin.test(t)) return t; s = t; if (exact.has(s)) return exact.get(s); }
    for (const [re, out, bit] of rules) { if (!s.includes(bit)) continue; const m = re.exec(s); if (m) return fill(out, m); }
    if (s.length > 400) return null;
    for (const [cut, glue] of [[/(?<=[.!?])\s+/, ' '], [/,\s+/, ', ']]) { // several sentences, or a list
      const parts = s.split(cut); if (parts.length < 2) continue;
      const done = parts.map((p) => !latin.test(p) ? p : find(p, 1)); if (glue === ' ' ? done.every((x) => x !== null) : done.some((x, i) => x !== null && x !== parts[i])) return done.map((x, i) => x ?? parts[i]).join(glue);
    }
    return s === raw0 ? null : s;
  };
  function translate(raw, inside) {
    if (raw[0] === KEEP || !latin.test(raw)) return raw;
    let v = seen.get(raw); if (v !== undefined) return v;
    const s = raw.replace(/[\s\u00a0]+/g, ' ').trim(), hit = find(s, inside);
    v = hit === null ? raw : raw.match(/^\s*/)[0] + hit + raw.match(/\s*$/)[0];
    if (seen.size > 4000) seen.clear(); seen.set(raw, v); return v;
  }
  T = (s) => translate(String(s));
  const ATTRS = ['aria-label', 'placeholder', 'title', 'alt'], SKIP = /^(SCRIPT|STYLE|TEXTAREA|svg|CANVAS)$/;
  const text = (n) => { const v = translate(n.data); if (v !== n.data) n.data = v; };
  const walk = (n) => {
    if (n.nodeType === 3) return text(n);
    if (n.nodeType !== 1 && n.nodeType !== 11) return;
    if (n.nodeType === 1) { if (/^(SCRIPT|STYLE)$/.test(n.tagName)) return; for (const a of ATTRS) { const v = n.getAttribute(a); if (v) { const t = translate(v); if (t !== v) n.setAttribute(a, t); } } if (n.tagName === 'TEXTAREA' || SKIP.test(n.tagName) || 'raw' in (n.dataset || {})) return; }
    for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
  };
  startLang.dom = walk; // common.js calls this before it draws, so nothing is drawn twice
  const more = new MutationObserver((list) => { for (const m of list) { if (m.type === 'childList') m.addedNodes.forEach((n) => { if (!n.parentElement?.closest('[data-raw],textarea,svg,.maplibregl-map')) walk(n); }); else if (m.type === 'characterData') { if (!m.target.parentElement?.closest('[data-raw],textarea')) text(m.target); } else walk1(m.target, m.attributeName); } });
  const walk1 = (n, a) => { const v = n.getAttribute(a); if (v) { const t = translate(v); if (t !== v) n.setAttribute(a, t); } };
  const begin = () => { walk(document.body); more.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTRS }); };
  if (document.body && document.readyState !== 'loading') begin(); else document.addEventListener('DOMContentLoaded', begin);
}
