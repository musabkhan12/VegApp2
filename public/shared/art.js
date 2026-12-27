'use strict';
/* Our own animated pictures. <sabzi-art name="ride"> stacks a few transparent layers and moves them with transforms only, which the graphics chip
   does by itself, so scrolling stays smooth. A picture off the screen stands still, and so does everything when the phone asks for less motion.
   Each layer: [name, left %, top %, width %, movement, turning point x %, y %]. Drawn by us, see tools/art/. */
const SCENES = {"ride": [
  ["back",9.06,38.93,81.88],
  ["cloud",15.94,17.26,18.33,"drift",-86.93,-164.77],
  ["cloud2",71.25,10.71,14.17,"drift2",-502.94,-134.33],
  ["lamp",3.85,40.0,94.9,"pass",-4.06,-86.38],
  ["ground",5.0,84.4,90.0],
  ["wheelb",19.17,70.36,13.54,"spin",50.0,50.0],
  ["wheelf",60.73,70.36,13.54,"spin",50.0,50.0],
  ["scarf",29.48,28.21,11.77,"flap",97.35,72.22],
  ["rider",10.94,14.76,62.5,"bob",57.5,117.79],
],"thela": [
  ["back",9.06,38.93,81.88],
  ["cloud",71.15,8.81,15.0,"drift",-474.31,-104.23],
  ["ground",5.0,34.17,94.69],
  ["roof",26.35,20.71,62.29,"sway",50.0,15.22],
  ["man",10.42,18.33,16.46,"breathe",43.04,98.61],
  ["wave",20.0,30.71,20.52,"wave",16.75,70.87],
],"cook": [
  ["back",9.06,11.07,81.88],
  ["woman",20.0,18.21,25.0,"breathe",55.0,100.0],
  ["counter",9.38,49.88,81.25],
  ["stir",34.48,36.19,30.94,"stir",9.76,22.01],
  ["v0",57.4,37.5,5.21,"toss",74.0,270.0],
  ["v1",63.44,28.81,7.4,"toss2",38.03,239.08],
  ["v2",71.46,37.26,3.54,"toss3",-10.29,190.28],
  ["v3",53.12,31.19,4.48,"toss4",104.65,293.75],
  ["steam",75.0,28.21,2.5,"steam",50.0,96.49],
  ["ground",5.0,85.71,90.0],
],"otp": [
  ["back",4.17,38.93,89.38],
  ["cloud",12.4,13.21,16.67,"drift",-74.37,-138.75],
  ["ground",5.0,17.14,90.0],
  ["person",23.75,18.93,22.81,"breathe",38.36,98.94],
  ["bubble",65.62,10.71,28.44,"pop",23.08,100.0],
],"door": [
  ["back",5.0,21.07,90.0],
  ["woman",59.06,21.79,18.75,"breathe",50.0,100.0],
  ["rider",19.06,17.14,17.5,"breathe",50.0,98.97],
  ["bag",20.21,37.5,46.67,"give",53.46,38.27],
  ["heart1",38.54,28.33,4.79,"rise",50.0,63.04],
  ["heart2",47.19,22.74,3.12,"rise2",50.0,63.33]]};
const SCENE_CSS = `:host{display:block;position:relative;aspect-ratio:640/560;contain:layout paint}img{position:absolute;height:auto;display:block;will-change:auto}
:host([name=ride]) .s{position:absolute;inset:0;-webkit-mask:linear-gradient(90deg,#0000,#000 9%,#000 91%,#0000);mask:linear-gradient(90deg,#0000,#000 9%,#000 91%,#0000)}
.m{animation:var(--n) var(--d,3s) var(--e,ease-in-out) infinite;animation-play-state:paused}:host(.run) .m{animation-play-state:running;will-change:transform}
.spin{--n:spin;--d:.7s;--e:linear}.bob{--n:bob;--d:.46s}.flap{--n:flap;--d:.5s}.drift{--n:drift;--d:9s}.drift2{--n:drift;--d:12s}.pass{--n:pass;--d:5.200s;--e:linear}.wave{--n:wave;--d:1.500s}.sway{--n:sway;--d:4s}.breathe{--n:breathe;--d:3.200s}
.stir{--n:stir;--d:1.400s}.toss{--n:toss;--d:1.700s;--e:cubic-bezier(.3,0,.7,1)}.toss2{--n:toss;--d:1.700s;--e:cubic-bezier(.3,0,.7,1);animation-delay:-.420s}.toss3{--n:toss;--d:1.700s;--e:cubic-bezier(.3,0,.7,1);animation-delay:-.900s}.toss4{--n:toss;--d:1.700s;--e:cubic-bezier(.3,0,.7,1);animation-delay:-1.300s}
.steam{--n:steam;--d:2.600s;--e:ease-out}.pop{--n:pop;--d:4.500s}.give{--n:give;--d:2.400s}.rise{--n:rise;--d:2.800s;--e:ease-out}.rise2{--n:rise;--d:2.800s;--e:ease-out;animation-delay:-1.300s}
@keyframes spin{to{transform:rotate(360deg)}}@keyframes bob{50%{transform:translateY(-.9%) rotate(.35deg)}}@keyframes flap{50%{transform:rotate(-13deg) scaleY(.82)}}@keyframes drift{50%{transform:translateX(26%)}}@keyframes pass{to{transform:translateX(-110%)}}
@keyframes wave{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(9deg)}}@keyframes sway{50%{transform:rotate(.7deg)}}@keyframes breathe{50%{transform:scaleY(1.012)}}@keyframes stir{25%{transform:rotate(3deg)}50%{transform:rotate(1deg) translateX(3%)}75%{transform:rotate(-3deg)}}
@keyframes toss{0%,100%{transform:translateY(62%) rotate(-30deg)}50%{transform:translateY(-78%) rotate(150deg)}}@keyframes steam{0%{transform:translateY(18%) scaleY(.6);opacity:0}40%{opacity:.9}100%{transform:translateY(-34%) scaleY(1.15);opacity:0}}
@keyframes pop{0%{transform:scale(0)}7%{transform:scale(1.12)}11%,88%{transform:scale(1)}50%{transform:translateY(-4%)}95%,100%{transform:scale(0)}}@keyframes give{50%{transform:translateY(-2.500%) rotate(1.500deg)}}@keyframes rise{0%{transform:translateY(60%) scale(.3);opacity:0}30%{opacity:1}100%{transform:translateY(-150%) scale(1.1);opacity:0}}
@media(prefers-reduced-motion:reduce){.m{animation:none}}`;
const seen = window.IntersectionObserver && new IntersectionObserver((l) => l.forEach((e) => e.target.classList.toggle('run', e.isIntersecting)), { rootMargin: '40px' });
customElements.define('sabzi-art', class extends HTMLElement {
  static observedAttributes = ['name'];
  connectedCallback() { this.draw(); seen?.observe(this); }
  disconnectedCallback() { seen?.unobserve(this); }
  attributeChangedCallback(k, a, b) { if (this.shadowRoot && a !== b) this.draw(); }
  draw() {
    const n = this.getAttribute('name'), root = this.shadowRoot || this.attachShadow({ mode: 'open' }); this.setAttribute('aria-hidden', 'true');
    const img = ([l, x, y, w, m, ox, oy], more = '') => `<img src="/art/m-${n}-${l}.webp" alt="" decoding="async" class="${m ? 'm ' + m : ''}" style="left:${x}%;top:${y}%;width:${w}%${m ? `;transform-origin:${ox}% ${oy}%` : ''}${more}">`;
    root.innerHTML = `<style>${SCENE_CSS}</style><div class="s">${(SCENES[n] || []).map((l) => img(l) + (l[4] === 'pass' ? img([l[0], l[1] + l[3] * 1.1, ...l.slice(2)]) : '')).join('')}</div>`;
  }
});
/* The name of the shop with a tomato that jumps from letter to letter and squashes them. <sabzi-logo text="Meri Sabzi"> */
customElements.define('sabzi-logo', class extends HTMLElement {
  connectedCallback() {
    const root = this.shadowRoot || this.attachShadow({ mode: 'open' }), t = [...(this.getAttribute('text') || 'Sabzi')].slice(0, 18); this.setAttribute('role', 'img'); this.setAttribute('aria-label', t.join(''));
    root.innerHTML = `<style>:host{display:inline-block;position:relative;font:800 clamp(38px,11vw,64px)/1 Anek,sans-serif;padding-top:.8em;white-space:pre}span{display:inline-block;transform-origin:50% 88%}svg{position:absolute;left:0;top:0;width:.46em;height:.46em;margin-left:-.23em;will-change:transform}</style>${t.map((c) => `<span>${c === '<' ? '&lt;' : c === '&' ? '&amp;' : c}</span>`).join('')}<svg viewBox="0 0 40 40"><circle cx="20" cy="23" r="16" fill="#ff4b33"/><path d="M20 10c-9-8-13 2-13 2 6-2 9 1 13 3 4-2 7-5 13-3 0 0-4-10-13-2z" fill="#3fc06c"/><circle cx="14" cy="19" r="3.500" fill="#fff" opacity=".7"/></svg>`;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    requestAnimationFrame(() => { const em = parseFloat(getComputedStyle(this).fontSize), s = [...root.querySelectorAll('span')].filter((x) => x.textContent.trim()), at = s.map((x) => x.offsetLeft + x.offsetWidth / 2), step = 210, all = step * s.length;
      const frames = []; at.forEach((x, i) => { const n = at[(i + 1) % at.length]; frames.push({ transform: `translate(${x}px,${.44 * em}px) scale(1.25,.72)`, offset: i / at.length, easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: `translate(${(x + n) / 2}px,${i === at.length - 1 ? -.2 * em : 0}px) scale(1) rotate(180deg)`, offset: (i + .5) / at.length, easing: 'cubic-bezier(.6,0,.8,.3)' }); }); frames.push({ ...frames[0], offset: 1 });
      root.querySelector('svg').animate(frames, { duration: all, iterations: Infinity });
      s.forEach((x, i) => x.animate([{ transform: 'scale(1.14,.7)', offset: 0, easing: 'ease-out' }, { transform: 'scale(.94,1.1)', offset: .55 / s.length }, { transform: 'none', offset: Math.min(.98, 1.2 / s.length) }, { transform: 'none', offset: 1 }], { duration: all, delay: step * i, iterations: Infinity })); });
  }
});
