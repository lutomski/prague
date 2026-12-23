# Praga 3D: projekt

Status: zatwierdzony w rozmowie 2026-12-22.

## Intencja
Spokojny, bezcelowy spacer po najpopularniejszym fragmencie Pragi w przeglądarce.
Użytkownik ma się odprężyć i poczuć klimat miasta. Bez punktów, zadań i presji.

## Zakres
- Rynek Staromiejski, Karlova, most Karola, Malá Strana; Hradczany na wzgórzu jako panorama.
- Układ ulic, obrysy budynków, rzeka, zieleń i tory z OpenStreetMap. Wysokości i dachy
  z tagów OSM, a przy ich braku szacowane deterministycznie.
- Teren: rzeźba prawdziwa z otwartego modelu wysokości, w szczególności wzgórze zamkowe.
- Ręcznie modelowane: ratusz z Orlojem, kościół Tyński, most Karola z wieżami i posągami,
  katedra św. Wita.
- Pieszo i rowerem; rowery stoją w stojakach z boku trasy, `E` wsiada i zsiada.
- Klimat: złote popołudnie, Wełtawa z odbiciami, łódki, łabędzie, tramwaje, ogródki
  kawiarniane, gołębie, spacerowicze, muzyka uliczna i dzwony.
- WASD + mysz, kolizje, minimapa, tryb spaceru bez sterowania.

## Poza zakresem
Backend, konta, multiplayer, sterowanie dotykowe, wnętrza, pora roku i cykl dobowy.

## Porażką byłoby
- Rozmyty lub „pudełkowy” obraz z poziomu ulicy.
- Klatkowanie, utknięcie gracza w ścianie, wpadanie do rzeki.
- Udawanie, że zwykłe fasady są kopiami 1:1 (są w stylu praskim, mapy ich nie zawierają).

## Ograniczenia
- Dane mapowe pobierane raz skryptem i trzymane w repo; aplikacja nie odpytuje API map.
- Widoczna atrybucja „© OpenStreetMap contributors” (ODbL) i źródła modelu terenu.
- Cel: 60 kl./s na Apple Silicon w 1080p; przełącznik jakości dla słabszych maszyn.
- Teksty i komentarze po polsku.

## Podejścia
1. **Własny świat z danych OSM (wybrane):** ostry obraz z ulicy, kontrola nad światłem
   i ruchem, bez opłat. Koszt: fasady proceduralne, zabytki trzeba modelować.
2. Google Photorealistic 3D Tiles: prawdziwy wygląd, ale rozmycie przy chodniku, klucz
   z billingiem, zakaz użycia offline.
3. Fotomodel IPR Praha: części tylko na prośbę, podobny problem z bliska.

## Decyzje wykonawcze
Three.js + TypeScript + Vite, statyczna strona, dźwięk syntezowany w Web Audio.
Pozostałe szczegóły należą do wykonawcy.
