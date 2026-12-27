'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Bad, str, num } = require('../lib/helpers');
const { DAY, PUBLIC, IMG } = require('../config');
const { RIVALS } = require('../services/price-check');
const { cheaper } = require('../services/notifications');
const { productFrom } = require('../services/catalog');
const { saveImage } = require('../lib/images');
const { stories } = require('../services/stories');
const { tx, settings, one, setKey, run } = require('../db/connection');

module.exports = [
  ['POST', /^\/api\/admin\/days$/, (req, res, b) => tx(() => { // which calendar days customers see, and the shop's own days
    const old = settings().days, now = Date.now() - 2 * DAY, d = { off: old.off, own: old.own.filter((x) => Date.parse(x.d) > now) };
    if (b.remove) d.own = d.own.filter((x) => x.id !== b.remove);
    else if (b.key) {
      if (!/^\d{4}-\d\d-\d\d [a-z]{2,20}$/.test(b.key)) throw new Bad('Please choose a day');
      d.off = d.off.filter((k) => k !== b.key); if (!b.on) d.off = [...d.off, b.key].slice(-200);
    } else {
      const day = String(b.d), t = /^\d{4}-\d\d-\d\d$/.test(day) ? Date.parse(day) : NaN;
      if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== day || t < now || t > Date.now() + 800 * DAY) throw new Bad('Please choose a coming date');
      if (d.own.length > 59) throw new Bad('Please delete an old day first');
      const items = [...new Set(Array.isArray(b.items) ? b.items.map(String) : [])].filter((n) => one('SELECT id FROM products WHERE name=? AND active=1', n)).slice(0, 8);
      d.own.push({ id: 'own-' + crypto.randomBytes(5).toString('hex'), d: day, name: str(b.name, 'name', 2, 40), text: str(b.text, 'message', 4, 120), items });
    }
    setKey('days', d); return { ok: true };
  }), 'admin'],
  ['POST', /^\/api\/admin\/rival-fees$/, (req, res, b) => tx(() => { // delivery and other charges seen in another app
    if (!RIVALS.includes(b.app)) throw new Bad('Please choose an app');
    const all0 = { ...settings().rivalFees };
    if (b.remove) delete all0[b.app]; else all0[b.app] = { fee: num(b.fee, 'delivery charge', 0, 1000), above: num(b.above, 'free delivery amount', 0, 100000), extra: num(b.extra, 'other charges', 0, 1000), at: Date.now() };
    setKey('rivalFees', all0); return { ok: true };
  }), 'admin'],
  ['POST', /^\/api\/admin\/rivals$/, (req, res, b) => tx(() => { // prices the shop saw in another app today
    if (!RIVALS.includes(b.app) || !Array.isArray(b.rows) || b.rows.length > 1000) throw new Bad('Please check the list');
    for (const x of b.rows) {
      const p = one('SELECT id FROM products WHERE id=?', num(x.id, 'item', 1, 1e9)); if (!p) throw new Bad('Item not found', 404);
      if (!x.price) run('DELETE FROM rivals WHERE app=? AND product_id=?', b.app, p.id);
      else run('INSERT OR REPLACE INTO rivals VALUES(?,?,?,?,?)', b.app, p.id, num(x.price, 'price', 1, 100000), num(x.size, 'pack size', 0.01, 1000, false), Date.now());
    }
    return { ok: true };
  }), 'admin'],
  ['POST', /^\/api\/admin\/products\/(\d+)\/quick$/, (req, res, b, id) => { // show/hide and stock, straight from the list
    const p = one('SELECT * FROM products WHERE id=?', Number(id));
    if (!p) throw new Bad('Item not found', 404);
    run('UPDATE products SET active=?,stock=? WHERE id=?', 'active' in b ? (b.active ? 1 : 0) : p.active, 'stock' in b ? num(b.stock, 'stock', 0, 100000) : p.stock, p.id);
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/banners(?:\/(\d+))?$/, (req, res, b, id) => {
    if (b.remove) { run('DELETE FROM banners WHERE id=?', Number(id)); return { ok: true }; }
    if (!['haldi', 'green', 'tomato', 'brinjal', 'sky'].includes(b.color)) throw new Bad('Choose a colour');
    if (b.link && !/^#(all|dishes|(cat|col)\/[^"<>]{1,90})$/.test(b.link)) throw new Bad('Choose where the banner opens');
    if (b.library && !(/^[a-z]+$/.test(b.library) && fs.existsSync(path.join(PUBLIC, 'products', b.library + '.webp')))) throw new Bad('Choose a photo from the list');
    const v = [str(b.title, 'big words', 2, 50), str(b.text ?? '', 'Small words', 0, 90), b.color, b.link || '#all', b.active ? 1 : 0], img = b.photo ? saveImage(b.photo) : b.library ? `p/${b.library}.webp` : null;
    if (id) { if (!run('UPDATE banners SET title=?,text=?,color=?,link=?,active=?,img=COALESCE(?,img) WHERE id=?', ...v, img, Number(id)).changes) throw new Bad('Banner not found', 404); }
    else { if (one('SELECT COUNT(*) n FROM banners').n >= 20) throw new Bad('Delete an old banner first'); run('INSERT INTO banners(title,text,color,link,active,img) VALUES(?,?,?,?,?,?)', ...v, img ?? ''); }
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/coupons$/, (req, res, b) => {
    const code = str(b.code, 'coupon code', 3, 20).toUpperCase();
    if (!/^[A-Z0-9]+$/.test(code)) throw new Bad('Use only letters and numbers in the code');
    if (!['flat', 'pct'].includes(b.kind)) throw new Bad('Choose the discount type');
    run(`INSERT INTO coupons(code,kind,value,max_off,min_order,once,active,shown) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET kind=excluded.kind,value=excluded.value,max_off=excluded.max_off,
      min_order=excluded.min_order,once=excluded.once,active=excluded.active,shown=excluded.shown`, code, b.kind, num(b.value, 'discount', 1, b.kind === 'pct' ? 100 : 10000),
    num(b.maxOff, 'largest discount', 0, 10000), num(b.minOrder, 'minimum order', 0, 100000), b.once ? 1 : 0, b.active ? 1 : 0, b.shown ? 1 : 0);
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/products(?:\/(\d+))?$/, (req, res, b, id) => {
    const p = productFrom(b), was = id && one('SELECT price,unit,active FROM products WHERE id=?', Number(id));
    if (b.library && !(/^[a-z]+$/.test(b.library) && fs.existsSync(path.join(PUBLIC, 'products', b.library + '.webp')))) throw new Bad('Choose a photo from the list');
    const img = b.photo ? saveImage(b.photo) : b.library ? `p/${b.library}.webp` : null;
    if (id) {
      if (was && was.unit !== p[5]) run('DELETE FROM rivals WHERE product_id=?', Number(id)); // a price per kg says nothing about a price per piece
      if (was?.active && p[9]) setImmediate(cheaper, Number(id), was.price, p[6], p[1] || p[0]);
      if (!run(`UPDATE products SET name=?,hindi=?,category=?,emoji=?,size=?,unit=?,price=?,cost=?,stock=?,active=?,mrp=?,about=?,tip=?,img=COALESCE(?,img) WHERE id=?`, ...p, img, Number(id)).changes) throw new Bad('Item not found', 404);
    } else run('INSERT INTO products(name,hindi,category,emoji,size,unit,price,cost,stock,active,mrp,about,tip,img) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', ...p, img ?? '');
    return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/stories(?:\/(\d+))?$/, (req, res, b, id) => { // real photos of today's sabzi
    if (b.remove) { const x = one('SELECT img FROM stories WHERE id=?', Number(id)); if (x) { run('DELETE FROM stories WHERE id=?', Number(id)); fs.rmSync(path.join(IMG, x.img), { force: true }); } return { ok: true }; }
    if (stories().length >= 12) throw new Bad('Delete an older photo first. 12 can show at one time.');
    const text = str(b.text ?? '', 'Words', 0, 90), p = b.product ? one('SELECT id FROM products WHERE id=? AND active=1', num(b.product, 'item', 1, 1e9)) : null; if (b.product && !p) throw new Bad('Item not found', 404);
    run('INSERT INTO stories(at,img,text,product_id) VALUES(?,?,?,?)', Date.now(), saveImage(b.photo), text, p?.id ?? null); return { ok: true };
  }, 'admin'],
  ['POST', /^\/api\/admin\/rates$/, (req, res, b) => tx(() => { // the quick morning rate list
    if (!Array.isArray(b.rows) || b.rows.length > 1000) throw new Bad('Please check the list');
    for (const r of b.rows) {
      const was = one('SELECT name,hindi,price,active FROM products WHERE id=?', num(r.id, 'item', 1, 1e9)); if (was?.active) setImmediate(cheaper, r.id, was.price, r.price, was.hindi || was.name);
      run('UPDATE products SET price=?,cost=? WHERE id=?', num(r.price, 'price', 1, 100000), num(r.cost, 'buying cost', 0, 100000), num(r.id, 'item', 1, 1e9));
      // Added, not overwritten, so orders placed while the list was open still count.
      if (r.add) run('UPDATE products SET stock=stock+? WHERE id=?', num(r.add, 'new stock', 1, 100000), r.id);
    }
    if (!b.one) setKey('ratesAt', Date.now()); // the whole list was looked at, not just one price
    return { ok: true };
  }), 'admin'],
  ['POST', /^\/api\/admin\/wastage$/, (req, res, b) => tx(() => {
    const p = one('SELECT * FROM products WHERE id=?', num(b.id, 'item', 1, 1e9)), qty = num(b.qty, 'packs', 1, 100000);
    if (!p || p.stock < qty) throw new Bad(`Only ${p?.stock ?? 0} packs are in stock`);
    run('UPDATE products SET stock=stock-? WHERE id=?', qty, p.id);
    run('INSERT INTO wastage(at,product_id,qty,cost) VALUES(?,?,?,?)', Date.now(), p.id, qty, qty * p.cost);
    return { ok: true };
  }), 'admin'],
];
