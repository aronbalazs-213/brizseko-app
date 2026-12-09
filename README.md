# Brizséko alkalmazás

Android WebView alkalmazás, amely a meglévő https://brizseko.mozello.shop webáruházat nyitja meg alkalmazásablakban.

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