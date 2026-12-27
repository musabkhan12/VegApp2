'use strict';
/* ---------- language: asked once on the first visit, and in My account ---------- */
function langSheet(first) {
  openSheet(`<div class="langsheet"><sabzi-art name="thela"></sabzi-art><h2 data-raw>${first ? 'भाषा चुनें · भाषा निवडा · Language' : LANGS[LANG]}</h2>${langButtons()}<p class="soft small">You can change it any time in My account.</p></div>`, 'low', () => { if (store.get('lang', null) === null) store.set('lang', LANG); });
}
document.addEventListener('click', (e) => {
  if (e.target.closest?.('[data-langs]')) langSheet(); else if (e.target.closest?.('[data-lang]') && sheet.open) closeSheet();
});
const askLang = () => { if (store.get('lang', null) === null && (location.hash || '#') === '#' && !sheet.open) langSheet(true); };

/* ---------- log in with a code from an SMS ---------- */
const code = { on: null, pw: false, phone: '', step: 'phone', isNew: false, again: 0, test: false }; let codeTick;
async function codeReady() { if (code.on === null) { code.on = false; code.on = (await api('/api/me/otp').catch(() => ({}))).on === true; if (location.hash === '#me' && !user) redraw(); } }
function codeForm() {
  const nice = code.phone.replace(/(\d{5})(\d{5})/, '$1 $2');
  if (code.step === 'phone') return `<form class="card stack codef" id="otpf" data-key="p"><h2>Log in or create an account</h2><label class="f">Mobile number${tel(code.phone || place()?.phone, 'autocomplete="tel-national" required')}</label><button class="btn">Send me a code</button><button type="button" class="linkbtn" data-usepw>Use a password instead</button></form>`;
  return `<form class="card stack codef" id="otpc" data-key="c"><h2>Enter the 6 digit code</h2><p class="soft"><span>${code.test ? 'Test mode: the code is in the black server window, not in an SMS.' : `Sent by SMS to +91 ${nice}`}</span> <button type="button" class="linkbtn in" data-newphone>Change number</button></p>
    <label class="f codebox"><span class="sr">6 digit code</span><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" required ${code.isNew ? `value="${esc(code.typed)}" readonly` : ''}><i aria-hidden="true">${'<u></u>'.repeat(6)}</i></label>
    ${code.isNew ? '<label class="f">Your name<input name="name" autocomplete="name" required minlength="2" maxlength="60"></label>' : ''}
    <button class="btn">${code.isNew ? 'Create account' : 'Log in'}</button><p class="center small" id="again"></p></form>`;
}
function codeWire(done) {
  const f = $('#otpf'), g = $('#otpc'); clearInterval(codeTick);
  const send = async () => { const r = await api('/api/me/otp', { phone: code.phone }); code.again = Date.now() + r.wait * 1000; code.test = r.test; code.step = 'code'; code.isNew = false; redraw(); $('#otpc input')?.focus(); };
  if (f) f.onsubmit = (e) => { e.preventDefault(); code.phone = digits(f.phone.value); busy($('.btn', f), send); };
  if (g) {
    const i = g.elements.code, n = g.elements.name;
    const show = () => g.querySelectorAll('u').forEach((u, k) => { u.textContent = i.value[k] || ''; u.className = k === i.value.length ? 'now' : i.value[k] ? 'has' : ''; });
    i.oninput = () => { i.value = i.value.replace(/\D/g, ''); show(); if (i.value.length === 6 && !code.isNew) g.requestSubmit(); }; show();
    g.onsubmit = (e) => { e.preventDefault(); busy($('.btn', g), async () => {
      const r = await api('/api/me/otp/check', { phone: code.phone, code: i.value, ...(n ? { name: n.value } : {}) });
      if (r.isNew) { code.isNew = true; code.typed = i.value; redraw(); $('#otpc [name=name]')?.focus(); return; }
      code.step = 'phone'; code.isNew = false; code.typed = ''; await done(r);
    }); };
    const tick = () => { const a = $('#again'); if (!a) return clearInterval(codeTick); const s = Math.ceil((code.again - Date.now()) / 1000); if (s > 0) { a.textContent = `New code in ${s} seconds`; return; } clearInterval(codeTick); a.innerHTML = '<button type="button" class="linkbtn">Send a new code</button>'; $('button', a).onclick = (e) => busy(e.currentTarget, send); };
    codeTick = setInterval(tick, 1000); tick();
  }
  document.querySelectorAll('[data-usepw],[data-newphone],[data-usecode]').forEach((b) => { b.onclick = () => { if ('newphone' in b.dataset) code.step = 'phone'; else code.pw = 'usepw' in b.dataset; code.isNew = false; redraw(); }; });
}

/* ---------- one small question a day: guess today's price. No prize and no pressure, only a count of days. ---------- */
function guessOf() {
  const list = shop.products.filter((p) => p.stock && p.price >= 15); if (list.length < 6) return null;
  const n = Math.floor((Date.now() + 198e5) / 864e5), p = list[(n * 7) % list.length], gap = Math.max(5, Math.round(p.price * .25 / 5) * 5), at = n % 3;
  return { n, p, picks: [0, 1, 2].map((k) => p.price + (k - at) * gap).map((x) => Math.max(5, x)) };
}
function guessCard() {
  const g = guessOf(); if (!g) return ''; const s = store.get('guess', { day: 0, run: 0, pick: 0 }), done = s.day === g.n, right = done && s.pick === s.was;
  return `<section class="guess" data-key="guess"><span class="gpic">${thumb(g.p)}</span><div class="grow"><small>Guess the price</small><h2>${esc(title(g.p))}, ${esc(pack(g.p.size, g.p.unit))}</h2>
    ${done ? `<p>${right ? 'Right! You know your sabzi.' : `Close! Today it is ${rs(s.was)}.`}</p><p class="run">${icon('flame')}<span>${plural(s.run, 'day')} in a row</span></p><button class="btn sm" data-open="${g.p.id}">See it</button>` : `<p>What does it cost here today?</p><div class="picks">${g.picks.map((x) => `<button data-guess="${x}">${rs(x)}</button>`).join('')}</div>`}</div></section>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-guess]'); if (!b || !shop) return; const g = guessOf(), s = store.get('guess', { day: 0, run: 0 });
  store.set('guess', { day: g.n, run: s.day === g.n - 1 ? s.run + 1 : 1, pick: +b.dataset.guess, was: g.p.price }); redraw();
});
