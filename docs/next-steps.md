# Co dalej: wnioski trzech ekspertów (grudzień 2026)

Niezależne przeglądy: przewodnik i historyk Pragi, projektant UX, strateg produktu. Czytali kod i źródła, gry nie uruchamiali; oceny wpływu to ich osąd, nie dane od użytkowników.

## Błędy
- **Orloj zimą:** `strikesAt` (`src/landmarks/orlojHour.ts`) i `withoutSummerTime` (`src/landmarks/orloj.ts`) zawsze odejmują godzinę, więc w czasie zimowym „Teraz w Pradze” pokazuje i wybija złą godzinę.
- **Telefon:** podpowiedź „Esc, wybierz miejsce” wysyła `KeyEsc` zamiast `Escape`, więc przycisk nic nie robi (`src/main.ts`, obsługa `prompt`).
- **Synagogi:** `gothicWall` (`src/world/buildings.ts`) daje gotycki kamień każdej świątyni bez koloru tynku; Synagoga Staronowa ma dach czterospadowy zamiast dwuspadowego ze szczytami. Sprawdzić na zdjęciach.

## Małe, duży wpływ
- **Pierwsza minuta:** podpowiedź sterowania na komputerze (dziś ma ją tylko telefon), potem „Esc: mapa, pogoda i pora dnia”.
- **Powrót i link:** zapamiętanie miejsca spaceru i wyciszenia; „Kopiuj link do tego widoku” z miejscem, porą i pogodą; obrazek podglądu strony.
- **Klawiatura:** pieszo strzałki w bok powinny obracać (WCAG 2.1.1); dziś bez myszy nie da się skręcić.
- **Spokojny ruch kamery:** bez kołysania kroku i przechyłu na rowerze, czułość myszy do wyboru.
- **Trasa z przewodnikiem** widoczna na ekranie startowym.

## Średnie
- **Przejażdżki w menu:** rower, tramwaj, metro, rejs, z czasem do odjazdu.
- **Josefov:** Synagoga Staronowa (543, -366), ratusz żydowski z zegarem idącym wstecz (541, -325), historie. Golem wyłącznie jako legenda.
- **Tryb „zostaw w tle”:** płynne ujęcia bez napisów: ławka na Kampie, tramwaj, statek, most.
- **Druga trasa:** z Małej Strany na Zamek; dojście pieszo przez Schody Byka już istnieje.
- **Zimowe słońce,** potem **latarnik na moście Karola** (gazowe lampy, w sezonie styczeń 2027).
- **Koło młyńskie i wodnik Kabourek** (-253, 58), **artyści i muzycy na moście.**

## Duże
- Jarmark bożonarodzeniowy na Rynku (dopiero po zimowym słońcu), zmiana warty na Zamku.

## Zależy od właściciela
- Dla kogo to jest: znajomi czy szeroka publiczność? Przy drugiej odpowiedzi: wersja angielska i próba na słabszym sprzęcie oraz prawdziwych telefonach.

## Czego nie robić
- Nie powiększać mapy ani nie dodawać miast; nie wymieniać zabytków na cięższe modele przed pomiarem na słabym sprzęcie; nie dodawać kont ani wspólnego spaceru online.
