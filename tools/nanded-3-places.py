"""Step 3: the searchable list of places in Nanded.
Reads place, building, land_use and infrastructure (.parquet, from step 1) and map/nanded.db (step 2). Writes places.db.
Use: python nanded-3-places.py <folder with the parquet files> <nanded.db> <places.db>
Nothing is made up here: a place without an address in the source has an empty address, and a missing PIN code stays empty.
Every row is 'unverified'. Only the shop can mark a place as verified, in Admin > Places."""
import collections, os, re, sqlite3, sys, math
import pyarrow.parquet as pq, shapely
SRC, MAP, OUT = sys.argv[1:4]
W, S, E, N = 77.2, 19.05, 77.42, 19.25
load = lambda f: pq.read_table(f'{SRC}/{f}.parquet').to_pylist()
metres = lambda a, b, c, d: math.hypot((a - c) * 111000, (b - d) * 105000)

# the name decides first, then the type in the data, because the types in the data are often wrong
RULES = [('gurudwara', r'gurud?wara|gurdwara|sachkhand|langar sahib', ()), ('mosque', r'masjid|mosque|dargah|eidgah|idgah', ('muslim_place_of_worship',)), ('church', r'\bchurch\b|\bchapel\b', ()), ('vihara', r'bud+ha? ?vihar|boud+ha? vihar', ('buddhist_place_of_worship',)),
  ('vegmarket', r'vegetable market|sab[jz]i (market|mandi)|bhaji (market|mandai)|market yard|\bmandai\b|phule market|kela market|farmers? market', ()),
  ('hall', r'function hall|man?a?gal ?kary|banquet|\blawns?\b|marriage hall|garden functions|auditorium|sabhagruh', ('event_venue',)),
  ('train', r'railway station', ()), ('bus', r'bus ?st(op|and|ation)', ()), ('college', r'college|polytechnic|university|\biti\b', ()), ('school', r'school|vidyalaya|vidya ?mandir|dnyan mandir|madrasa|anganwadi', ('high_school', 'elementary_school', 'middle_school', 'preschool', 'place_of_learning')),
  ('temple', r'\bman?dir\b|temple|devasthan|dewaatan', ('hindu_place_of_worship',)),
  ('medical', r'medicals?\b|pharmac(y|ies)\b|chemist', ('pharmacy_and_drug_store',)), ('hospital', r'hospital|clinic|maternity|nursing home', ('hospital', 'outpatient_care_facility', 'health_care', 'surgery', 'specialized_health_care', 'dental_clinic', 'reproductive_perinatal_and_womens_care', 'vision_or_eye_care_clinic', 'complementary_and_alternative_medicine', 'pediatric_clinic', 'primary_care_or_general_clinic', 'medical_service', 'specialized_medical_facility', 'physical_medicine_and_rehabilitation')),
  ('society', r'apartments?\b|(?<!credit )(?<!operative )(?<!education )\bsociety$|\bheights\b|\bresidency$', ()), ('bank', r'\batm\b|\bbank\b|credit co', ('bank_or_credit_union', 'atm')), ('fuel', None, ('gas_station',)),
  ('hotel', r'\blodge\b|dharamshala|yatri niwas', ('hotel', 'lodging', 'resort', 'bed_and_breakfast')),
  ('grocery', r'kirana|grocer|super ?mar(ket|t)|general stores?|provision|\bd ?mart\b', ('warehouse_club_store',)), ('food', r'\bcafe\b|\bchai\b|restaurant|bakery|\bdhaba\b|sweets', ('restaurant', 'casual_eatery', 'cafe', 'coffee_shop', 'fast_food_restaurant', 'food_and_drink', 'non_alcoholic_beverage_venue', 'smoothie_juice_bar')),
  ('market', r'\bmarket\b|\bmall\b|\b(complex|plaza)$|shopping (centre|center|complex)|\bbazaa?r\b', ('shopping_mall', 'department_store')), ('police', r'police (station|chowki)|sp office', ('police_station',)),
  ('public', None, ('government_office', 'community_and_government', 'government_department', 'library', 'courthouse', 'community_center', 'museum', 'swimming_pool')), ('park', r'\bgarden$|\bpark$|playground', ('park', 'playground')), ('stadium', None, ('stadium_arena',)), ('cinema', r'cinema|multiplex|talkies', ('movie_theater',)), ('monument', None, ('monument', 'historic_site')),
  ('college', None, ('college_university', 'campus_building')), ('school', None, ('education', 'educational_service', 'specialty_school', 'tutoring_service', 'research_institute')), ('gym', None, ('gym', 'fitness_studio', 'sport_or_fitness_facility')), ('beauty', None, ('personal_or_beauty_service',)),
  ('garage', None, ('automotive_service', 'auto_dealer', 'vehicle_parts_store', 'vehicle_dealer')), ('medical', None, ('diagnostics_imaging_or_lab_service',)), 
  ('shop', None, ('food_and_beverage_store', 'shopping', 'fashion_and_apparel_store', 'electronics_store', 'hardware_home_and_garden_store', 'specialty_store', 'books_music_and_video_store', 'sporting_goods_store', 'flowers_and_gifts_store', 'arts_crafts_and_hobby_store', 'agricultural_store', 'personal_care_and_beauty_store', 'wholesaler', 'toys_and_games_store', 'animal_and_pet_store')),
  ('work', None, None)]
def kind(name, cat):
    for k, r, cs in RULES:
        if (r and re.search(r, name, re.I)) or cs is None or cat in cs: return k
TRUST = {'gurudwara', 'mosque', 'church', 'vihara', 'temple', 'vegmarket', 'hall', 'hospital', 'school', 'college', 'bus', 'market', 'police', 'public', 'society', 'grocery', 'monument'}  # kinds people look for: the same low bar for all of them
JUNK = re.compile(r'digital market|\bseo\b|web ?design|https?:|\.com|whatsapp|\bloan|earn money|^\W*$', re.I)
PLUS = re.compile(r'^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3},?\s*', re.I)
def tidy(n):
    n = PLUS.sub('', re.sub(r'[_\s]+', ' ', n).strip(' .,-|')); parts = [p.strip(' .,') for p in re.split(r'\s[|–-]\s|\|', n) if p.strip(' .,')]
    if not parts: return '', '', ''
    hi = next((p for p in parts if re.search('[\u0900-\u097f]', p)), ''); ur = next((p for p in parts if re.search('[\u0600-\u06ff]', p)), '')
    en = next((p for p in parts if re.search('[A-Za-z]', p)), '')
    if en: en = re.sub(r'[,\s]+nanded\.?$', '', en, flags=re.I) if len(en) > 14 else en
    if en and (en.isupper() and len(en) > 5 or en.islower()): en = en.title()
    return en or hi or ur, hi if en else '', ur if en or hi else ''
OK_PIN = re.compile(r'431\d{3}$')
SOURCE = {'meta': 'Overture (Meta)', 'Microsoft': 'Overture (Microsoft)', 'Foursquare': 'Overture (Foursquare)', 'AllThePlaces': 'Overture (AllThePlaces)'}
rows, near = [], collections.defaultdict(list)
def add(id, name, hi, ur, k, address, pin, lat, lng, source, updated, weight, alt=''):
    if not (W <= lng <= E and S <= lat <= N): return
    low = re.sub(r'[\W_]', '', name.lower()).replace('saheb', 'sahib').replace('gurdwara', 'gurudwara'); cell = (round(lat / .003), round(lng / .003))
    for a in range(-1, 2):
        for b in range(-1, 2):
            for r in near[(cell[0] + a, cell[1] + b)]:
                if r['k'] == k and (r['low'] == low or (len(low) > 9 and (r['low'].startswith(low) or low.startswith(r['low']) and len(r['low']) > 9))) and metres(lat, lng, r['lat'], r['lng']) < 250:
                    if name != r['name'] and name not in r['alt']: r['alt'] = (r['alt'] + '|' + name).strip('|')
                    r['address'] = r['address'] or address; r['pin'] = r['pin'] or pin; return
                if id[:2] != 's:' and r['id'][:2] == 's:' and r['k'] == k and any(re.search(w, r['name'], re.I) and re.search(w, name, re.I) for w in ('haz[ou]+r|hajur', 'langar|langer', 'station', 'stand')) and metres(lat, lng, r['lat'], r['lng']) < 200: # another spelling of a main sight
                    r['alt'] = (r['alt'] + '|' + name).strip('|'); r['address'] = r['address'] or address; r['pin'] = r['pin'] or pin; return
    r = dict(id=id, name=name, hi=hi, ur=ur, alt=alt, k=k, address=address, pin=pin, lat=round(lat, 6), lng=round(lng, 6), source=source, updated=updated, weight=weight, low=low); rows.append(r); near[cell].append(r)
db = sqlite3.connect(f'file:{MAP}?mode=ro', uri=True); stamp = '2026-12-16'  # the Overture release that step 1 downloads
for name, k, lat, lng, w in db.execute('SELECT name,kind,lat,lng,weight FROM places WHERE weight>80'):  # the main sights
    n, _, hi = name.partition('|')
    if k != 'area': add('s:' + n, n, hi, '', k, '', '', lat, lng, 'OpenStreetMap', stamp, w)
raw = [x for x in load('place') if x['operating_status'] not in ('permanently_closed', 'closed')]
for x in sorted(raw, key=lambda q: -q['confidence']):
    full = x['names']['primary']; n, hi, ur = tidy(full)
    k = kind(full, x['basic_category']); p = shapely.from_wkb(x['geometry']); a = (x['addresses'] or [{}])[0]; src = x['sources'][0]
    if not 2 < len(n) <= 60 or JUNK.search(full) or re.search(r'^purna junction| at$', n, re.I) or n.lower() in ('nanded', 'mosque', 'temple', 'gurudwara', 'hospital', 'school') or x['confidence'] < (.15 if k in TRUST else .35): continue
    ad = re.sub(r'\s+', ' ', a.get('freeform') or '').strip(' ,.'); ad = '' if ad.lower() in ('nanded', 'nanded maharashtra', 'maharashtra', '-') or len(ad) < 5 else ad
    pin = re.sub(r'\D', '', a.get('postcode') or ''); pin = pin if OK_PIN.match(pin) else ''
    add(x['id'][:13], n, hi, ur, k, ad, pin, p.y, p.x, SOURCE.get(src['dataset'], 'Overture'), (src.get('update_time') or stamp)[:10], round(30 * x['confidence']) + (12 if k in TRUST else 0))
OSM = {'school': 'school', 'college': 'college', 'hospital': 'hospital', 'park': 'park', 'garden': 'park', 'playground': 'park', 'railway_station': 'train', 'railway_halt': 'train', 'bus_station': 'bus', 'artwork': 'statue', 'atm': 'bank', 'airport': 'air', 'residential': 'society', 'house': 'society', 'religious': None, 'civic': 'public', 'office': 'public'}
SKIP = re.compile(r'platform|marine|^\d+$|^ground$|swayambhu|power|^nanded$|^sach-khand$|water tank|^hospital|play ?ground$', re.I)
for f in ('building', 'land_use', 'infrastructure'):
    for x in load(f):
        n = (x.get('names') or {}).get('primary')
        if not n or SKIP.search(n) or x.get('class') in ('power_line', 'substation', 'bridge', 'water_tower', 'species_management_area', 'schoolyard', 'pitch'): continue
        k = kind(n, ''); k = OSM.get(x.get('class')) or ('public' if re.search(r'office|panchayat|building|museum|pool|ground', n, re.I) else 'shop') if k == 'work' else k; c = shapely.from_wkb(x['geometry']).centroid
        add('o:' + x['id'][:13], tidy(n)[0], '', '', 'park' if x.get('class') == 'park' else k, '', '', c.y, c.x, 'OpenStreetMap', stamp, 40)
for name, k, lat, lng, w in db.execute("SELECT name,kind,lat,lng,weight FROM places WHERE kind IN ('area','village','road')"):
    n, _, hi = name.partition('|'); n = n.title() if n.islower() or n.isupper() and len(n) > 5 else n
    if k == 'area' and re.search(r'\b(society|vihar|apartment)$', n, re.I): k = 'society'
    if k == 'area' and re.search(r'\b(market|bazar)$', n, re.I): k = 'market'
    if k == 'area' and re.search(r'\b(complex|square|point|plaza|centre)$', n, re.I): k = 'market'
    add(k[0] + ':' + n, n, hi, '', k, '', '', lat, lng, 'OpenStreetMap' if k == 'village' or w == 50 else 'Middle of the shop addresses that name it', stamp, w)
areas = [r for r in rows if r['k'] in ('area', 'village')]
for r in rows:
    best = min(areas, key=lambda a: metres(r['lat'], r['lng'], a['lat'], a['lng'])); d = metres(r['lat'], r['lng'], best['lat'], best['lng'])
    r['area'] = r['name'] if r['k'] in ('area', 'village') else best['name'] if d < 1000 else ''
if os.path.exists(OUT): os.remove(OUT)
o = sqlite3.connect(OUT); o.execute('CREATE TABLE places(id TEXT PRIMARY KEY,name TEXT NOT NULL,hi TEXT,ur TEXT,alt TEXT,kind TEXT NOT NULL,address TEXT,area TEXT,pin TEXT,lat REAL NOT NULL,lng REAL NOT NULL,source TEXT NOT NULL,updated TEXT NOT NULL,weight INT)')
o.executemany('INSERT OR IGNORE INTO places VALUES(:id,:name,:hi,:ur,:alt,:k,:address,:area,:pin,:lat,:lng,:source,:updated,:weight)', rows); o.commit(); o.execute('VACUUM'); o.close()
print(len(rows), 'places', collections.Counter(r['k'] for r in rows).most_common()); print('address', sum(bool(r['address']) for r in rows), 'pin', sum(bool(r['pin']) for r in rows))
