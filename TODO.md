# TODO

## Gdzie jesteśmy

Gra działa w całości: miasto, ruch pieszo i rowerem, ludzie, tramwaje, rzeka, dźwięk, menu.
Katalog nie jest jeszcze repozytorium git; nic nie zostało wydane.
Projekt i plan: `docs/superpowers/`.

## Blokuje wdrożenie

- **Hosting.** Wybrać miejsce na statyczne `dist/`. Pliki tekstur są duże, więc serwer musi
  wysyłać długie `Cache-Control` i kompresję dla `prague.json`. Weryfikacja: `npm run preview`,
  potem wejście z innego komputera.

## Nie blokuje

- **Płynność na słabszych kartach.** Pomiar robiony na M1 Pro, gdy inne programy mocno obciążały
  komputer, więc wartości są zaniżone. Powtórzyć na spokojnej maszynie. Pliki: `src/main.ts`
  (`QUALITY`, automatyczna rozdzielczość), `src/world/buildings.ts` (przebieg głębi),
  `src/world/vegetation.ts` (zasięg szczegółowych drzew).
- **Posągi na moście Karola.** Miejsca i liczba grup są z mapy, ale figura to jeden skan powielony
  z różną skalą. Prawdziwe grupy wymagają osobnych modeli. Plik: `src/life/props.ts`.

- **Dojście na Hradczany.** Dziedziniec katedry nie ma pieszego połączenia z miastem, bo przejścia
  prowadzą bramami budynków, a bryły są pełne. Wchodzi się tylko z menu; tryb spaceru pokazuje tam
  komunikat. Potrzebne otwory w `src/physics/collision.ts` i `src/world/buildings.ts` dla dróg
  z `tunnel=building_passage`. Weryfikacja: `tests/autoWalk.test.ts` ze startem przy katedrze.
- **Drobiazgi z recenzji.** Brak komunikatu po utracie kontekstu WebGL (`src/main.ts`); puszczenie `W`
  przy trzymanym Cmd może zostawić ruch (`src/player/input.ts`); każde zsiadanie tworzy nową geometrię
  roweru (`src/main.ts`, `dismount`); na dachy niskich domów na skarpie da się wejść od góry
  (`src/physics/collision.ts`); zdjęcia pod `P` nie mają podpisu OpenStreetMap; błąd `AudioContext`
  blokuje start (`src/main.ts`, `begin`).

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

## Do przemyślenia

- Sterowanie dotykowe, inne pory dnia, wersja z cięższymi modelami zabytków.
