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
map/nanded.db        the Nanded map: roads, galis, names drawn on it
map/places.db        the searchable list of places, made by tools/nanded-3-places.py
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

## Places in Nanded (version 11)

- `map/places.db` holds 3,283 places from free data. Every row has name, other names, type, address, area, PIN code, position, source and date, and starts as "unverified". Addresses (2,556 rows) and PIN codes (2,608 rows) are there only when the source has them. Nothing is guessed.
- What the shop adds or corrects is in the table `map_names` of `data/shop.db`. A row with `base` replaces the free row with that id. `hidden=1` takes it off the map. `status` is `verified` (the shop checked it) or `community` (from a customer).
- Customers send tips to `place_tips`. A tip changes nothing until the shop accepts it in Admin > Places.
- `src/services/words.js` turns Hindi, Marathi, Urdu and English spellings into one simple form and knows the words for each type of place. All faiths have the same rules.
- `src/services/places.js` keeps the list in memory with a word index and a grid of 550 m squares. It holds the last 500 answers. This is fast enough for one city. With several cities or merchants it moves to PostgreSQL with PostGIS; only this file has to change.
- If a name is not found, the answer says `missing: true`. Other places are sent apart as `more`, so the app never shows them as the answer.
- Nominatim is asked only when the customer presses Enter and our own list has nothing: one question a second for the whole shop, and answers are kept in memory. It is never used while typing.

| Address | What it does |
|---|---|
| `GET /api/city-search/<words>[/<lat>,<lng>]` | search, with a position for "near me" |
| `GET /api/places/box/<w>,<s>,<e>,<n>/<types>` | places on the screen, at most 1,500 |
| `GET /api/places/one/<id>`, `GET /api/around/<lat>,<lng>` | one place, and what is near a point |
| `POST /api/places/tip` | a customer adds or corrects a place (8 an hour) |
| `/api/admin/places`, `/close`, `/open/<id>`, `/api/admin/place-tips/<id>` | the shop checks, corrects, closes |

An address keeps house, street, area, landmark, PIN code, how to find the door, the position, and `sure: 1` when the customer has confirmed the gate. The question is asked when an address is saved, and once at checkout for older addresses.
