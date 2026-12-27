'use strict';
// Turns Hindi, Marathi, Urdu and English spellings into one simple form, so "श्रीनगर", "Shree Nagar" and "shrinagar" meet.
const DEV = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'ch', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', ऩ: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ऱ: 'r', ल: 'l', ळ: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', क़: 'k', ख़: 'kh', ग़: 'g', ज़: 'z', ड़: 'd', ढ़: 'dh', फ़: 'f' };
const VOWEL = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ru', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e' };
const SIGN = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ru', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e', 'ॆ': 'e', 'ॊ': 'o' };
const URDU = { ا: 'a', آ: 'a', أ: 'a', ب: 'b', پ: 'p', ت: 't', ٹ: 't', ث: 's', ج: 'j', چ: 'ch', ح: 'h', خ: 'kh', د: 'd', ڈ: 'd', ذ: 'j', ر: 'r', ڑ: 'd', ز: 'j', ژ: 'j', س: 's', ش: 'sh', ص: 's', ض: 'j', ط: 't', ظ: 'j', غ: 'g', ف: 'f', ق: 'k', ک: 'k', ك: 'k', گ: 'g', ل: 'l', م: 'm', ن: 'n', ں: 'n', و: 'o', ؤ: 'o', ہ: 'h', ه: 'h', ة: 'h', ھ: 'h', ی: 'i', ي: 'i', ى: 'i', ئ: 'i', ے: 'e', ۓ: 'e' };
const DIGIT = (c) => { const n = c.charCodeAt(0); return n >= 0x966 && n <= 0x96f ? String(n - 0x966) : n >= 0x6f0 && n <= 0x6f9 ? String(n - 0x6f0) : n >= 0x660 && n <= 0x669 ? String(n - 0x660) : null; };

function latin(text) { // any of the scripts to simple Latin letters
  const s = [...String(text).normalize('NFC').replace(/([\u0915-\u0939])\u093c/g, (m, c) => ({ ड: 'ड़', ढ: 'ढ़', ज: 'ज़', फ: 'फ़' }[c] || c).normalize('NFD').replace(/\u093c/g, c === 'ज' ? '\u0001' : ''))]; let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s[i + 1];
    if (DEV[c]) { let k = i + 1, z = DEV[c]; if (s[k] === '\u0001') k++; const m = s[k]; if (SIGN[m]) { out += z + SIGN[m]; i = k; } else if (m === '्') { out += z; i = k; } else { out += z + (m && (DEV[m] || m === 'ं' || m === 'ँ' || m === 'ः') ? 'a' : ''); i = k - 1; } } // the last "a" of a word is not spoken
    else if (VOWEL[c]) out += VOWEL[c]; else if (c === 'ं' || c === 'ँ') out += n && /[पफबभम]/.test(n) ? 'm' : 'n'; else if (c === '\u200c' || c === '\u200d' || c === 'ः' || c === '\u0001') continue;
    else if (c === 'و' && !/[a-z]$/.test(out)) out += 'v'; else if (URDU[c]) out += URDU[c]; else if (/[\u064b-\u065f\u0670ع]/.test(c)) continue; else out += DIGIT(c) ?? c;
  }
  return out.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase();
}
const plain = (t) => latin(t).replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\b([a-z]) (?=[a-z]\b)/g, '$1'); // "M K" and "M.K." become "mk"
// how a word sounds: one letter for sounds that people spell in many ways
const sound = (w) => /\d/.test(w) ? w : w.replace(/ph/g, 'f').replace(/chh?/g, 'C').replace(/c(?=[eiy])/g, 's').replace(/[ck]h?|q/g, 'k').replace(/C/g, 'ch').replace(/sh/g, 's').replace(/z/g, 'j').replace(/w/g, 'v').replace(/ee|ii|y$|ey$/g, 'i').replace(/oo|uu/g, 'u').replace(/ou|au|ov(?=[^aeiou]|$)/g, 'o').replace(/ai|ay/g, 'e').replace(/([gtdbj])h/g, '$1').replace(/aa+/g, 'a').replace(/(.)\1+/g, '$1').replace(/(..)a$/, '$1');
const bones = (w) => w.replace(/ch/g, 'C').replace(/[aeiouyhv]/g, ''); // only the hard sounds: Urdu leaves most vowels out
function far(a, b, max) { // letters to change to get from a to b, with a swap of two neighbours as one change
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); low = Math.min(low, c[j]); }
    if (low > max) return max + 1; p2 = p; p = c;
  }
  return p[b.length];
}

/* Words for a type of place, in the four languages. Every faith has the same number of ways in. */
const TYPES = {
  hall: 'hall|हॉल|ہال|function hall|marriage hall|mangal karyalay|mangal karyalaya|banquet|banquet hall|lawn|lawns|shadi khana|shaadi hall|फंक्शन हॉल|मंगल कार्यालय|शादी हॉल|लॉन्स|فنکشن ہال|شادی خانہ|شادی ہال',
  mosque: 'masjid|mosque|dargah|मस्जिद|मशीद|दरगाह|مسجد|درگاہ', temple: 'mandir|temple|devasthan|मंदिर|मन्दिर|देऊळ|مندر', gurudwara: 'gurudwara|gurdwara|गुरुद्वारा|गुरूद्वारा|گرودوارہ|گردوارہ|گوردوارہ', church: 'church|girja ghar|girjaghar|chapel|चर्च|गिरजाघर|چرچ|گرجا گھر', vihara: 'buddha vihar|vihara|buddh vihar|बुद्ध विहार|बौद्ध विहार|بدھ وہار',
  hospital: 'hospital|clinic|dawakhana|davakhana|aspatal|rugnalaya|doctor|हॉस्पिटल|अस्पताल|दवाखाना|रुग्णालय|क्लिनिक|डॉक्टर|ہسپتال|اسپتال|دواخانہ|ڈاکٹر', medical: 'medical|medical store|medical shop|pharmacy|chemist|मेडिकल|दवा की दुकान|औषध दुकान|میڈیکل',
  school: 'school|shala|vidyalaya|vidyalay|madrasa|स्कूल|शाळा|विद्यालय|اسکول|مدرسہ', college: 'college|university|mahavidyalaya|polytechnic|कॉलेज|महाविद्यालय|विद्यापीठ|کالج|یونیورسٹی', food: 'restaurant|food|dhaba|khana|cafe|bhojanalay|रेस्टोरेंट|रेस्टॉरंट|ढाबा|भोजनालय|खाना|ریستوران|ہوٹل کھانا', hotel: 'hotel|lodge|होटल|हॉटेल|लॉज|ہوٹل|لاج',
  grocery: 'grocery|grocery shop|kirana|kirana shop|kirana store|kirana dukan|general store|super market|supermarket|किराना|किराणा|किराणा दुकान|किराना दुकान|کرانہ|کریانہ', vegmarket: 'vegetable market|vegetables market|sabzi mandi|sabji mandi|sabzi market|sabji market|bhaji market|bhaji mandai|mandi|mandai|सब्जी मंडी|सब्ज़ी मंडी|भाजी मंडई|भाजी मार्केट|सब्जी मार्केट|मंडई|سبزی منڈی|سبزی مارکیٹ', market: 'market|mall|bazar|bazaar|shopping|मार्केट|बाजार|बाज़ार|मॉल|بازار|مارکیٹ',
  bus: 'bus stop|bus stand|bus station|bus|बस स्टॉप|बस स्टैंड|बस स्थानक|बस स्टँड|بس اسٹاپ|بس اسٹینڈ', train: 'railway station|railway|train|station|रेलवे स्टेशन|रेल्वे स्टेशन|ریلوے اسٹیشن', society: 'society|apartment|apartments|housing society|सोसायटी|सोसाइटी|अपार्टमेंट|سوسائٹی|اپارٹمنٹ', area: 'colony|area|locality|mohalla|nagar|कॉलनी|कॉलोनी|मोहल्ला|नगर|इलाका|परिसर|کالونی|محلہ|علاقہ',
  road: 'road|street|gali|galli|lane|रोड|रस्ता|गली|गल्ली|सड़क|سڑک|گلی|روڈ', public: 'government office|office|public office|सरकारी कार्यालय|कार्यालय|دفتر', police: 'police|police station|पुलिस|पोलीस|पुलिस स्टेशन|पोलीस स्टेशन|پولیس', bank: 'bank|atm|बैंक|बँक|एटीएम|بینک', fuel: 'petrol pump|petrol|पेट्रोल पंप|پٹرول پمپ', park: 'park|garden|udyan|पार्क|गार्डन|उद्यान|बगीचा|پارک|باغ',
};
const NEAR = 'near me|nearby|near my location|near by|near|paas|pass|ke paas|nazdeek|nazdik|jawal|javal|around me|closest|nearest|पास|के पास|नजदीक|नज़दीक|जवळ|जवळचे|जवळची|आसपास|قریب|نزدیک|پاس';
const HERE = 'my locality|my area|my location|where am i|mera ilaka|mera area|maza parisar|majha parisar|मेरा इलाका|माझा परिसर|मेरी लोकेशन|मैं कहाँ हूँ|मी कुठे आहे|میرا علاقہ';
const FILL = 'nanded|maharashtra|me|my|mera|mere|meri|location|locality|in|the|of|at|to|ka|ke|ki|se|is|wala|wali|नांदेड|नांदेड़|मेरे|मेरी|माझ्या|माझे|का|के|की|में|मध्ये|मधील|च्या|ला|ناندیڑ|ناندیڈ|میرے|کے|کی|کا|میں';
const SAME = Object.fromEntries([['sarkari', 'government'], ['shaskiya', 'government'], ['shasakiya', 'government'], ['govt', 'government'], ['putla', 'statue'], ['thana', 'police'], ['chouk', 'chowk'], ['marg', 'road'], ['rasta', 'road']].map((p) => p.map((w) => sound(w))));
const table = (text, to) => text.split('|').map((p) => [plain(p).split(' ').map(sound), to]).filter(([p]) => p[0]);
const PHRASES = Object.entries(TYPES).flatMap(([k, t]) => table(t, k)).sort((a, b) => b[0].length - a[0].length);
const NEARS = table(NEAR, 1).sort((a, b) => b[0].length - a[0].length), HERES = table(HERE, 1), FILLS = new Set(table(FILL, 1).map(([p]) => p[0]));
const same = (a, b, bone) => a === b || (b.length > 5 && a[0] === b[0] && far(a, b, 1) <= 1) || (bone && a.length > 2 && bones(a).length > 2 && bones(a) === bones(b));
const at = (words, phrase, i, bone) => phrase.every((p, j) => words[i + j] !== undefined && same(words[i + j], p, bone));
const cut = (words, list, bone) => { for (const [p, k] of list) for (let i = 0; i + p.length <= words.length; i++) if (at(words, p, i, bone)) return { k, i, n: p.length }; return null; };

function read(text) { // what the customer means: { words, type, rest, near, here, pin }
  const bone = /[\u0600-\u06ff]/.test(text), all = plain(text).split(' ').filter(Boolean), snd = all.map(sound), pin = all.find((w) => /^\d{6}$/.test(w)) || '';
  if (HERES.some(([p]) => p.length === snd.length && at(snd, p, 0, bone))) return { words: [], type: '', rest: [], near: true, here: true, pin: '', bone };
  let left = all.map((w, i) => ({ w, s: snd[i] })), type = '', near = false; const drop = (c) => { left = left.filter((_, i) => i < c.i || i >= c.i + c.n); };
  const n = cut(left.map((x) => x.s), NEARS, bone); if (n) { near = true; drop(n); }
  const words = left.filter((x) => !FILLS.has(x.s) && x.w !== pin); left = words; for (const x of words) if (SAME[x.s]) x.s = SAME[x.s];
  const t = cut(left.map((x) => x.s), PHRASES, bone); if (t) { type = t.k; drop(t); }
  return { words, type, rest: left, near, here: false, pin, bone };
}

module.exports = { plain, sound, bones, far, read, TYPES };
