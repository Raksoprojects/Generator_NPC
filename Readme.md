# Generator BN — WFRP 4ed

Aplikacja webowa do szybkiego tworzenia **bohaterów niezależnych** (BN) do
**Warhammer Fantasy Roleplay 4 edycja**. Działa w przeglądarce na komputerze i
telefonie, bez serwera i bez instalacji (PWA, także offline).

Bazuje na danych i wyglądzie
[Karty Postaci Interaktywnej](https://github.com/Raksoprojects/Program_postac_GUI):
te same profesje, talenty, umiejętności i rasy, ta sama ciemna szata graficzna.
Źródłem Cech Stworzeń i Profili Bohaterów jest *Bestiariusz 2.0*.

## Co potrafi

- **Ludzie i rasy albo stworzenia** — BN z profesji (5 ras, 14 archetypów) albo
  jedno ze 111 stworzeń z Bestiariusza podręcznika i *Imperialnego Zwierzyńca*.
- **Trzy metody generowania**
  - **Losowa** — jedno kliknięcie, wszystko losowe.
  - **Pół-losowa** — ustawiasz dowolne pola (archetyp, poziom, rasa, płeć, imię,
    profesja, stworzenie, Cechy Stworzeń, dowódca), resztę losuje program.
  - **Własna** — wybierasz wszystko sam; rzuty są średnie (11), rozwinięcia bez
    losowych odchyleń, bez losowych cech opcjonalnych.
- **Walka na pierwszy rzut oka** — pod cechami broń w formacie
  `Topór (+9/116)` (obrażenia / wartość testu) z Zaletami i Wadami z kart
  *Pod Bronią* oraz redukcja obrażeń na lokacjach (Bonus z Wytrzymałości + PP).
- **Zaklęcia** dla czarujących (Magia Prosta + tradycje tajemne, guślarstwo,
  czarownictwo, nekromancja, Chaos) z opisami po kliknięciu, a z nieoficjalnego
  *Grimuaru* także Elementalizm, druidzka Tradycja Pór Roku, magia skavenów
  i zielonoskórych oraz nowe zaklęcia proste i tajemne (523 zaklęcia, 26 tradycji).
- **Czarowanie na pierwszy rzut oka** — przy broni: wartość Splatania i Rzucania
  z premiami PS (szaty +1/+2/+3, Precyzyjne Inkantowanie +1 PS), PZ −1 z
  umagicznionego kostura przy każdym zaklęciu oraz reguła tradycji (np. Ognia:
  +1 poziom Podpalenia). Przedmioty magiczne w wyposażeniu (✦) mają opisy, a
  „przedmiot magiczny” z profesji jest losowany pod tradycję postaci (mikstury,
  zwoje z zaklęciem, kostur).
- **Wampiry** (nieoficjalny dodatek *Wampiry*): Linia Krwi z k100, 6 Słabości
  linii, Dary Krwi wg poziomu (głównie z listy linii), Wiek i preferowane tradycje.
- **Mutacje** z *Mutant's Handbook* (224 mutacje, tabele błahe / pomniejsze /
  poważne) albo z tabel Spaczenia Fizycznego i Zepsucia Psychicznego podręcznika.
- **Edycja wyniku** — każdy element BN można zmienić: rzuty i rozwinięcia cech,
  umiejętności, talenty, broń, pancerz, zaklęcia, Cechy Stworzeń, profile
  bohaterów, mutacje, wyposażenie, pieniądze, notatki; można też przebudować
  rozwój po zmianie rasy, archetypu, poziomu lub profesji.
- **Blokady i ponowne losowanie** — zablokuj *Imię*, *Rzuty*, *Rozwój* lub
  *Cechy i mutacje* i wylosuj ponownie tylko resztę.
- **Grupy** — kilka rodzajów BN i stworzeń naraz (banda rozbójników, mała wioska,
  banda orków, wataha wilków, nieumarli z kurhanu…).
- **Zapisane BN** — biblioteka w przeglądarce z wyszukiwaniem i filtrami oraz
  eksport/import JSON.
- **Synchronizacja** — zapisani BN, grupy, skarby i wariant zasad na wszystkich Twoich
  urządzeniach, zaszyfrowane na GitHubie ([instrukcja](https://github.com/Raksoprojects/Kompedium_zasad_WFRP/blob/main/docs/SYNCHRONIZACJA.md)).
- **Kopiuj** — zwarty blok statystyk jako tekst, gotowy do notatek sesyjnych.
- **Warianty zasad** — *Pod Bronią* (baza) i *Pełne Domowe*.

## Jak generator buduje BN (ludzie i rasy)

1. **Archetyp i poziom.** Archetyp (np. Wojownik, Złodziej, Czarodziej) określa
   kluczowe cechy, pasujące profesje, kluczowe umiejętności, preferowane talenty,
   wagi Cech Stworzeń i zestaw pancerza.
2. **Rasa, płeć, imię.** Rasa losowana wg tabeli k100 (Człowiek 90%), ale
   tylko spośród ras, które mogą wykonywać profesje archetypu.
3. **Rzuty.** Baza rasowa + 2k10. W kluczowych cechach archetypu wynik
   poniżej **9** jest przerzucany — wojownik nie bywa miernotą w WW.
4. **Ścieżka profesji.** Liczba poziomów zależy od poziomu BN:

   | Poziom BN | Poziomy profesji | Najwyższy poziom | Rozwinięcia (rasy) | Profil bohatera (stworzenia) | Szansa na dodatkowy profil |
   |---|---|---|---|---|---|
   | Słaby | 1 (czasem 2) | 2 | ×1 | — | — |
   | Średni | 2 | 2 | ×1 | — | Weteran 10% |
   | Zaawansowany | 3–4 (np. 2× Żołnierz + 2× Rycerz) | 3 | ×1,2 | — | Weteran 8%, Doborowy 5% (stworzenia: też Pomniejszy Bohater 10%) |
   | Doświadczony | 4 (+ czasem 1 poziom poprzedniej) | 4 | ×1,6 | Pomniejszy Bohater | Doborowy 10% |
   | Heroiczny | 4–6 (często tylko jedna profesja), 2 talenty na poziom | 4 | ×2,5 | Wielki Bohater | — |
   | Legendarny | 4–7 (5 w profesji z 5. poziomem), 2 talenty na poziom | 4–5 | ×3,5 | Legendarny Bohater | — |

   **Rasy** (ludzie, elfy, krasnoludy, niziołki) rozwijają się w profesji
   mocniej na wyższych poziomach (więcej rozwinięć za każdy poziom, więcej
   talentów) i nie dostają automatycznie Pomniejszego, Wielkiego ani
   Legendarnego Bohatera — te profile to szybka łatka dla **stworzeń** z gotowym
   blokiem statystyk. Każdy profil można dodać ręcznie w edytorze. Wysoki
   poziom częściej oznacza dłuższy rozwój w jednej profesji niż zmianę profesji.

   Dodatkowy profil to najwyżej jeden na BN i pojawia się tylko przy losowaniu
   (nie w trybie *Własny* i nie po odznaczeniu „Profil bohatera wg poziomu”).

   Tylko Doświadczeni, Heroiczni i Legendarni dochodzą do 4. poziomu. Pozostali,
   gdy mają więcej poziomów, przechodzą do innej, powiązanej profesji.
   Czarodziej nie zmienia tradycji: przed profesją magiczną nie bywa inna magiczna
   ani kapłańska (wyjątek: profesje renegatów, np. Czarownica).
5. **Rozwój.** Każdy ukończony poziom profesji daje pełne **+5** do cech i
   umiejętności dostępnych na tym poziomie (narastająco). Obecny, nieukończony
   poziom daje od +2 do +5. U ras wyższe poziomy mnożą te wartości (tabela wyżej). Talent z każdego poziomu dobierany wg preferencji
   archetypu; czarujący zawsze biorą swoje talenty magiczne.
6. **Premie archetypu.** 4 najważniejsze umiejętności i 2 najważniejsze cechy
   dostają premię zależną od poziomu BN, a ich łączne rozwinięcia trzymane są w
   progach, które na siebie nie nachodzą — najsłabszy zaawansowany jest w swoich
   kluczowych rzeczach lepszy od najsilniejszego średniego:

   | Poziom | Umiejętności: premia / łącznie | Cechy: premia / łącznie |
   |---|---|---|
   | Słaby | +1…+3 / do 13 | +0…+2 / do 12 |
   | Średni | +3…+8 / 15–18 | +2…+5 / 13–15 |
   | Zaawansowany | +5…+10 / 20–32 | +3…+7 / 17–28 |
   | Doświadczony | +8…+15 / 34–48 | +6…+10 / 30–42 |
   | Heroiczny | +10…+15 / 50–70 | +8…+12 / 44–62 |
   | Legendarny | +15…+20 / od 72 | +12…+18 / od 64 |
7. **Cechy opcjonalne.** Jeden rzut k100: **1** = trzy Cechy Stworzeń,
   **2–5** = dwie, **6–20** = jedna. Losowane z wagami archetypu.
8. **Profile bohaterów** dają **stałe** premie, niezależne od rozwinięć. Siła i
   Wytrzymałość zawsze jak w Bestiariuszu; pozostałe wartości są rozkładane wg
   priorytetów archetypu (złodziej dostaje +45 do Zwinności, a nie do WW).
   Od najsłabszego: *Weteran* (WW +10, bez cech), *Dowódca Oddziału*,
   *Doborowy* (WW +20, +1 do Broni — nazwa inna niż Cecha Stworzenia *Elitarny*,
   żeby się nie myliły), *Pomniejszy Bohater*, *Wielki Bohater*, *Legendarny
   Bohater* (WW +60, +3 do Pancerza i Broni). Każdy można
   dodać albo zdjąć ręcznie w edytorze BN.
9. **Broń i pancerz.** Broń i pancerz z wyposażenia profesji; ogólne „broń ręczna”
   czy „broń (dowolna)” zamieniane są na konkretną broń pasującą do postaci
   (krasnolud — topór albo młot, elf — miecz, chłop — pałka albo topór). Brak
   broni? Dobierana jest wg najlepiej rozwiniętej umiejętności. Zestaw: do 2 broni
   białych, tarcza i 1 zasięgowa. Krasnoludy noszą zwykle własny oręż
   (krasnoludzki topór, wielki młot, hakownica…, *Krasnoludy* s. 93–94).

   **Jakość wykonania** (PG s. 291–293): słabi BN częściej mają broń i pancerz
   z Wadami (Tandetny, Brzydki, Zawodny, Nieporęczny), wyżsi — z Zaletami
   (Wytrzymały, Wyśmienity, Praktyczny, Poręczny). Zielonoskórzy, skaveny i
   zwierzoludzie robią gorzej, krasnoludy lepiej, a elfie wyroby zawsze mają
   Wytrzymały 1 i Wyśmienity 1. Bohaterowie krasnoludów noszą gromril (płyta
   3 PP), elfów — ithilmar. Każda Zaleta i Wada broni, pancerza i wykonania jest
   na karcie i ma opis po kliknięciu.
10. **Przedmioty magiczne** — tylko istoty rozumne (smoki i bestie nie):
    zaawansowany 1%, doświadczony 10% (czasem dwa), heroiczny 50% (do trzech),
    legendarny co najmniej dwa. Losowane z bazy dopasowanej do postaci:
    krasnoludy — runiczna broń, zbroja gromrilowa i talizmany (1–3 runy, jedna
    mistrzowska), słudzy Chaosu — Broń Chaosu i demoniczna (właściwości wg boga),
    wampiry — ich artefakty, elfy — zaklęte przedmioty i pancerz smoczy,
    czarodzieje — Kamienie Mocy, kapłani — relikwie, gobliny i skaveny — własne;
    dla wszystkich: przeklęte przedmioty z *Wiatrów Magii*, mikstury, zaklęta broń
    i pancerz. Efekty (Obrażenia, premie do cech, PP, Żywotność) liczą się w
    statystykach.
11. **Zaklęcia.** Magia Prosta: około Bonusu z Siły Woli zaklęć. Tradycja: Bonus z
    Inteligencji + odchylenie zależne od poziomu, zawsze z jednym zaklęciem z
    górnej półki. Słabi czarujący znają tylko Magię Prostą.

    | Poziom | Najwyższy PZ | Zaklęć tradycji |
    |---|---|---|
    | Słaby | 0 (tylko Magia Prosta) | — |
    | Średni | 6 | BInt −2…+1 |
    | Zaawansowany | 9 | BInt −1…+3 |
    | Doświadczony | 12 | BInt +0…+4 |
    | Heroiczny | bez limitu | BInt +1…+5 |
    | Legendarny | bez limitu | BInt +3…+7 |

    Elfy (Wysokie i Leśne) nie są związane jednym kolegium: ich czarodzieje mogą
    znać kolejne tradycje (najwyżej tyle, ile wynosi Bonus z Siły Woli) —
    zaawansowany 60% na drugą i 10% na trzecią, doświadczony zawsze dwie,
    heroiczny zawsze dwie i 80% na trzecią (do 6), legendarny do wszystkich 8.
    Druga tradycja ma połowę zaklęć głównej, trzecia jedną trzecią itd. Znający
    obie łączone tradycje poznają też Elfie Zaklęcia Tajemne, a każdy elf — elfią
    Magię Prostą Ishy.

    Wysokie Elfy uczą się magii jako **Magowie** (*Wysokie Elfy*, s. 90): od
    heroicznego mają Talent **Wysoka Magia** i zaklęcia Tradycji Wysokiej Magii
    (16), legendarny dochodzi do 5. poziomu (Arcymag). Główna tradycja zawsze ma
    najsilniejsze zaklęcia (1 u średniego, 3 u heroicznego, 4 u legendarnego).
    Na karcie **najważniejsze zaklęcia** (najdroższe) są na górze, przy Splataniu
    i Rzucaniu, a pozostałe na samym dole.

    Profesje Wysokich Elfów (*Wysokie Elfy*): Straż Morska, Mistrz Miecza, Wojownik
    Cienia, Kupiec Poszukiwacz Przygód, Estetyk oraz — od heroicznego — kapłani
    Kapłan-Kowal Vaula, Tkacz Burzy i Mistrz Wiedzy Hoetha (po 2. poziomie Maga,
    poziomy 3–5) z własnymi tradycjami Wysokiej Magii (Magia Vaula, Morza, Hoetha).
    Wysokie Elfy mają 1% szans (szlachta 5%) na talent Krew Aenariona.
12. **Mutacje.** 1% szans na mutację u każdego BN (70% fizyczne, 30% psychiczne).
    Powaga wg *Mutant's Handbook*: k100 (+10 za każdą posiadaną mutację, maks. +40)
    — 01–60 błaha, 61–100 pomniejsza, 101+ poważna; wiersz „rzuć na wyższą tabelę”
    przenosi rzut wyżej. Kości w efektach (np. Zwinność −1k10) rzucane są od razu.
13. **Wyposażenie i pieniądze.** Rzuty w wyposażeniu (np. „3k10 szylingów”)
    wykonywane są od razu; pieniądze wg Statusu.

## Stworzenia

- **Grupy.** Stworzenia są podzielone na grupy i podgrupy (np. *Chaos ›
  Zwierzoludzie*, *Nieumarli › Duchy i widma*, *Potwory › Smoki i wielkie gady*,
  osobno *Wampiry*). W trybie pół-losowym można wybrać samą grupę — wypadnie
  typowe stworzenie z tej grupy, które występuje na wybranym poziomie. Przy
  wampirze można wybrać Linię Krwi (albo zostawić losową).
- **Cechy:** wartość z książki − 10 to baza, do której rzuca się 2k10 (jak dla
  ras). Cecha o wartości 5 lub mniej to po prostu 1k10; brak cechy zostaje „–”.
- **Żywotność** liczona wzorem Rozmiaru z podręcznika (Twardziel, Rój) —
  zgadza się z książką dla 110 ze 111 stworzeń (Hipogryf ma w książce błąd).
- **Stworzenia cywilizowane** (orkowie, gobliny, skaveny, zwierzoludzie, kultyści,
  ogry…) mogą dostać archetyp i rozwijać się przez profesje jak ludzie.
- **Wojownicy Chaosu** z *Warriors of Chaos* (26 profili: maruderzy, wojownicy,
  czempioni, rycerze czterech bogów, czarnoksiężnicy, Władca Chaosu) z nazwami
  terminów z polskiego podręcznika. Część stworzeń występuje dopiero od wyższego
  poziomu (Wojownik Chaosu od zaawansowanego, Wybraniec od doświadczonego, Władca
  Chaosu — heroiczny); na swoim najniższym poziomie mają profil z książki.
- **Dary Chaosu** (tabela Oka Bogów, k10): wojownicy Chaosu 10% (średni) … 75% + kolejne
  dary (heroiczny); kultyści, mutanci, maruderzy, czarnoksiężnicy i BN z Magią Chaosu
  dopiero od zaawansowanego, 5% … 30%.
- **Bestie** rozwijają się bez profesji (`creature_families.json`). **Słaby to
  profil z książki plus pasujące umiejętności** — bestie z podręcznika głównego
  nie mają w książce żadnych umiejętności, więc dostają je z rodziny (połowa
  „pasowania”, np. niedźwiedź Broń Biała (Bijatyka) +15, wilk +10). Liczy się
  wyższa wartość: książka albo rodzina. Każdy wyższy poziom dodaje +10:

  | Poziom | Cechy (WW, S, Wt, I, Zw) | Umiejętności | Cechy Stworzeń z rodziny | Cechy „Opcjonalne” |
  |---|---|---|---|---|
  | Słaby — typowy osobnik | +0 | książka / rodzina | 0 | — |
  | Średni — rosły osobnik | +10 | +10 | 1 | 25% szans |
  | Zaawansowany — weteran stada | +20 | +20 | 1 | 50% |
  | Doświadczony — przewodnik stada | +30 | +30 | 2 | 75% |
  | Heroiczny — bestia z legend | +40 | +40 | 3 | 100% |
  | Legendarny — mityczna bestia | +60 | +60 | 4 | 100% |

  Niedźwiedź (WW 35): Bijatyka około 50 u słabego, 70 u średniego, 90 u zaawansowanego.
  Stworzenie z minimalnym poziomem (np. wampir od zaawansowanego) liczy tę tabelę od
  swojego minimum.

Pełna lista stworzeń (205, z poziomem „od”, rodziną i źródłem) oraz tradycji i
linii krwi: [docs/LISTA_STWORZEN.md](docs/LISTA_STWORZEN.md).

## Uruchomienie lokalne

Projekt używa **lokalnego środowiska** w katalogu `.venv` (Python venv + Node.js
zainstalowany do niego przez `nodeenv`). Nic nie jest instalowane globalnie.

Pierwsza konfiguracja (PowerShell, z katalogu projektu):

```powershell
py -m venv .venv
.venv\Scripts\python.exe -m pip install nodeenv
.venv\Scripts\nodeenv.exe -p --node=20.18.0 --prebuilt
.venv\Scripts\Activate.ps1
npm install
```

Na co dzień:

```powershell
.venv\Scripts\Activate.ps1   # aktywuje Pythona i Node z .venv
npm run dev                  # serwer deweloperski: http://localhost:5173/Generator_NPC/
npm test                     # testy (Vitest)
npm run check                # sprawdzenie typów
npm run build                # build produkcyjny (dist/)
```

## Wdrożenie

Workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) po
każdym `push` na `master` buduje aplikację i publikuje ją na GitHub Pages pod
adresem `https://raksoprojects.github.io/Generator_NPC/`. W ustawieniach repo
(*Settings → Pages*) źródłem musi być **GitHub Actions**.

## Struktura

| Ścieżka | Zawartość |
|---|---|
| [public/data/](public/data/) | Dane gry i generatora (JSON) — edytowalne ręcznie |
| [src/lib/generator.ts](src/lib/generator.ts) | Generator: etapy losowania, ścieżka profesji, rozwój, cechy opcjonalne |
| [src/lib/npc.ts](src/lib/npc.ts) | Wartości końcowe BN i blok tekstowy |
| [src/lib/gameData.ts](src/lib/gameData.ts) | Wczytywanie danych, warianty zasad, wyszukiwanie nazw |
| [src/lib/library.ts](src/lib/library.ts) | Biblioteka zapisanych BN, import/eksport JSON |
| [src/lib/synchronizacja.ts](src/lib/synchronizacja.ts) | Silnik synchronizacji; ten sam plik w Cennik_Warhammer_4ed i Program_postac_GUI (razem z `PanelSynchronizacji.svelte`) |
| [src/lib/chmura.ts](src/lib/chmura.ts) | Które dane generatora się synchronizują |
| [src/components/](src/components/) | Widoki: Generator, Grupa, Zapisane, karta BN |
| [src/lib/\_\_tests\_\_/](src/lib/__tests__/) | Testy logiki i spójności danych |
| [docs/EDYCJA_DANYCH.md](docs/EDYCJA_DANYCH.md) | Jak edytować archetypy, poziomy, talenty i resztę danych |
