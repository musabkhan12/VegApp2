# How this app is built

One Node.js server, one SQLite database, three small web apps. Nothing has to be installed with npm.

| Part | Technology | Why |
|---|---|---|
| Server | Node.js 22, built-in `http` | No packages to update, starts in a second |
| Database | SQLite (`node:sqlite`) | One file, easy backup, fast enough for one shop |
| Pages | Plain JavaScript and CSS | Small download, works on cheap phones |
| Map | MapLibre GL with our own Nanded map file | Free, no map key, only Nanded |
| Live updates | Server-Sent Events | The rider moves on the map without a refresh |
| Payments | Razorpay | UPI and cards |
| Alerts | Web Push | Order news when the app is closed |

## Folders

```
server.js            starts everything
src/
  config.js          every setting that comes from .env
  db/                database connection, upgrades, first items, daily backup
  lib/               small tools: passwords, images, push
  services/          the rules of the shop (orders, coupons, refunds, OTP, map, router)
  routes/            the addresses the pages call (/api/...)
  web/               http server, safety headers, files
public/
  customer/          the customer app
  admin/             the shop owner's app
  rider/             the rider's app
  shared/            used by all three: style, drawings, map, languages
  lang/              made by tools/lang/build.js, do not edit by hand
  photos/ art/ icons/ vendor/
map/nanded.db        the Nanded map: roads, galis, places
tools/               scripts that make the map, drawings, photos and languages
test/                automatic tests (npm test)
data/                your shop's data. Never share it, never delete it
```

## Rules

1. A route checks who is asking and calls a service. Shop rules live in `services/`.
2. Prices, totals and payments are always counted on the server. The page only shows them.
3. A payment is accepted only after its Razorpay signature is checked.
4. Keys live in `.env`, never in `public/`.
5. The database is upgraded step by step in `src/db/migrations.js`. A copy is saved first.
6. When a file in `public/` changes, raise `CACHE` in `public/sw.js`.
7. New text is written in English in the page, then added to `tools/lang/texts.txt`.

## Adding a feature

Service in `src/services/`, address in `src/routes/`, page in `public/customer/`, words in `tools/lang/texts.txt`, test in `test/`.

## When the shop grows

One server and SQLite suit one shop. For many shops or several servers, move the database to PostgreSQL first: only `src/db/` and the SQL in `services/` change.
