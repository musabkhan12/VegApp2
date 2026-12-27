"""Builds map/nanded.db (map tiles and place search) from the files that nanded-1-download.py saves.
Needs: pip install pyarrow shapely tippecanoe numpy. Run in the folder with the .parquet files: python3 nanded-2-build.py out.db"""
import collections, json, re, sqlite3, subprocess, sys, zlib
import numpy as np, pyarrow.parquet as pq, shapely
import shapely.affinity
from shapely.geometry import mapping
BOX = shapely.box(77.20, 19.05, 77.42, 19.25)
load = lambda f: pq.read_table(f + '.parquet').to_pylist()
geo = lambda x: shapely.from_wkb(x['geometry'])
nm = lambda x: ((x.get('names') or {}).get('primary') or '').strip()
out = collections.defaultdict(list)
def add(layer, g, lo=None, **p):
    if g.is_empty: return
    f = {'type': 'Feature', 'properties': {k: v for k, v in p.items() if v not in (None, '')}, 'geometry': mapping(g)}
    if lo is not None: f['tippecanoe'] = {'minzoom': lo}
    out[layer].append(f)
clip = lambda g: g.intersection(BOX) if g.is_valid else g.buffer(0).intersection(BOX)

# ground and water
KIND = {'education': 'school', 'medical': 'hospital', 'park': 'park', 'recreation': 'park', 'horticulture': 'park', 'transportation': 'rail', 'agriculture': 'farm'}
for x in load('land_use'):
    k = 'industry' if x['class'] == 'industrial' else 'home' if x['subtype'] == 'residential' else KIND.get(x['subtype'])
    g = geo(x)
    if k and 'Polygon' in g.geom_type: add('land', clip(g), kind=k)
for x in load('land'):
    g = geo(x)
    if x['class'] == 'wood' and 'Polygon' in g.geom_type: add('land', clip(g), kind='park')
for x in load('water'):
    g = geo(x)
    if 'Polygon' in g.geom_type: add('water', clip(g), name=nm(x))
    elif 'Line' in g.geom_type: add('stream', clip(g), kind=x['class'], name=nm(x))
# roads and rail
RANK = {'trunk': 1, 'primary': 1, 'secondary': 2, 'tertiary': 3, 'unclassified': 4, 'residential': 5, 'living_street': 5, 'unknown': 6, 'service': 6, 'track': 6}
LOW = {1: 9, 2: 10, 3: 11, 4: 12, 5: 13, 6: 14, 7: 15}
roadnames = collections.defaultdict(list)
for x in load('segment'):
    g = clip(geo(x))
    if x['subtype'] == 'rail': add('rail', g, 10); continue
    r = RANK.get(x['class'], 7); x['names'] = {'primary': {'SRINAGAR': 'Shri Nagar Road', 'hanuman ghar road': 'Hanumangarh Road', 'MAHA11': '', 'Nanded to Pawadewadi Rd': 'Pawadewadi Road'}.get(nm(x), nm(x))}; add('road', g, LOW[r], rank=r, name=nm(x))
    if nm(x): roadnames[nm(x)].append(g)
INFRA = load('infrastructure')
for x in INFRA:
    g = geo(x)
    if x['class'] in ('runway', 'taxiway'): add('air', clip(g if 'Polygon' in g.geom_type else g.buffer(.0002 if x['class'] == 'runway' else .00008)), kind=x['class'])
# buildings
for x in load('building'):
    g = geo(x)
    if g.within(BOX): add('building', g, 14, name=nm(x), tone=zlib.crc32(x['id'].encode()) % 4)

# named places
SORT = [('gurudwara', r'gurud?wara|gurdwara|hazur sahib|sachkhand', None), ('temple', None, {'hindu_place_of_worship'}), ('mosque', r'masjid|mosque', {'muslim_place_of_worship'}), ('church', None, {'christian_place_of_worship'}), ('temple', r'\bmandir\b|temple', {'place_of_worship', 'religious_organization'}),
  ('train', None, {'train_station'}), ('air', None, {'airport'}), ('bus', r'\bbus st(op|and)', {'public_transit_facility_or_service'}),
  ('hospital', None, {'hospital', 'outpatient_care_facility', 'health_care', 'surgery', 'specialized_health_care', 'dental_clinic', 'reproductive_perinatal_and_womens_care', 'vision_or_eye_care_clinic'}), ('medical', None, {'pharmacy_and_drug_store', 'diagnostics_imaging_or_lab_service'}),
  ('school', None, {'education', 'place_of_learning', 'college_university', 'high_school', 'preschool', 'elementary_school', 'middle_school', 'campus_building', 'specialty_school', 'library', 'tutoring_service', 'research_institute'}),
  ('bank', None, {'bank_or_credit_union', 'atm'}), ('fuel', None, {'gas_station'}), ('police', None, {'police_station'}), ('office', None, {'government_office', 'community_and_government', 'civic_organization'}),
  ('park', None, {'park', 'stadium_arena', 'community_center'}), ('cinema', None, {'movie_theater', 'music_venue', 'event_venue'}), ('hotel', None, {'hotel', 'lodging', 'resort'}),
  ('food', None, {'restaurant', 'casual_eatery', 'cafe', 'coffee_shop', 'fast_food_restaurant', 'food_and_drink', 'non_alcoholic_beverage_venue'}), ('monument', None, {'monument', 'historic_site'}),
  ('hall', r'function hall|mangal ?kary|banquet|lawns?\b|\bhall\b', {'event_or_party_service'}), ('gym', r'\bgym\b|fitness|yoga', {'gym', 'sport_or_fitness_facility', 'fitness_studio', 'wellness_service'}), ('beauty', r'beauty|salon|parlou?r', {'personal_or_beauty_service'}),
  ('garage', r'motors?\b|automobile|garage|tyres?\b', {'automotive_service', 'auto_dealer', 'vehicle_parts_store', 'vehicle_dealer'}),
  ('work', None, {'professional_service', 'financial_service', 'real_estate_service', 'corporate_or_business_office', 'home_service', 'technical_service', 'manufacturer', 'building_or_construction_service', 'design_service', 'media_service', 'travel_service', 'b2b_service', 'printing_service', 'shipping_or_delivery_service', 'agricultural_service', 'b2b_office_and_professional_service', 'laundry_service', 'supplier_or_distributor', 'b2b_transportation_and_storage_service', 'social_or_community_service'}),
  ('shop', r'kirana|general stores?|bakery|dairy|bakers|sweets', {'shopping', 'shopping_mall', 'fashion_and_apparel_store', 'electronics_store', 'hardware_home_and_garden_store', 'food_and_beverage_store', 'warehouse_club_store', 'specialty_store', 'books_music_and_video_store', 'sporting_goods_store', 'flowers_and_gifts_store', 'arts_crafts_and_hobby_store', 'agricultural_store'})]
ORDER = {'gurudwara': 1, 'train': 1, 'bus': 2, 'hospital': 2, 'school': 2, 'temple': 2, 'mosque': 2, 'church': 2, 'police': 2, 'park': 2, 'monument': 2, 'cinema': 2, 'office': 3, 'fuel': 3, 'bank': 3, 'hotel': 3, 'food': 4, 'medical': 4, 'shop': 4, 'hall': 3, 'gym': 5, 'beauty': 5, 'garage': 5, 'work': 6}
def kind(name, cat):
    if re.search(r'railway station', name, re.I): return 'train'
    for k, r, cs in SORT:
        if (r and re.search(r, name, re.I)) or (cs and cat in cs):
            if k == 'bus' and r and not re.search(r, name, re.I): continue
            return k
def clean(n):
    n = re.split(r'\s[|–-]\s|\||, ?Nanded|\(', n)[0].strip(' .,-')
    n = re.sub(r'[\s,]+nanded\.?$', '', n, flags=re.I) if len(n) > 14 else n
    n = re.sub(r'\s+', ' ', n)
    return n.title() if n.isupper() and len(n) > 5 or n.islower() else n
# the main sights: position from the map data, name as people say it. (lng, lat, kind, English, Hindi or Marathi)
def infra(cls, name): return next((geo(x).centroid for x in INFRA if x['class'] == cls and nm(x) == name))
MAIN = [((77.3155, 19.1490), 'gurudwara', 'Takhat Sachkhand Shri Hazur Sahib', 'हजूर साहिब'), (infra('railway_station', 'Hazur Sahib Nanded'), 'train', 'Hazur Sahib Nanded Railway Station', 'रेल्वे स्टेशन'),
  (infra('bus_station', 'Nanded Bus Stand'), 'bus', 'Nanded Bus Stand', 'बस स्थानक'), (infra('airport', 'Shri Guru Gobind Singh Ji Airport'), 'air', 'Shri Guru Gobind Singh Ji Airport', 'विमानतळ'),
  ((77.3248, 19.1417), 'fort', 'Nanded Fort', 'नांदेड किल्ला'), ((77.3138, 19.1472), 'ghat', 'Nagina Ghat', 'नगीना घाट'), ((77.3109, 19.1485), 'ghat', 'Banda Ghat', 'बंदा घाट'), ((77.3148, 19.1478), 'gurudwara', 'Gurudwara Langar Sahib', 'लंगर साहिब'),
  ((77.3422, 19.1752), 'gurudwara', 'Gurudwara Maltekdi Sahib', 'मालटेकडी साहिब'), ((77.3338, 19.1452), 'gurudwara', 'Gurudwara Sangat Sahib', 'संगत साहिब'), ((77.4001, 19.1601), 'gurudwara', 'Gurudwara Hira Ghat Sahib', 'हीरा घाट'), ((77.4122, 19.1294), 'gurudwara', 'Gurudwara Shikarghat Sahib', 'शिकारघाट'),
  ((77.3105, 19.1650), 'stadium', 'Guru Gobind Singh Ji Stadium', 'स्टेडियम'), ((77.3099, 19.1672), 'park', 'Visava Garden', 'विसावा गार्डन'), ((77.2912, 19.1336), 'temple', 'Kaleshwar Mandir, Vishnupuri', 'काळेश्वर मंदिर'),
  ((77.2896, 19.1112), 'hospital', 'Government Medical College and Hospital', 'शासकीय रुग्णालय'), ((77.2843, 19.1022), 'school', 'SRTM University', 'विद्यापीठ'), (infra('artwork', 'Shivaji Maharaj Putla'), 'statue', 'Shivaji Maharaj Statue', 'शिवाजी महाराज पुतळा'),
  (infra('artwork', 'Maharana Pratap Statue'), 'statue', 'Maharana Pratap Statue', 'महाराणा प्रताप पुतळा')]
find = []  # name, extra words, lat, lng, weight
seen = []
for i, (p, k, n, h) in enumerate(MAIN):
    p = p if hasattr(p, 'x') else shapely.Point(p)
    add('sight', p, 9, kind=k, name=n, hi=h, order=i); find.append((f'{n}|{h}', k, p.y, p.x, 100 - i)); seen.append((n, p))
area = collections.defaultdict(list); raw = load('place')
AREA = re.compile(r"\b((?:[A-Z][a-z]+ ?){1,3}(?:[Nn]agar|[Cc]olony|[Nn]aka|[Gg]alli|[Pp]eth|[Cc]howk|[Cc]orner)|Vazirabad|Cidco|CIDCO|Hudco|HUDCO|Itwara|Vishnupuri|Chikhalwadi|Sarafa|Borban|Wajegaon|Dhanegaon|Khadakpura|Doctor Lane|Hingoli Gate|Peer Burhan Nagar|Taroda Bk|Taroda Kh)\b")
SAME = {'Shrinagar': 'Shri Nagar', 'Shree Nagar': 'Shri Nagar', 'Srinagar': 'Shri Nagar', 'Bhagyanagar': 'Bhagya Nagar', 'Shivajinagar': 'Shivaji Nagar', 'Degloor Naka': 'Deglur Naka', 'Deglour Naka': 'Deglur Naka', 'Mahaveer Chowk': 'Mahavir Chowk', 'Chatrapati Chowk': 'Chhatrapati Chowk', 'Ashtvinayak Nagar': 'Ashtavinayak Nagar', 'Visava Nagar': 'Visawa Nagar', 'Kailas Nagar': 'Kailash Nagar', 'Vinayaknagar': 'Vinayak Nagar', 'Vaman Nagar': 'Waman Nagar', 'Cidco': 'CIDCO', 'Hudco': 'HUDCO', 'Iti Corner': 'ITI Corner', 'Cidco Colony': 'CIDCO', 'Sathe Chowk': 'Bhau Sathe Chowk', 'Anand Nagar Chowk': 'Anand Nagar'}
for x in raw:
    g = geo(x); t = ' , '.join([(q.get('freeform') or '') for q in (x['addresses'] or [])] + [nm(x)])
    for m in set(AREA.findall(t)):
        m = re.sub(r'^(Near|Opp|Beside|Behind|At|In|Old|New|Main|Road|Nanded|The|Shop|No|Plot|Hotel|Hospital|Front Of|Opposite)\s+', '', m.strip()).title(); area[SAME.get(m, m)].append((g.x, g.y))
for x in load('division'):
    n = nm(x); g = geo(x)
    if x['subtype'] == 'locality' and n != 'Nanded': add('area', g, 11, name=n.title(), size=1); find.append((n.title(), 'village', g.y, g.x, 40))
for n, v in area.items():
    v = np.array(v); m = np.median(v, 0); far = np.median(np.hypot((v[:, 0] - m[0]) * 105, (v[:, 1] - m[1]) * 111))
    if len(v) < 3 or far > (.75 if len(v) > 20 else .36) or len(n) < 5: continue
    s = 3 if len(v) >= 25 else 2 if len(v) >= 9 else 1
    add('area', shapely.Point(*m), {3: 11, 2: 13, 1: 14}[s], name=n, size=s); find.append((n, 'area', m[1], m[0], 60 + min(len(v), 30)))
for n, gs in roadnames.items():
    u = shapely.unary_union(gs); p = u.interpolate(.5, normalized=True) if u.geom_type == 'LineString' else shapely.Point(min((q for g in u.geoms for q in g.coords), key=lambda q: u.centroid.distance(shapely.Point(q)))); find.append((n, 'road', p.y, p.x, 50))
SMALL = re.compile(r"\b((?:[A-Z][a-zA-Z.]+ ){1,3}(?:Road|Rd|Lane|Ln|Galli|Gali|Marg|Nagar|Colony|Society|Vihar|Naka|Chowk|Corner|Peth|Complex|Market|Bazar|Bazaar|Square|Point))\b", re.I)
FIX = [(r'\bRd\b', 'Road'), (r'\bBazaar\b', 'Bazar'), (r'\bMahaveer\b', 'Mahavir'), (r'\bChatrapati\b', 'Chhatrapati'), (r'\bDeglou?r\b|\bDegloor\b', 'Deglur'), (r'\b(Dr|Doctors) (Lane|Ln)\b', 'Doctor Lane'), (r'\bYeshwant|Yashvant\b', 'Yashwant'), (r'\bGo[wv]ardhan\b', 'Govardhan'), (r'\b(Maltekri|Maltekadi)\b', 'Maltekdi'), (r'\bBhagyanagar\b', 'Bhagya Nagar'), (r'\bChikalwadi\b', 'Chikhalwadi'), (r'\bSona?vane\b|\bSonawane\b', 'Sonwane'), (r'\bIti\b', 'ITI'), (r'\bVip\b|\bV\.I\.P\b', 'VIP'), (r'\bG\.? ?G\.? Road\b|\bGgs? Road\b', 'GG Road'), (r'\bM\.G\.? Road\b|\bMg Road\b', 'MG Road'), (r'\bNtc\b', 'NTC'), (r'\bMgm\b', 'MGM'), (r'\bCidco\b', 'CIDCO'), (r'\bHudco\b', 'HUDCO'), (r'\bBhawsar\b', 'Bhavsar'), (r'\bVisava\b', 'Visawa'), (r'\bVaman\b', 'Waman'), (r'\bVital Nagar\b', 'Vitthal Nagar'), (r'\bGoverdhan\b', 'Govardhan'), (r'\bSantkrupa\b', 'Santkripa'), (r'\bVisavanagar\b', 'Visawa Nagar'), (r'\bVinayaknagar\b', 'Vinayak Nagar'), (r'\bNgr\b', 'Nagar'), (r'\bLanger Saheb\b', 'Langar Sahib'), (r'\bGurdwara\b', 'Gurudwara'), (r'\bShree Nagar\b|\bSri Nagar\b', 'Shri Nagar'), (r'\b(Tara Singh)\b', 'Tarasingh'), (r'\bCenter\b', 'Centre'), (r'\b(Pawde Wadi|Pawdewadi)\b', 'Pawadewadi')]
NOISE = re.compile(r'^(jalna|op|nanded|vegetable|gandhi statue|bhai tower|chowk road|near|opp|opposite|beside|behind|besides|at|in|old|new|the|shop|no|plot|floor|to|from|off|first|second|ground|and|of|main)\b|\b(no|floor|clinic|hospital|academy|school|institute|computer|dental|hotel|atm|mart|super|showroom|to|near|gate road|busstand|resthouse|govt)\b', re.I)
small = collections.defaultdict(list)
for x in raw:
    g = geo(x); t = ' , '.join([(q.get('freeform') or '') for q in (x['addresses'] or [])])
    got = set()
    for m in SMALL.findall(t):
        m = re.sub(r'^((near|opp|opposite|beside|behind|besides|at|in|to|from)\.? )+', '', m.strip(), flags=re.I).title()
        for a, b in FIX: m = re.sub(a, b, m)
        if not NOISE.search(m) and m not in ('Nanded Road', 'Main Road', 'Ring Road', 'Station Road', 'College Road', 'Bus Stand Road', 'Nanded Square Road'): got.add(m)
    for m in got: small[m].append((g.x, g.y))
have = {re.sub(r'\W', '', n.lower()) for n in area} | {re.sub(r'\W', '', n.lower()) for n in roadnames}; tiny = 0
shown = {f['properties']['name'].lower() for f in out['area']}
for n, v in small.items():
    v = np.array(v); m = np.median(v, 0); d = np.hypot((v[:, 0] - m[0]) * 105, (v[:, 1] - m[1]) * 111); near = np.median(d); road = bool(re.search(r'(Road|Lane|Marg)$', n))
    if len(v) < 2 or near > (.45 if road and len(v) > 7 else .2 if len(v) > 2 else .1) or n.lower() in shown or (not road and len(n) < 8): continue
    p = v[np.argmin(d)]; tiny += 1 # the real shop nearest to the middle, so the name always stands on its own street
    add('small', shapely.Point(*p), 15 if len(v) > 4 else 16, name=n, road=int(road), n=len(v)); find.append((n, 'road' if road else 'area', p[1], p[0], 45 + min(len(v), 12)))
print('small names', tiny)
SKIP = re.compile(r'digital marketing|\bseo\b|web ?design|https?:|\.com|earn|whatsapp|loan', re.I)
kept = collections.Counter()
for x in sorted(raw, key=lambda q: -q['confidence']):
    n = clean(nm(x)); k = kind(nm(x), x['basic_category']); g = geo(x)
    if not k or x['confidence'] < (.55 if ORDER.get(k, 1) < 3 else .4) or SKIP.search(nm(x)) or not 3 < len(n) <= 42 or not re.search(r'\w', n) or n.lower() in ('nanded', 'gurudwara', 'temple'): continue
    if k in ('gym', 'beauty', 'garage', 'work') and (len(n) < 6 or re.search(r'service|solution|agency|consult|property|dealer', n, re.I) and x['confidence'] < .6): continue
    if x['basic_category'] and n.lower() in ('nanded airport',): continue
    low = re.sub(r'\W', '', n.lower())
    if any(g.distance(p) < .004 and (low[:9] == re.sub(r'\W', '', m.lower())[:9]) for m, p in seen): continue
    if any(g.distance(shapely.Point(q[3], q[2])) < .0025 and k in ('train', 'air', 'gurudwara') for q in find[:4]) or (k == 'train' and g.distance(shapely.Point(find[1][3], find[1][2])) < .02): continue
    if k in ('train', 'air') and not re.search('station|junction', n, re.I): continue
    seen.append((n, g)); o = ORDER.get(k, 1); kept[k] += 1
    add('place', g, {1: 13, 2: 14, 3: 15}.get(o, 16), kind=k, name=n, order=o * 100 - round(x['confidence'] * 99)); find.append((n, k, g.y, g.x, max(4, 30 - o * 4)))
print(dict(kept), {k: len(v) for k, v in out.items()})

# Our own gali numbers. Free map data has a line for almost every lane but hardly any names, so pieces that run straight on are joined
# into one gali, and the galis of a colony are numbered from its middle outwards: "Shri Nagar, Gali 12". These are the app's numbers, not official ones.
seg = {}; ends = collections.defaultdict(list); meets = collections.defaultdict(set)
for x in load('segment'):
    if x['subtype'] != 'road' or x['class'] not in ('residential', 'living_street', 'unclassified', 'unknown', 'service', 'tertiary', 'secondary', 'primary', 'trunk'): continue
    g = geo(x)
    if not g.intersects(BOX): continue
    r = RANK[x['class']]; seg[x['id']] = (g, r, nm(x))
    for c in x['connectors'] or []: meets[c['connector_id']].add(x['id'])
    if r in (4, 5) and not nm(x):
        cs = x['connectors']; ends[cs[0]['connector_id']].append((x['id'], 0)); ends[cs[-1]['connector_id']].append((x['id'], -1))
def way(i, e): # direction in which a piece leaves its end
    c = list(seg[i][0].coords); a, b = (c[0], c[1]) if e == 0 else (c[-1], c[-2]); return np.arctan2((b[1] - a[1]) * 111, (b[0] - a[0]) * 105)
boss = {i: i for v in ends.values() for i, _ in v}
def top(i):
    while boss[i] != i: boss[i] = boss[boss[i]]; i = boss[i]
    return i
for c, v in ends.items():
    pairs = sorted((abs(np.pi - abs((way(*a) - way(*b) + np.pi) % (2 * np.pi) - np.pi)), n, m) for n, a in enumerate(v) for m, b in enumerate(v) if n < m); used = set()
    for bend, n, m in pairs:
        if bend < .6 and n not in used and m not in used and top(v[n][0]) != top(v[m][0]): used |= {n, m}; boss[top(v[n][0])] = top(v[m][0])
strokes = collections.defaultdict(list)
for i in boss: strokes[top(i)].append(i)
links = collections.defaultdict(set)
for c, ids in meets.items():
    for a in ids:
        if a in boss: links[top(a)] |= {b for b in ids if b not in boss or top(b) != top(a)}
centres = [(f['properties']['name'], shapely.geometry.shape(f['geometry'])) for f in out['area']]
flat = lambda p, q: np.hypot((p.x - q.x) * 105000, (p.y - q.y) * 111000)
lanes = []
for t, ids in strokes.items():
    g = shapely.line_merge(shapely.union_all([seg[i][0] for i in ids])); m = shapely.affinity.scale(g, 105000, 111000, origin=(0, 0)).length
    if m < 35: continue
    mid = max(getattr(g, 'geoms', [g]), key=lambda q: q.length).interpolate(.5, normalized=True)
    if not mid.within(BOX): continue
    n, p = min(centres, key=lambda c: flat(c[1], mid)); d = flat(p, mid)
    lanes.append(dict(t=t, g=g, m=m, mid=mid, area=n if d < 1200 else '', d=d))
# houses that stand on each gali
tree = shapely.STRtree([l['g'] for l in lanes]); homes = np.array([geo(x).centroid for x in load('building')])
near, dist = tree.query_nearest(homes, return_distance=True, all_matches=False)
hit = [(int(h), int(l)) for h, l, d in zip(near[0], near[1], dist) if d < .00028]; count = collections.Counter(l for _, l in hit)
for i, l in enumerate(lanes): l['homes'] = count[i]
number = collections.Counter()
for l in sorted((l for l in lanes if l['area'] and l['homes'] >= 3), key=lambda l: l['d']): number[l['area']] += 1; l['no'] = number[l['area']]
byline = {l['t']: l for l in lanes}; galis = []
for l in lanes:
    if 'no' not in l: continue
    names = sorted({seg[b][2] for b in links[l['t']] if seg[b][2]}); big = min((seg[b][1] for b in links[l['t']]), default=9)
    more = sorted({byline[top(b)]['no'] for b in links[l['t']] if b in boss and byline.get(top(b), {}).get('area') == l['area'] and 'no' in byline.get(top(b), {})})
    g = shapely.simplify(l['g'], .00001); line = [[[round(a, 6), round(b, 6)] for a, b in q.coords] for q in getattr(g, 'geoms', [g])]
    galis.append((l['area'], l['no'], round(l['m']), l['homes'], '|'.join(names[:3]), int(big), ','.join(map(str, more[:12])), l['mid'].y, l['mid'].x, json.dumps(line, separators=(',', ':'))))
    add('gali', l['g'], 15, no=l['no'], area=l['area'], long=int(l['m'] > 120))
# the road network, so the app finds the way to a door by itself: junctions and the pieces of road between them
from shapely.ops import substring
SPEED = {1: 38, 2: 32, 3: 27, 4: 22, 5: 17, 6: 13}; nodes = {}; edges = []
for x in load('segment'):
    if x['id'] not in seg: continue
    g, r, _ = seg[x['id']]; cs = x['connectors'] or []; back = any((a.get('access_type') == 'denied') and ((a.get('when') or {}).get('heading') == 'backward') for a in x['access_restrictions'] or [])
    for a, b in zip(cs, cs[1:]):
        w = substring(g, a['at'], b['at'], normalized=True)
        if w.geom_type != 'LineString' or a['connector_id'] == b['connector_id']: continue
        ids = [nodes.setdefault(c['connector_id'], (len(nodes), pt[1], pt[0])) for c, pt in ((a, w.coords[0]), (b, w.coords[-1]))]
        m = sum(np.hypot((p[0] - q[0]) * 105000, (p[1] - q[1]) * 111000) for p, q in zip(w.coords, w.coords[1:]))
        edges.append((ids[0][0], ids[1][0], round(m, 1), SPEED[r], int(back), json.dumps([[round(p[0], 6), round(p[1], 6)] for p in w.coords], separators=(',', ':'))))
print('junctions', len(nodes), 'pieces of road', len(edges), 'one way', sum(e[4] for e in edges))
print('galis', len(galis), 'in', len(number), 'colonies')

args = []
for k, v in out.items():
    open(f'{k}.geojsonl', 'w').write('\n'.join(json.dumps(f, separators=(',', ':')) for f in v)); args += ['-L', f'{k}:{k}.geojsonl']
subprocess.run(['tippecanoe', '-q', '-f', '-o', 'nanded.mbtiles', '-Z9', '-z16', '--no-tile-size-limit', '--no-feature-limit', '-r1', '--simplification=4', '--no-tiny-polygon-reduction', '-b', '12', *args], check=True)
a = sqlite3.connect('nanded.mbtiles'); import os
if os.path.exists(sys.argv[1]): os.remove(sys.argv[1])
b = sqlite3.connect(sys.argv[1]); b.executescript('CREATE TABLE tiles(z INT,x INT,y INT,data BLOB,PRIMARY KEY(z,x,y)) WITHOUT ROWID; CREATE TABLE places(name TEXT,kind TEXT,lat REAL,lng REAL,weight INT); CREATE TABLE galis(area TEXT,no INT,len INT,homes INT,joins TEXT,big INT,more TEXT,lat REAL,lng REAL,line TEXT); CREATE TABLE roads(a INT,b INT,m REAL,speed INT,oneway INT,line TEXT);')
n = 0
for z, x, y, d in a.execute('select zoom_level,tile_column,tile_row,tile_data from tiles'): b.execute('insert into tiles values(?,?,?,?)', (z, x, 2 ** z - 1 - y, d)); n += 1
b.executemany('insert into places values(?,?,?,?,?)', find); b.executemany('insert into roads values(?,?,?,?,?,?)', edges); b.executemany('insert into galis values(?,?,?,?,?,?,?,?,?,?)', galis); b.commit(); b.execute('vacuum'); print(n, 'tiles', len(find), 'places', os.path.getsize(sys.argv[1]) // 1024, 'KB')
