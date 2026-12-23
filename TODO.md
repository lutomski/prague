# TODO

## Gdzie jesteśmy

Gra działa w całości i jest opublikowana: https://lutomski.github.io/prague/ (GitHub Pages, publikuje
się sama po scaleniu do `main`). Projekt i plan: `docs/superpowers/`.

Kolejka, każdy punkt osobnym PR:

1. Wirtualny spacer po Pradze. Decyzje i pakiety: `docs/virtual-walk-design.md`, badania: `docs/research/`.
   Zrobione: historie przy miejscach (pakiet 1), ślady w bruku i na murze (pakiet 2),
   trasa „Od Orloja pod Ścianę Lennona” (pakiet 3), pełna godzina pod Orlojem (pakiet 4),
   wschodnia strona Rynku (pakiet 5), trzy rzeźby mostu (pakiet 6),
   wszystkie pozostałe posągi mostu, pomniki na placach i kościoły.
   Historia wchodzi tylko razem z tym, co opisuje. Decyzje podejmuje zespół produktowy, bez pytania o każdą z osobna.

2. Wnioski trzech ekspertów, co dalej: `docs/next-steps.md`.

## Nie blokuje

- **Zaparkowane auta** (`src/life/parked.ts`, `scripts/parking.ts`): około 1800 na prawdziwych obrysach parkingów z OSM. Wyłącznik
  „Samochody” zatrzymuje tylko ruch, stojące zostają. Dalej niż 18 i 50 m rysują się uproszczone bryły (`coarse`). Tam, gdzie
  aut jest najwięcej (Josefov, okolice Újezdu), klatka jest dłuższa o 2–4 ms. Ruszać z miejsca nie potrafią.
- **Metro** (`src/metro/`): przejazd linią A Staroměstská–Malostranská w osobnej scenie; `line.ts` to układ stacji i rozkład,
  `passengers.ts` liczy podróżnych wprost z czasu, `light.ts` świetlówki. Tunel jest skrócony do 620 m, sygnał z pociągu dalej
  niż te dwie stacje urywa się w tunelu. Hala przystankowa, posąg w Malostranskiej i trzecie schody pominięte. Zejście jest przy
  słupku z mapy, bez modelu schodów na ulicy. Zapowiedzi czyta głos z ElevenLabs, nie prawdziwe nagranie. Můstek nieczynny.
- **Kościoły** (`src/landmarks/churches.ts`, `mosaic.ts`): front św. Salwatora, kopuła i hełm św. Mikołaja, Złota Brama
  z mozaiką, Madonna na Týnie. Bryły z mapy, które to zastępuje: `REPLACED` i `UNROOFED`. Mozaika narysowana od nowa,
  układ scen jak w katedrze. Nawa Salwatora z mapy jest szersza niż naprawdę, więc wystaje zza spływów.
- **Pomniki na placach** (`src/landmarks/monuments.ts`, te same skrypty co posągi mostu): Hus, Karol IV i figury Kolumny
  Mariackiej według zdjęć. Postacie, twarze i napisy uproszczone. Po zmianie rzeźb: `build-saints.py`, potem `pack-saints.ts`.
- **Posągi mostu** (`scripts/build-saints.py`, `scripts/clay.py`, `src/landmarks/bridgeSaints.ts`): 28 grup skomponowanych
  według zdjęć, ale pozy, twarze i atrybuty są uproszczone, a napisów i płaskorzeźb na cokołach nie ma. Po zmianie:
  Blender (`-- --part 0/5` do `4/5` równolegle), potem `node scripts/pack-saints.ts`. Podgląd: `--only ivo --preview katalog`.

- **Akordeonista** (`src/life/accordion.ts`, poza `play` w `scripts/build-people.py`): wymiary instrumentu są w obu
  plikach i muszą się zgadzać, pilnuje tego `tests/accordion.test.ts`. Palce nie idą za melodią.
- **Rzeźby mostu** (`scripts/build-statues.py`, `src/landmarks/bridgeSculptures.ts`): Nepomucen, Kalwaria i Bruncvík
  są wymodelowani według zdjęć, bez skanów, więc twarze i płaskorzeźby są uproszczone. Po zmianie skryptu uruchomić
  Blendera; `tests/bridgeSculptures.test.ts` pilnuje części, rozmiaru pliku i kierunku ścian.

- **Wschodnia strona Rynku** (`src/landmarks/eastSide.ts`): układ fasad jest ze zdjęć, wymiary detali szacowane, stiuk
  i fresk uproszczone. Ryzality i kolumny pałacu z mapy są pominięte w `SKIP`.

- **Pełna godzina** (`src/landmarks/orlojHour.ts`): atrybuty apostołów są umowne, a widzowie
  (`People.gather`) schodzą się minutę przed pokazem. Dźwięku dzwonka, koguta i dzwonu nikt jeszcze nie sprawdził na słuch.

- **Ślady** (`src/landmarks/traces.ts`): malunki na Ścianie Lennona są własne, rysowane w kodzie, nie kopie prawdziwych.
  Rozstaw krzyży i ustawienie tablicy południka są przybliżone, bo źródła ich nie podają.

- **Historie** (`src/story/`, `src/ui/tale.ts`): miejsce, zasięg i cel wzroku każdej są ustawione ręcznie, a test
  pilnuje, że cel widać i że da się tam dojść. W grze zawsze jest lato, więc Orloj zawsze pokazuje godzinę mniej.
  Wieża ratusza ma zwykłe zegary; z miejsca historii trzeba spojrzeć wyżej.

- **Menu** (`src/ui/menu.ts`, `src/ui/smalt.css`, projekt w `docs/menu-design.md`): pod mapą jest wolne miejsce na
  historie miejsc. `Esc` nie zawsze może przejąć kursor (ograniczenie przeglądarki), dlatego mysz rozgląda się
  także bez przejęcia; kliknięcie w widok przejmuje kursor na stałe.

- **Samochody.** Trasy liczy `scripts/drives.ts` z ulic OSM (kierunki, ograniczenia prędkości, zakazy wjazdu) i zapisuje w `prague.json` jako `drives`. Ruch: `src/life/cars.ts` (skrzyżowania, ustępowanie pieszym i tramwajom), nadwozia z krzywych: `carModels.ts`, rysowanie: `carFleet.ts`. Marki są wymyślone. Wyłącznik w menu pamięta wybór (`praga-auta`). Brakuje: sygnalizacji świetlnej, aut zaparkowanych, kierunkowskazów.

**Piesi i tory.** `WalkGraph.pavements` dzieli sieć: przechodnie chodzą po odcinkach `open` (chodniki, deptaki, przejścia, uliczki bez chodnika), nigdy wzdłuż torów (`rails`). Przejścia pochodzą z OSM (`cr` w `prague.json`, 2 = malowane pasy, rysuje je `src/world/zebra.ts`). Gracz i trasa z przewodnikiem korzystają z pełnej sieci.

**Dźwięk** (`src/audio/`, `public/audio/`): nagrania i muzyka z ElevenLabs, wybór wersji i obróbka w `scripts/sounds.json`
  oraz `scripts/build-sounds.py`. Surowe pliki leżą tylko lokalnie w `.cache/sounds`, można je pobrać ponownie po numerach
  z listy. Wersje wybrane pomiarem i ze spektrogramów, nie na słuch. Głośności: `levels` w `src/audio/mix.ts`.

- **Płynność** (pomiar 2026-12-23, Chrome bez okna, 1500 × 733, pełna skala, słonecznie): Rynek, most Karola, Orloj i Zamek
  po około 60 kl./s, czyli limit ekranu. Pełny ekran o dużej gęstości i słabszy sprzęt niezmierzone.

- **Dotyk** (`src/player/touch.ts`, reguły `.touch` w `src/ui/smalt.css`): lewy kciuk chodzi, prawy się rozgląda, podpowiedzi są
  przyciskami. Sprawdzone emulacją dotyku w Chrome; w Safari na symulatorze iPhone'a tylko wczytanie. Na prawdziwym telefonie
  nikt jeszcze nie mierzył płynności ani pamięci. Widok zza pleców (`C`), zdjęcie (`P`) i dzwonek (`B`) nie mają przycisków.

- **Ludzie** (`scripts/build-people.py`, `src/life/habits.ts`, `src/life/people.ts`, `src/life/crowd.ts`):
  39 postaci z osobnym chodem i gestami. W śniegu zostaje 24 ciepło ubranych (`light` w `people.json`), z czapkami,
  szalikami i torbami z `src/life/wear.ts`: liczone na procesorze z tych samych macierzy kości. Letnich kurtek nie ma. Wypalanie trwa około 2,5 minuty:
  `node scripts/fetch-assets.ts` (1,4 GB do `.cache`), Blender, potem `cwebp -resize 1344 896` z `.cache/people_png`.

- **Drzewa zimą** (`src/world/twigs.ts`, `src/world/vegetation.ts`): w śniegu shader podmienia liście na jedną wspólną
  kartę gałązek, więc z bliska widać powtórzenia. Zimozielonych gatunków nie ma.

- **Zabytki** (`src/landmarks/details.ts`, `src/landmarks/orloj.ts`): detal leży na bryłach z mapy i jest
  modelowany według zdjęć, ale uproszczony: figury są umowne, a herby na Staroměstskiej wieży mają tylko
  kolory. Bryły znajdowane są po numerze OpenStreetMap (`LANDMARKS`); po odświeżeniu danych pilnuje tego
  `tests/details.test.ts`. Detal kosztuje 0–1 ms na klatkę, więc inny silnik nie jest potrzebny.
  Szczyty i lizeny kamienic (`src/world/gables.ts`) są losowane, nie odwzorowane.

- **Tramwaje** (`src/life/tramline.ts` ruch, `src/life/trams.ts` wygląd, `src/world/transit.ts` przystanki i sieć):
  linie, tory i przystanki są z OpenStreetMap. Umowne są częstotliwość, godziny nocne i dobór wagonów
  (T3 na 23, 41, 42 i co drugiej dwójce). Skrzyżowania rezerwuje się w całości (`findGates`), inaczej tramwaje
  blokują się w kółko. 
- **Autobusy** (`src/life/buses.ts`, `busline.ts`, `scripts/buses.ts`): linie 194 i 207 z OSM jadą w ruchu samochodowym
  (`CarTraffic`), stają na prawdziwych przystankach, można do nich wsiąść. Barwy z ogólnej wiedzy, bez zdjęć wzorcowych. Silnik
  brzmi jak samochód. Wyłącznik „Samochody” ich nie dotyczy.
- **Letenská**: przejazd pod domem wycięty w `src/world/passages.ts`; wcześniej tramwaje przenikały tam przez ścianę.

- **Lokale** (`src/life/venues.ts`): nazwy i ogródki są z mapy, ale kolory szyldów, markizy, liczba stolików
  i ich ustawienie są umowne. Około 14% lokali nie ma szyldu, bo nie znaleziono ściany od strony ulicy.

- **Światło latarni jest wypalone w mapie** (`src/world/lamplight.ts`, metr na piksel), więc ludzie i drzewa
  nie rzucają od latarni cieni. Kinkiety w uliczkach bez latarni na mapie są dostawione, nie z danych.

- **Płynność na słabszych kartach.** Pomiar robiony na M1 Pro, gdy inne programy mocno obciążały
  komputer, więc wartości są zaniżone. Powtórzyć na spokojnej maszynie. Pliki: `src/main.ts`
  (`QUALITY`, automatyczna rozdzielczość), `src/world/buildings.ts` (przebieg głębi),
  `src/world/vegetation.ts` (zasięg szczegółowych drzew).

- **Przejścia przez budynki** (`src/world/passages.ts`): Bycze schody prowadzą z ogrodu Na Valech na dziedziniec Zamku.
  Naprawdę mają zakręty i kilka poziomów, tu są jednym prostym biegiem. Kolejne przejście to nowy wpis w `PASSAGES`.

## Znane uproszczenia

- Zwykłe fasady są w praskim stylu, ale nie są kopiami 1:1, bo mapy ich nie zawierają.
- Tam, gdzie mapa nie podaje wysokości lub dachu, wartości są oszacowane.
- Za granicą spaceru (`BOUNDS` w `src/physics/collision.ts`) miasto jest tylko tłem.

## Pułapki

- `n8ao` importuje nieużywany `postprocessing`; zastępuje go atrapa `src/world/postprocessing-stub.ts`.
- Serwer ČÚZK poszerza zakres obrazu do proporcji pliku. Położenie terenu trzeba czytać z tagów
  TIFF, nie z zapytania (`scripts/build-data.ts`, pilnuje tego `tests/terrain.test.ts`).
- Części budynków w OSM bywają zawieszone nad niczym. Reguły są w `scripts/build-data.ts`
  (`MIN_FIX`, `SKIP`), a pilnuje ich `tests/data.test.ts`.

- Shader rzeki podmienia `main()` w dodatku `Water` z Three.js; po aktualizacji biblioteki obejrzeć rzekę.
- Materiał dodany do sceny po starcie nie moknie i nie zbiera śniegu, dopóki nie przejdzie przez
  `weatherProof` (`src/world/wetness.ts`).

## Do przemyślenia

- Wersja z cięższymi modelami zabytków.
