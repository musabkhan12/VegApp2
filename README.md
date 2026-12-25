# Sabzi app

Ek server mein teen app:

| Kaun | Link | Kya karta hai |
|---|---|---|
| Customer | `/` | Sabzi chunna, map par ghar, time slot, coupon, UPI/cash, tracking, rating |
| Aap | `/admin` | Orders, roz ke rate, stock, waste, riders, coupons, profit report, backup |
| Rider | `/rider` | Raasta, call, customer ka code, cash ka hisaab |

## 1. Apne computer par dekho
1. [Node.js](https://nodejs.org) 22.13 ya naya install karo.
2. Is folder mein terminal kholo aur chalao: `node server.js`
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
3. **Items:** asli photo lagao, jo nahi bechte use hide karo.
4. **Riders:** rider jodo. Khud deliver karte ho to khud ko jodo.
5. `public/policy.html` mein apna naam, pata aur niyam likho.
6. Khud 2-3 order karke dekho.

## 4. Razorpay (UPI, card)
1. Razorpay account activate karo. Pehle **test keys** se try karo.
2. Keys `.env` mein daalo aur `docker compose up -d` chalao.
3. Dashboard mein webhook banao: `https://aapkadomain/api/razorpay/webhook`, event `payment.captured`. Uska secret `RAZORPAY_WEBHOOK_SECRET` mein daalo.
4. Payment ka **automatic capture** on rakho.
5. Test payment pass ho, tab live keys daalo.

Refund Razorpay dashboard se karna hai. App batata hai kis order ka refund baaki hai.

## 5. Phone mein app
- **Android:** Chrome menu > Add to Home screen / Install app.
- **iPhone:** Safari > Share > Add to Home Screen.
- **Play Store:** site live hone ke baad [PWABuilder](https://www.pwabuilder.com) mein link daalkar Android package banao. Woh jo `assetlinks.json` dega, use `public/.well-known/` mein rakho.
- **App Store:** Apple sirf website jaisi app reject kar sakta hai, isliye iPhone app ke liye alag kaam lagega.

## 6. Branding badalna
- **Naam:** Admin > Settings
- **Rang:** `public/style.css` mein upar `:root` wali line. Browser bar ka rang: `#23323a` HTML files aur `server.js` mein
- **Icon:** `public/icons/` ki dono PNG usi naam aur size mein badlo

## 7. Backup
Admin > Report > **Download full backup** roz karo aur server ke bahar rakho. Isme customer ki details hain, kisi ko mat do. Photo is backup mein nahi aati.
Wapas laane ke liye app band karke file ko data folder mein `shop.db` naam se rakho aur purani `shop.db-wal` aur `shop.db-shm` hata do.

## Kya nahi hai
SMS/OTP login, kai dukaanein, apne aap refund, app band hone par notification. Rider ki location tabhi dikhti hai jab uski screen khuli ho.
