'use strict';
// Makes public/lang/{en,hi,mr}.js from texts.txt. Run it after changing texts.txt: node tools/lang/build.js
// One text per line: English | Hindi | Marathi. {} is a value, and {2} in a translation means the second value.
// A line that starts with "en:" replaces a Hinglish title for people who read English.
const fs = require('node:fs'), path = require('node:path');
const lines = fs.readFileSync(path.join(__dirname, 'texts.txt'), 'utf8').split(/\r?\n/).filter((l) => l && l[0] !== '#');
const out = { en: { words: {}, forms: [] }, hi: { words: {}, forms: [] }, mr: { words: {}, forms: [] } };
const safe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SHORT = new Set(['Add {}', 'Add {}, {}', 'Take {}', ', {} km, about {} min', 'On {}.', '{} for {}, {}', 'See {}', '{} × {}', 'on {}', 'All {}', 'per {}']); // short texts whose value may be a word
function put(lang, from, to) {
  const o = out[lang]; if (!to) return;
  if (!from.includes('{}')) { o.words[from] ??= to; return; }
  const bits = from.split('{}'), solid = bits.join('').replace(/[^A-Za-z]/g, '').length, any = solid >= 4 || SHORT.has(from) ? '(.+?)' : '([\\d.,₹–-]+)';
  const re = '^' + bits.map(safe).join(any).replaceAll('(.+?)(.+?)', '(\\S+?(?=[,.]?(?:\\s|$)))(.*?)') + '$', bit = bits.map((b) => b.trim()).sort((a, b) => b.length - a.length)[0];
  o.forms.push([re, to, bit, solid]);
}
for (const l of lines) {
  if (l.startsWith('en:')) { const [a, b] = l.slice(3).split('|').map((x) => x.trim()); put('en', a, b); continue; }
  const [a, hi, mr] = l.split('|'); put('hi', a, hi); put('mr', a, mr);
}
fs.mkdirSync(path.join(__dirname, '../../public/lang'), { recursive: true });
for (const [k, o] of Object.entries(out)) {
  o.forms = o.forms.sort((a, b) => b[3] - a[3]).map(([re, to, bit]) => [re, to, bit]);
  fs.writeFileSync(path.join(__dirname, `../../public/lang/${k}.js`), `/* made by tools/lang/build.js */\nstartLang(${JSON.stringify(o)});\n`);
  console.log(k, Object.keys(o.words).length, 'texts and', o.forms.length, 'with values');
}
