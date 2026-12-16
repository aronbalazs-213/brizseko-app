# Brizséko alkalmazás

Android WebView alkalmazás, amely a meglévő https://brizseko.mozello.shop webáruházat nyitja meg alkalmazásablakban.

## Brizséko saját áruház és Admin (Cloudflare)

A `cloudflare/` mappa tartalmazza a különálló Brizséko rendelési rendszer első verzióját:
- `src/index.js`: Worker API (terméklista, rendelésleadás, admin végpontok)
- `schema.sql`: D1 adatbázistáblák és a négy induló termék
- `public/index.html`: vásárlói áruház és `/admin` felület
- `wrangler.toml.example`: Cloudflare-konfigurációs minta

**Fontos:** ez külön rendelési adatbázist használ, nem a Mozello natív rendeléslistáját vagy termékkészletét módosítja. A Mozello Free csomag Store API-ja nem érhető el. A Mozello oldalra majd külső áruház-linket vagy – ha a szerkesztő engedi – beágyazást lehet tenni.

### Egyszeri Cloudflare-beállítás

1. A Cloudflare Dashboardban hozz létre egy **D1** adatbázist `brizseko-db` néven.
2. Másold le a D1 adatbázis azonosítóját.
3. Másold a `wrangler.toml.example` fájlt `wrangler.toml` néven, és a `PASTE_D1_DATABASE_ID_HERE` helyére írd be az azonosítót.
4. A `cloudflare/` mappában futtasd:
   ```sh
   npx wrangler d1 execute brizseko-db --remote --file=./schema.sql
   ```
5. Állíts be egy hosszú, egyedi admin kulcsot (ne küldd el senkinek):
   ```sh
   npx wrangler secret put ADMIN_TOKEN
   ```
6. Telepítsd a Workert:
   ```sh
   npx wrangler deploy
   ```

A deploy után az áruház a Worker URL-jén, az admin pedig annak `/admin` útvonalán érhető el. Az admin kulcsot csak a belépőmezőbe kell beírni; a kód nem tárolja tartósan.

### Induló termékek

- Brizséko – 60 грн
- Mircsék – 50 грн
- Colito – 50 грн
- Brizséko Fagylalt (8 db) – 80 грн

A kezdeti készlet mindegyik terméknél 0; az Adminban kell beállítani a tényleges készletet.

## APK készítése

1. Nyisd meg a GitHub Actions fület.
2. Válaszd a **Build Brizseko APK** munkafolyamatot.
3. Kattints a **Run workflow** gombra.
4. Sikeres futás után a futás oldalának alján, az Artifacts résznél tölthető le a **Brizseko-APK**.

Ez egy tesztelésre szánt debug APK. Nyilvános terjesztéshez később aláírt release build szükséges.

## PWA fájlok

A pwa mappában lévő fájlok csak minták. A PWA telepítéshez a manifestet és a service workert a webáruház saját domainjén, a megfelelő gyökérútvonalakon kell kiszolgálni. A GitHub repository önmagában nem teszi ezeket elérhetővé a Mozello domainjén.

## Ikon

A jelenlegi forrásban egyszerű, Brizséko-színvilágú helyettesítő ikon szerepel. A hivatalos logó pontos PNG-változatát külön kell beilleszteni a launcher ikonok helyére.


## ChatGPT ↔ Mozello kapcsolat

A `mozello-bridge/` mappa külön, hitelesített MCP-kapcsolatot tartalmaz a Mozello Store API-hoz. Ez teszi majd lehetővé, hogy a ChatGPT-ből lekérdezhetők legyenek a termékek, és jóváhagyással módosítható legyen egy termék ára vagy készlete.

A bridge még nincs telepítve: ehhez külön Worker telepítés és két szerveroldali titok (`MOZZELLO_API_KEY`, `BRIDGE_ACCESS_KEY`) szükséges. A titkokat soha ne commitold a GitHubra. A ChatGPT-plugin csak a Worker pontos, telepítés utáni MCP URL-jének ismeretében hozható létre.
