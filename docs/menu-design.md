# Menu i ekran startowy: „Emalia”

Trzech niezależnych projektantów UX, potem jeden wspólny projekt. Dwóch wybrało to samo źródło: praskie
emaliowane tabliczki uliczne.

## Decyzje

- **Materiał.** Czerwona tabliczka nazywa miejsce, niebieskie tabliczki to działania, biała tablica to reszta.
  Wszystkie są kryjące, więc kontrast nie zależy od sceny. Rogi 3 px, bez przezroczystości i rozmycia.
- **Start.** Jedna decyzja: pieszo albo rowerem. Pogoda, pora dnia, dźwięk i klawisze leżą na dolnym pasku
  i pokazują bieżącą wartość; naraz otwarta jest najwyżej jedna lista.
- **Pora dnia.** Jedna linia doby (natywny suwak) z nazwanymi godzinami, „teraz w Pradze” i „czas płynie”.
- **Miejsca.** Mapa z punktami i lista obok, od zachodu na wschód. Etykiety nie leżą na mapie, bo punkty są za blisko.
- **Miejsce na historie** w menu, gdy powstaną.
- **Szczegół do zapamiętania.** Odblask słońca na czerwonej tabliczce wędruje z godziną, znika w chmurach.

## Odrzucone

Przeciąganie nieba (trudne do odkrycia, kosztowne), skrót `Q` (kolejny klawisz do zapamiętania),
start na moście Karola (Rynek zostaje znanym początkiem), złoto, szeryfy, ikony pogody.

## Błędy do naprawienia przy okazji (zgłoszone przez projektantów, do potwierdzenia w kodzie)

- `Esc` zamyka menu, ale nie przywraca rozglądania się myszą.
- „teraz w Pradze” nigdy nie jest zaznaczone.
- Zegar przewija tylko do przodu, więc godzina wstecz odtwarza prawie całą dobę.
- Pełne źródła i licencje są niedostępne po starcie.

## Kryteria

Kontrast tekstu co najmniej 4,5:1, pełna obsługa klawiaturą, ograniczony ruch, układ od 1280×720 i przy
powiększeniu 200%. Źródła map zawsze widoczne.
