// every catalog photo in the same brass-rimmed steel thali on a banana leaf
const {chromium}=require('playwright'),fs=require('fs');const P=process.argv[2]||'/home/user/w/sabzi-app/public/photos/';
const N='apple banana beetroot brinjal broccoli cabbage capsicum carrot chilli coriander corn cucumber garlic ginger guava lemon mango mushroom okra onion papaya peas pomegranate potato spinach tomato watermelon'.split(' ');
const POS={banana:'50% 40%',watermelon:'50% 60%'};
(async()=>{const b=await chromium.launch(),p=await(await b.newContext({viewport:{width:560,height:560}})).newPage();fs.mkdirSync('/tmp/a10/th',{recursive:true});
for(const n of N){const src='data:image/webp;base64,'+fs.readFileSync(P+n+'.webp').toString('base64');
await p.setContent(`<style>body{margin:0;background:transparent}.a{position:absolute;border-radius:50%}</style>
<svg style="position:absolute;inset:0" viewBox="0 0 560 560"><defs><linearGradient id="g" x1="0" x2="1" y2="0"><stop stop-color="#67c46b"/><stop offset=".5" stop-color="#2f9a51"/><stop offset="1" stop-color="#1c7a41"/></linearGradient><clipPath id="c"><path d="M280 -62C330 -20 420 60 440 280C420 500 330 580 280 622C230 580 140 500 120 280C140 60 230 -20 280 -62Z"/></clipPath></defs><g transform="rotate(-45 280 280)"><g clip-path="url(#c)"><path d="M100-70H460V640H100Z" fill="url(#g)"/>${Array.from({length:26},(_,i)=>`<path d="M280 ${-40+i*26}Q350 ${-66+i*26} 450 ${-84+i*26}M280 ${-40+i*26}Q210 ${-66+i*26} 110 ${-84+i*26}" stroke="#1d7a40" stroke-width="2.5" fill="none" opacity=".55"/>`).join('')}<path d="M280-62V622" stroke="#c3ea9d" stroke-width="7"/></g></g></svg>
<div class="a" style="inset:46px;box-shadow:0 14px 22px #0a2c1f55,0 3px 5px #0a2c1f55;background:conic-gradient(from 20deg,#f7dc8c,#c18a24,#ffeeb4,#b27a18,#f6d982,#a86f14,#ffe9a6,#c08a26,#f7dc8c)"></div>
<div class="a" style="inset:55px;background:conic-gradient(from 60deg,#f4f7f8,#aab4b9,#fff,#98a4aa,#eef2f3,#b4bec3,#fff,#a0abb1,#f4f7f8)"></div>
<div class="a" style="inset:74px;background:#7d888e;box-shadow:inset 0 0 0 1px #6b757a"></div>
<div class="a" style="inset:77px;background:url(${src}) ${POS[n]||'50% 50%'}/cover;box-shadow:inset 0 9px 18px 2px #000a,inset 0 -3px 8px #0006"></div>
<div class="a" style="inset:77px;box-shadow:inset 0 9px 16px 1px #0009,inset 0 -2px 6px #0005;background:radial-gradient(circle at 32% 22%,#ffffff2b,#0000 42%)"></div>`);
await p.waitForTimeout(60);await p.screenshot({path:`/tmp/a10/th/${n}.png`,omitBackground:true})}await b.close()})()
