'use strict';
// Brings an older database up to date, step by step. A copy is made before each step.
const fs = require('fs');
const path = require('path');
const { DATA } = require('../config');
const { STARTER } = require('./starter-items');
const { run, one, db, tx, all } = require('./connection');

const addStarter = (p, active) => run('INSERT INTO products(name,hindi,category,emoji,size,unit,price,cost,stock,active,img,about,tip) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
  p[0], p[1], p[2], p[3], p[4], p[5], p[6], Math.round(p[6] * 0.7), 40, active, `p/${p[7]}.webp`, p[8], p[9]);
if (one('PRAGMA user_version').user_version === 8) { // before the list of places
  const copy = path.join(DATA, 'before-v9.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
if (one('PRAGMA user_version').user_version < 1 && one('SELECT 1 x FROM products LIMIT 1')) { // keep a copy of the old data first
  const copy = path.join(DATA, 'before-update.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
  console.log('Your old data was copied to data/before-update.db and then updated.');
}
else if (one('PRAGMA user_version').user_version === 2) { // before customer accounts
  const copy = path.join(DATA, 'before-accounts.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
else if (one('PRAGMA user_version').user_version === 3) { // before updates and alerts
  const copy = path.join(DATA, 'before-v4.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
else if (one('PRAGMA user_version').user_version === 7) { // before login by code
  const copy = path.join(DATA, 'before-v8.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
else if (one('PRAGMA user_version').user_version === 6) { // before Gali orders
  const copy = path.join(DATA, 'before-v7.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
else if (one('PRAGMA user_version').user_version === 5) { // before price checks and Gullak
  const copy = path.join(DATA, 'before-v6.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
else if (one('PRAGMA user_version').user_version === 4) { // before weekly baskets
  const copy = path.join(DATA, 'before-v5.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
else if (one('PRAGMA user_version').user_version < 2 && one('SELECT 1 x FROM products LIMIT 1')) {
  const copy = path.join(DATA, 'before-update-v3.db');
  if (!fs.existsSync(copy)) db.prepare('VACUUM INTO ?').run(copy);
}
if (one('PRAGMA user_version').user_version < 1) tx(() => { // first version -> photos, details, item ratings
  db.exec(`ALTER TABLE products ADD COLUMN mrp INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE products ADD COLUMN about TEXT NOT NULL DEFAULT '';
    ALTER TABLE products ADD COLUMN tip TEXT NOT NULL DEFAULT '';
    ALTER TABLE coupons ADD COLUMN shown INTEGER NOT NULL DEFAULT 0;
    CREATE TABLE item_ratings(order_id INTEGER NOT NULL REFERENCES orders(id), product_id INTEGER NOT NULL REFERENCES products(id),
      stars INTEGER NOT NULL, PRIMARY KEY(order_id,product_id));
    CREATE INDEX item_ratings_product ON item_ratings(product_id);
    CREATE INDEX items_product ON order_items(product_id);
    PRAGMA user_version=1;`);
  const had = all('SELECT id,name,price FROM products');
  // A shop still on the example prices also gets the new example items. A real price list only gets them hidden.
  const demo = STARTER.slice(0, 16).every((p) => had.some((h) => h.name === p[0] && h.price === p[6]));
  for (const p of STARTER) {
    const h = had.find((x) => x.name === p[0]);
    if (h) run("UPDATE products SET img=CASE img WHEN '' THEN ? ELSE img END, about=?, tip=? WHERE id=?", `p/${p[7]}.webp`, p[8], p[9], h.id);
    else addStarter(p, !had.length || demo ? 1 : 0);
  }
});
if (one('PRAGMA user_version').user_version < 2) tx(() => db.exec(`ALTER TABLE orders ADD COLUMN packed_at INTEGER;
  ALTER TABLE orders ADD COLUMN out_at INTEGER; ALTER TABLE orders ADD COLUMN cancelled_at INTEGER;
  ALTER TABLE orders ADD COLUMN issue TEXT NOT NULL DEFAULT '';
  CREATE INDEX IF NOT EXISTS orders_phone ON orders(phone); CREATE INDEX IF NOT EXISTS orders_slot ON orders(slot);
  CREATE INDEX IF NOT EXISTS orders_delivered ON orders(delivered_at); PRAGMA user_version=2;`));
if (one('PRAGMA user_version').user_version < 3) tx(() => db.exec(`CREATE TABLE customers(id INTEGER PRIMARY KEY, phone TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pw TEXT NOT NULL,
    reset INTEGER NOT NULL DEFAULT 0, places TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL);
  ALTER TABLE orders ADD COLUMN customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL; ALTER TABLE orders ADD COLUMN refund_id TEXT; ALTER TABLE orders ADD COLUMN refund_try INTEGER NOT NULL DEFAULT 0;
  CREATE INDEX orders_customer ON orders(customer_id);
  CREATE TABLE activity(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL); PRAGMA user_version=3;`));
if (one('PRAGMA user_version').user_version < 4) tx(() => db.exec(`CREATE TABLE notes(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, who TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '');
  CREATE INDEX notes_who ON notes(who,id);
  CREATE TABLE push_subs(endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, at INTEGER NOT NULL);
  CREATE TABLE push_topics(endpoint TEXT NOT NULL REFERENCES push_subs(endpoint) ON DELETE CASCADE, who TEXT NOT NULL, PRIMARY KEY(endpoint,who));
  CREATE INDEX push_topics_who ON push_topics(who); PRAGMA user_version=4;`));
if (one('PRAGMA user_version').user_version < 5) tx(() => db.exec(`CREATE TABLE weekly(id INTEGER PRIMARY KEY, token TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL, customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    name TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, note TEXT NOT NULL DEFAULT '', items TEXT NOT NULL, slot TEXT NOT NULL, every INTEGER NOT NULL DEFAULT 1,
    next TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'on', told TEXT NOT NULL DEFAULT '');
  CREATE INDEX weekly_next ON weekly(status,next); CREATE INDEX weekly_phone ON weekly(phone);
  ALTER TABLE orders ADD COLUMN weekly_id INTEGER REFERENCES weekly(id) ON DELETE SET NULL;
  CREATE TABLE map_names(id INTEGER PRIMARY KEY, name TEXT NOT NULL, hi TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL); PRAGMA user_version=5;`));
if (one('PRAGMA user_version').user_version < 6) tx(() => db.exec(`CREATE TABLE rivals(app TEXT NOT NULL, product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE, price INTEGER NOT NULL, size REAL NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(app,product_id));
  CREATE TABLE gullak(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE, at INTEGER NOT NULL, amount INTEGER NOT NULL, why TEXT NOT NULL, order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL);
  CREATE INDEX gullak_customer ON gullak(customer_id);
  ALTER TABLE orders ADD COLUMN gullak INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE issues(order_id INTEGER PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE, at INTEGER NOT NULL, items TEXT NOT NULL, what TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', amount INTEGER NOT NULL DEFAULT 0); PRAGMA user_version=6;`));
if (one('PRAGMA user_version').user_version < 7) tx(() => db.exec(`CREATE TABLE stories(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, img TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', product_id INTEGER REFERENCES products(id) ON DELETE SET NULL);
  CREATE TABLE galis(id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, name TEXT NOT NULL, place TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, slot TEXT NOT NULL, need INTEGER NOT NULL, free INTEGER NOT NULL DEFAULT 0);
  ALTER TABLE orders ADD COLUMN gali_id INTEGER REFERENCES galis(id) ON DELETE SET NULL;
  CREATE INDEX orders_gali ON orders(gali_id); PRAGMA user_version=7;`));
if (one('PRAGMA user_version').user_version < 8) tx(() => { if (!all('PRAGMA table_info(customers)').some((c) => c.name === 'verified')) db.exec('ALTER TABLE customers ADD COLUMN verified INTEGER NOT NULL DEFAULT 0'); db.exec('PRAGMA user_version=8;'); });
if (one('PRAGMA user_version').user_version < 9) tx(() => db.exec(`ALTER TABLE map_names ADD COLUMN base TEXT; ALTER TABLE map_names ADD COLUMN alt TEXT NOT NULL DEFAULT ''; ALTER TABLE map_names ADD COLUMN ur TEXT NOT NULL DEFAULT '';
  ALTER TABLE map_names ADD COLUMN address TEXT NOT NULL DEFAULT ''; ALTER TABLE map_names ADD COLUMN pin TEXT NOT NULL DEFAULT ''; ALTER TABLE map_names ADD COLUMN source TEXT NOT NULL DEFAULT 'Shop';
  ALTER TABLE map_names ADD COLUMN status TEXT NOT NULL DEFAULT 'verified'; ALTER TABLE map_names ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0; ALTER TABLE map_names ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
  CREATE UNIQUE INDEX map_names_base ON map_names(base) WHERE base IS NOT NULL;
  CREATE TABLE IF NOT EXISTS place_tips(id INTEGER PRIMARY KEY, at INTEGER NOT NULL, what TEXT NOT NULL, place_id TEXT, name TEXT NOT NULL, kind TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', pin TEXT NOT NULL DEFAULT '', lat REAL NOT NULL, lng REAL NOT NULL,
    note TEXT NOT NULL DEFAULT '', customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL, status TEXT NOT NULL DEFAULT 'open', done_at INTEGER);
  CREATE INDEX IF NOT EXISTS place_tips_status ON place_tips(status,id); PRAGMA user_version=9;`));
