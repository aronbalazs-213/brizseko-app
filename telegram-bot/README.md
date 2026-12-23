# Brizséko Telegram Bot – új verzió

Ez a mappa egy külön Cloudflare Worker-alapú Telegram botot tartalmaz. Nem módosítja a meglévő webáruház Workerét.

## Funkciók az első verzióban

- Magyar nyelvű vásárlói menü: Áruház, Kuponok, Hírek, Információk, Kapcsolat.
- /start, /menu, /help és /admin parancsok.
- Admin menü: hírküldés és feliratkozói statisztika.
- Hírküldésnél kötelező előnézet és külön jóváhagyás.
- Feliratkozó beszélgetések tárolása Cloudflare KV-ban.
- Telegram webhook titokkal védett végpont.
- Adminjogosultság Telegram numerikus felhasználói azonosító alapján.

## Fontos korlátok

- A bot még nincs telepítve és nincs összekötve a Telegrammal.
- A bot nem látja automatikusan a Mozello rendeléseit. A meglévő Mozello Free csomag Store API-ja nem érhető el; a rendeléskezelés külön integrációt igényel.
- A Kuponok és Kapcsolat szövege környezeti változóval állítható.
- Anna, Réka, Áron és Dániel jogosultságát csak a saját Telegram numerikus ID-juk ismeretében lehet biztonságosan beállítani. A neveket vagy @felhasználóneveket nem használjuk jogosultság-ellenőrzésre.

## Cloudflare beállítás

1. Hozz létre egy Worker KV namespace-t, például `brizseko-bot-kv` néven.
2. Másold a `wrangler.toml.example` fájlt `wrangler.toml` néven, és írd be a KV namespace azonosítóját.
3. A `telegram-bot` mappában állítsd be a titkokat:
   - `npx wrangler secret put TELEGRAM_BOT_TOKEN`
   - `npx wrangler secret put TELEGRAM_WEBHOOK_SECRET` (csak betűket, számokat, aláhúzást és kötőjelet használó, 1–256 karakteres véletlen érték)
   - `npx wrangler secret put OWNER_ID` (Anna numerikus Telegram ID-ja)
   - `npx wrangler secret put ADMIN_IDS` (Réka, Áron és Dániel numerikus ID-ja, vesszővel elválasztva)
4. Telepítés: `npx wrangler deploy`
5. A Telegram webhook beállításakor a Worker URL-jét használd, útvonala `/telegram/webhook`, a Telegram `secret_token` értéke pedig pontosan a `TELEGRAM_WEBHOOK_SECRET` legyen.

**A bot tokenjét, webhook titkát és adminazonosítókat ne töltsd fel GitHubra, és ne küldd el chatben.**
