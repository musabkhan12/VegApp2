# Sabzi app

Ek server mein teen app:

| Kaun | Link | Kya karta hai |
|---|---|---|
| Customer | `/` | Photo wali dukaan, search, dishes, map par ghar, coupon, UPI/cash, live tracking, har sabzi ki rating |
| Aap | `/admin` | Aaj ka hisaab, orders (purane bhi, search ke saath), roz ke rate, stock, waste, customers, riders, coupons, report, backup |
| Rider | `/rider` | Sabse paas wala ghar pehle, raasta, call, customer ka code, cash ka hisaab, "Can't deliver" batana |

## 1. Apne computer par dekho
1. [Node.js](https://nodejs.org) 22.13 ya naya install karo.
2. `start.bat` par double click karo. Yeh purana server band karke naya chalata hai aur dukaan browser mein kholta hai. (Ya terminal mein: `node server.js`.)
3. Admin password terminal mein **sirf ek baar** dikhega. Likh lo.
4. Browser mein `http://localhost:3000` kholo.

Kuch install (npm) nahi karna. Test chalane ke liye: `npm test`

## 2. Internet par live karo
Chahiye: ek domain aur ek Linux server (VPS, 1 GB RAM).

1. Domain ka **A record** server ke IP par lagao. Ports 80 aur 443 khule rakho.
2. Server par [Docker](https://docs.docker.com/engine/install/) install karo aur yeh folder upload karo.
3. `cp .env.example .env` chalao. `.env` mein `DOMAIN` aur `ADMIN_PASSWORD` (10+ akshar) bharo.
4. `docker compose up -d --build` chalao. HTTPS apne aap lag jata hai.
5. `https://aapkadomain/admin` kholo.

Naya code daalne ke baad step 4 dobara chalao. Data bana rahega. **`docker compose down -v` kabhi mat chalana, usse saara data mit jata hai.**

## 3. Pehli baar ki setting
1. **Settings:** dukaan ka naam, WhatsApp number, map par dukaan, delivery distance, fee, time.
2. **Today's rates:** andar ke rate aur stock **sirf example hain**. Apne rate daalo.
3. **Items:** ready photo chuno ya apni photo lagao. Jo nahi bechte use hide karo. Market price tabhi bharo jab woh sach ho.
   Dishes wali list `public/customer/app.js` mein upar `DISHES` mein hai. Item ka English naam wahi rakho jo wahan likha hai.
4. **Riders:** rider jodo. Khud deliver karte ho to khud ko jodo.
5. `public/policy.html` mein apna naam, pata aur niyam likho.
6. **Settings > Delivery times:** ek time mein zyada se zyada kitne order lene hain woh likho. 0 matlab koi limit nahi.
7. Khud 2-3 order karke dekho.

## 4. Razorpay (UPI, card)
1. Razorpay account activate karo. Pehle **test keys** se try karo.
2. Keys `.env` mein daalo aur `docker compose up -d` chalao.
3. Dashboard mein webhook banao: `https://aapkadomain/api/razorpay/webhook`, event `payment.captured`. Uska secret `RAZORPAY_WEBHOOK_SECRET` mein daalo.
4. Payment ka **automatic capture** on rakho.
5. Test payment pass ho, tab live keys daalo.

Refund Razorpay dashboard se karna hai. App batata hai kis order ka refund baaki hai.

## Hafte ki tokri (weekly basket)
Customer ek baar tokri banata hai: saaman, din, time aur pata. Har hafte (ya har doosre hafte) order apne aap banta hai.
- Order ek din pehle **raat 8 baje** banta hai, us din ke rate par. Payment cash on delivery.
- Customer 8 baje tak skip, change, pause ya stop kar sakta hai. Ek din pehle subah 10 baje yaad dilaya jata hai.
- Server 8 baje chalu hona chahiye. Band ho to order server chalu hote hi banta hai, agar delivery time nikla na ho.
- **Admin > Weekly baskets** mein agle din ki poori mandi list dikhti hai.

## Bhaav check (Blinkit, Instamart, JioMart, bazaar)
- **Admin > Bhaav check:** subah doosri app kholo, apne area ka rate dekho, rate aur pack size likho, Save dabao. App khud same pack size par hisaab karta hai.
- Customer ko rate 36 ghante dikhta hai, check karne ke time ke saath. Phir apne aap chhup jata hai.
- **Sirf woh rate likho jo sach mein dekha ho.** Jo item doosri app mein sasta hai woh bhi page par dikhta hai. Isse bharosa banta hai aur galat vigyapan ka jhagda nahi hota.
- Delivery aur doosre charge is hisaab mein nahi hain. Page par yeh likha hai.

**Do bill:** Admin > Bhaav check mein us app ka delivery charge, free delivery ki limit aur handling charge bhi likho. Customer ko "Sabzi ek, bill do" mein dono poore bill dikhte hain. Charge 7 din baad khud hat jate hain. Yeh bill tabhi dikhta hai jab aapka total kam ho. Poori list Bhaav check page par hamesha dikhti hai.

## Meri Rasoi, Gullak aur "Not fresh?"
- **Meri Rasoi:** delivered sabzi customer ki rasoi mein apne aap aati hai. App batata hai pehle kya use karein aur kya banayein. Yeh list sirf customer ke phone par rehti hai. Din andaaze se hain (`public/kitchen.js` mein `KEEPS`).
- **Gullak:** **Admin > Settings** mein percent likho (0 = band). Har delivered order ka utna hissa customer ke Gullak mein jata hai aur agle order mein kat-ta hai. Sirf account wale customer ko milta hai. Yeh kharcha aapka hai, isliye 1 ya 2 se shuru karo.
- **Not fresh?:** customer delivery ke baad (24 ghante, Settings mein badlo) bata sakta hai. **Admin > Freshness reports** mein aap Gullak mein paisa do, agle order mein taza bhejo, ya band karo.
- Dil (heart) wale item ka rate 5% ya zyada gire to customer ko khabar milti hai.

## Grow: customer ko order karne ki wajah
**Admin > Grow** mein har cheez ka kharcha likha hai. Gali order, Gullak aur Sabzi card shuru mein band hain, kyunki unka paisa aap dete ho.
- **Parchi:** customer list likhta, paste karta ya bolta hai, app basket bana deta hai. Bolna browser ki apni voice service se chalta hai (Chrome, Edge) aur live site par https chahiye.
- **Budget ki tokri:** customer paisa aur log chunta hai, app aaj ke rate se basket bharta hai.
- **Gali order:** 500 m ke andar ke padosi ek hi time par order karte hain. Jitne ghar aapne likhe utne jud jayen to sabki delivery free. Sirf cash on delivery.
- **Sabzi card:** har delivered order par ek stamp. Card poora hone par gift Gullak mein jata hai. Sirf account wale customer ko.
- **Aaj ki mandi:** Admin > Aaj ki mandi mein aaj ki asli photo daalo. 24 ghante baad khud hat jati hai.
- **Mera hisaab** aur **Kyun yahan se:** mahine ka kharcha, aur bazaar jaane ka kharcha customer ke apne number se. Dukaan ke number (kitne order, rating) tabhi dikhte hain jab 10 delivered order ya 5 rating ho jayen.

## Nanded map: apni gali ka naam jodo
- Customer ka map page: `/#map`. Kisi bhi ghar ya gali par tap karo, aas paas ki jagah dikhti hai.
- Free map data mein zyadatar galiyon ke naam nahi hain. **Admin > Live map > Add a name to the map** se apni gali, colony ya dukaan ka naam jodo. Woh turant map aur search mein aata hai.
- Satellite photo ke liye (optional) Esri ki free key **Admin > Settings** mein daalo. Key server par hi rehti hai.

## 5. Phone mein app
- **Android:** Chrome menu > Add to Home screen / Install app.
- **iPhone:** Safari > Share > Add to Home Screen.
- **Play Store:** site live hone ke baad [PWABuilder](https://www.pwabuilder.com) mein link daalkar Android package banao. Woh jo `assetlinks.json` dega, use `public/.well-known/` mein rakho.
- **App Store:** Apple sirf website jaisi app reject kar sakta hai, isliye iPhone app ke liye alag kaam lagega.

## Customer account, refund aur activity

- **Account:** customer mobile number aur password se account bana sakta hai. Orders aur address har phone par milte hain. Bina account ke bhi order ho sakta hai. Number SMS se check nahi hota.
- **Password bhool gaye:** Admin > Customers mein chaabi (key) dabao. Pehle customer ko call karke pakka karo, phir code batao.
- **Refund:** cancel hue online order par Admin > Orders mein Refund dabao. Paisa Razorpay se wapas jaata hai. Razorpay webhook mein `refund.processed` aur `refund.failed` bhi on karo.
- **Activity:** Admin > Activity mein har badlav dikhta hai (180 din).
- **Nanded ka map:** `map/nanded.db` file mein hai (gharon ke outline, sadak, Godavari, landmarks). Internet ki map service nahi chahiye. Map sirf Nanded dikhata hai. Naya data lana ho to `tools/nanded-1-download.py` aur phir `tools/nanded-2-build.py` chalao.
- **Live map ka raasta:** app khud Nanded ke apne map se nikalta hai, koi bahar ki service nahi. Is mein live traffic nahi hota. Doosra road server lagana ho to `.env` mein `ROUTER_URL` likho.

## Alerts (notification) aur Updates

- Customer: ghanti (bell) mein har order ki khabar dikhti hai. "Turn on alerts" dabane par packed, on the way, rider paas hai, aur delivered ka alert phone par aata hai, app band ho tab bhi.
- Admin: Today ya Updates page par "Turn on alerts" dabayein. Naya order, cancel, rider ki problem aur khatam hota stock ka alert aata hai.
- Rider: naye delivery ka alert.
- Yeh free hai, koi account nahi chahiye. Phone par alerts ke liye website https par honi chahiye (computer par `localhost` chalta hai). iPhone par pehle app ko Home Screen par add karna padta hai.

## Jagah ki list (Admin > Places)
- App mein Nanded ki 3,283 jagah hain, free data se. Customer Hindi, Marathi, English ya Urdu mein dhoondh sakta hai. Galat spelling bhi chalti hai.
- Har jagah par likha hota hai ki dukaan ne check ki hai ya nahi. **Admin > Places** mein jagah dhoondho, naam aur pin theek karo, "I have checked this place" chalu karo.
- Jagah nahi mili to app andaza nahi lagata. Customer "Add this place" se bhejta hai, aap Admin > Places mein dekh kar map par daalte ho.
- Band ho chuki jagah ko "Closed or wrong" se hatao. Baad mein wapas la sakte ho.

## Live map (Admin)

Admin > Live map par saare khule order aur rider ek saath dikhte hain. Pin dabane par order khulta hai.

## Tyohaar calendar aur rasoi

- **Calendar:** Ekadashi, Sankashti, Gudi Padwa, Ganeshotsav jaise din apne aap announcement patti, Home aur `#calendar` par aate hain. Admin > Tyohaar calendar se koi din band karo ya apna din jodo. Admin > Today batata hai agle din ke liye kaunsi sabzi rakhni hai.
- **Calendar 31 December 2027 tak hai.** Uske baad `public/shared/calendar.js` mein naye saal ki tareekhein daalni hongi. Tareekh alag panchang mein ek din alag ho sakti hai, aur Eid chaand par hai.
- **Recipes:** `public/customer/recipes.js` mein 21 recipes hain. Sabzi ka naam Admin > Items ke English naam jaisa hi hona chahiye, warna recipe mein "Sold out" dikhega.
- Pages: `#dishes`, `#dish/pav-bhaji`, `#cook/pav-bhaji`, `#compare`, `#menu`, `#gyan`.

## Banner aur announcement

Admin > Banners: upar ki announcement patti aur home page ke sliding banners yahin se badlo. Kuch offers ke banner app khud bana leta hai.

## 6. Branding badalna
- **Naam:** Admin > Settings
- **Rang:** `public/shared/style.css` mein upar `:root` wali line. Browser bar ka rang: `#0b4a32` HTML files mein
- **Look:** drawings `public/shared/art.js` mein, thali photos `public/photos/t/` mein. Photo badlo to naya naam do, kyunki phone purani photo 7 din yaad rakhta hai
- **Icon:** `public/icons/` ki dono PNG usi naam aur size mein badlo

## Purane version se update
Bas files badlo aur server dobara chalao. Orders aur rate bane rehte hain. Purane data ki copy `data/before-update.db` (ya `before-update-v3.db`) mein ban jati hai. Phone mein khula app khud batata hai jab naya version aata hai: **Refresh** dabao.

## 7. Backup
Server roz apne aap `data/backups` mein ek copy banata hai aur pichle 7 din ki rakhta hai. Yeh usi computer par hai, isliye computer kharab hone se bachne ke liye bahar bhi copy rakho.
Admin > Report > **Download full backup** roz karo aur server ke bahar rakho. Isme customer ki details hain, kisi ko mat do. Aapki daali hui photos is backup mein nahi aati, woh `data/img` mein hain.
Wapas laane ke liye app band karke file ko data folder mein `shop.db` naam se rakho aur purani `shop.db-wal` aur `shop.db-shm` hata do.

## Licence
Photos, map aur icons ki jaankari `THIRD-PARTY.md` mein hai. Customer ko photo ka credit `/policy.html` par dikhta hai, use mat hatao.

## Bhasha (Hindi, Marathi, English)
Customer pehli baar bhasha chunta hai. Baad mein upar bhasha wale icon ya My account se badal sakta hai. Rider ke page par bhi yahi hai.
Shabd badalne ke liye `tools/lang/texts.txt` kholo (English | Hindi | Marathi), badlo, phir `node tools/lang/build.js` chalao. Naya shabd list mein na ho to English mein dikhta hai.

## OTP login
- **Test (free):** kuch set nahi karna. Apne computer par number likho, code kaali server window mein dikhega.
- **Asli SMS:** apna [Fast2SMS](https://www.fast2sms.com) account banao, `.env` mein `OTP_PROVIDER=fast2sms` aur `OTP_API_KEY` bharo, server dobara chalao. Har SMS ka paisa lagta hai. `OTP_PER_DAY` se roz ki limit rakho.
- SMS chalu na ho to internet par customer password se login karta hai.

## Folder aur technology
`docs/ARCHITECTURE.md` mein poora naksha hai: kaun si file kya karti hai aur naya feature kahan jodna hai.

## Kya nahi hai
Kai dukaanein ek saath. Admin sirf English mein hai. Rider ki location tabhi dikhti hai jab uski screen khuli ho.
