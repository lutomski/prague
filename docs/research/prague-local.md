# Autentyczność spaceru po Pradze: przegląd okiem prażanina

**Zakres.** 8 przebiegów zrzutów (limit wykorzystany), 32 kadry. Trzy kadry nie nadają się do oceny, bo kamera stanęła przy ścianie, a jeden zasłonił tramwaj. W repo nic nie zmieniałem.

**Oznaczenia:**
- **[Z]** widziałem na zrzucie
- **[K]** przeczytałem w kodzie lub danych
- **[W]** wiedza własna, bez potwierdzenia w źródle; sprawdzić przed budową

Nakład to moja zgrubna ocena.


## A) 12 różnic, od najbardziej widocznej

**1. Posągi na moście Karola to jedna i ta sama figura. Nakład: duży; same Nepomucen i Kalwaria: średni.**
- Miejsce: cały most. Nepomucen (-54, 13), Kalwaria (99, 40), Luitgarda (-177, -5), Turek w grupie Jana z Mathy (-237, -21).
- Jest: szary skan gotyckiej figury, powielony po 1 lub 3 sztuki i skalowany [Z][K `src/life/props.ts`; TODO.md to przyznaje].
- Naprawdę: 30 posągów i grup z lat 1683–1928, w większości z piaskowca. Z brązu są Nepomucen (ok. 2,5 m, pięć gwiazd wokół głowy, reliefy na cokole) i Kalwaria (złocony krzyż z hebrajskim napisem). Turek pilnuje zakratowanej jaskini z jeńcami.
- Propozycja: najpierw te cztery grupy, bo ich szukają turyści.
- Źródło: https://prague.eu/cs/objevujte/karluv-most-sochy-a-sousosi/

**2. Týnská škola, czyli dom zasłaniający Týn. Nakład: średni.**
- Miejsce: ok. (784, -90), obrys x 779–813, z -110 do -80.
- Jest: zwykła łososiowa kamienica z dachem czterospadowym i rzędami okien [Z]. Nie ma własnego detalu w kodzie [K].
- Naprawdę: renesansowe schodkowe szczyty w typie weneckim, XVIII-wieczny fresk Marii, w parterze gotyckie podcienia z żebrowym sklepieniem. To pierwszy plan najsłynniejszego kadru rynku.
- Źródła: https://pragitecture.eu/?p=137 (szczyty, fresk), https://praha.aiscr.cz/p/364 (podcienia, tylko z wyniku wyszukiwania)

**3. Pałac Kinskich nie istnieje jako pałac. Nakład: średni.**
- Miejsce: ok. (762, -125).
- Jest: kilka osobnych brył w danych (479284815, -816, -818), na zrzucie zwykłe pomarańczowe kamienice i gładkie ściany [Z][K].
- Naprawdę: jedna rokokowa fasada z dwoma ryzalitami zwieńczonymi trójkątnymi szczytami, bogaty stiuk, rzeźby Platzera między nimi. Kolor różowo-biały (słabsze źródło: portal turystyczny, zgodne z [W]).
- Źródło: https://prague.eu/en/objevujte/national-gallery-prague-kinsky-palace-palac-kinskych/

**4. Kościół św. Salwatora przed mostem jest gotycki. Nakład: średni.**
- Miejsce: ok. (272, 66), budynek 420533162, front od strony placu ok. (256, 65).
- Jest: surowa kamienna ściana z czterema ostrołukowymi oknami, bez wejścia i rzeźb [Z].
- Naprawdę: wczesnobarokowa fasada Luraga (1654–1659) z trzema arkadami jak łuk triumfalny, na szczycie Chrystus i czterej ewangeliści Bendla.
- Przyczyna prawdopodobna: kościół z kolorem ściany `sand` dostaje gotyckie okna (`src/world/buildings.ts`). Ta sama reguła może psuć inne barokowe kościoły.
- Źródło: https://wikiwand.com/cs/Kostel_Nejsv%C4%9Bt%C4%9Bj%C5%A1%C3%ADho_Salv%C3%A1tora_(Praha) (z wyniku wyszukiwania)

**5. Katedra bez Złotej Bramy i mozaiki. Nakład: średni.**
- Miejsce: ok. (-738, -436), na prawo od wieży południowej.
- Jest: goła ściana z małymi oknami i pionowymi przyporami [Z].
- Naprawdę: między wieżą a południowym transeptem jest mozaika Sądu Ostatecznego (ok. 1370–1371), 84 m², około miliona szkiełek. Pod nią trzy ostre łuki [W].
- Obok do sprawdzenia: szary, pochyły kopiec na lewo od wieży wygląda na błąd bryły [Z].
- Źródła: https://pragitecture.eu/?p=172 (położenie), https://audiala.com/cs/cesko/praha/zlata-brana (wymiary, słabsze)

**6. Dom U Kamiennego Dzwonu wygląda jak kaplica. Nakład: średni.**
- Miejsce: (780, -110).
- Jest: dwa bardzo wysokie okna kościelne przez całą ścianę i stromy ciemny dach [Z].
- Naprawdę: miejski pałac wieżowy z piętrami, okna w trzech osiach z maswerkami i trójlistnymi szczytami nad nimi, nisze na posągi, kamienny dzwon na narożniku. Fasada od rynku jest nietynkowana.
- Źródło: https://en.wikipedia.org/wiki/Stone_Bell_House

**7. Pomnik Husa to stojący święty z małymi kopiami wokół. Nakład: średni.**
- Miejsce: (752, -88).
- Jest: ten sam skan co na moście, w zieleni, na okrągłych stopniach [Z][K].
- Naprawdę: secesyjno-symbolistyczna kompozycja Šalouna z 1915 r. Hus stoi nad dogasającym stosem, wokół grupy ludu, wojownicy z pawężą i cepem oraz wygnańcy. Bryła ma być falista i pozioma [W].
- Ten sam skan stoi na Kolumnie Mariackiej (737.6, -62.9), tam cały złoty [K]. Prawdziwa rekonstrukcja Madonny jest z piaskowca; złocony był oryginał. Czy replika ma jakieś złocenia, nie ustaliłem.
- Źródła: https://prague.eu/cs/objevujte/pomnik-mistra-jana-husa/, https://en.wikipedia.org/wiki/Marian_column_(Prague)

**8. Ściana Lennona to szary mur. Nakład: mały.**
- Miejsce: ok. (-297, 62), północna strona Velkopřevorskiego náměstí. Położenie z nazwy ulicy i przebiegu muru w danych.
- Jest: goły kamienny mur [Z]. W kodzie nie ma o niej wzmianki [K].
- Naprawdę: mur w całości pokryty malunkami i napisami. Od 2019 r. pisze się tylko markerem lub kredą, w wyznaczonych miejscach.
- Najlepszy stosunek efektu do pracy. Malunki zaprojektować własne, nie kopiować cudzych.
- Źródło: https://en.wikipedia.org/wiki/Lennon_Wall

**9. Św. Mikołaj na Małej Stranie ma uproszczony wierzch. Nakład: średni.**
- Miejsce: kopuła (-541, -130), dzwonnica (-527, -115).
- Jest: niska czapa kopuły z krótką nadstawką, na dzwonnicy zwykły namiotowy dach [Z][K: dzwonnica 54 + 12 m, latarnia kopuły do 66 m].
- Naprawdę: kopuła ok. 70 m, z latarnią 79 m, średnica ok. 20 m. Dzwonnica dorównuje kopule, ma barokowy, łamany hełm z latarnią [W]. To główna sylwetka mojej dzielnicy.
- Uwaga: źródła podają dla dzwonnicy 65 m albo 79 m; rozstrzygnąć przed modelowaniem.
- Źródła: https://prague.eu/cs/objevujte/kostel-sv-mikulase-mala-strana/, https://prague.eu/cs/objevujte/svatomikulasska-mestska-zvonice/

**10. Bruk rynku jest jednolity i bez pamięci miejsca. Nakład: mały (znaki), średni (wzory).**
- Miejsce: rynek (745, -40). Krzyże przy wschodniej ścianie ratusza, szacunkowo (705, -35). Południk przy pomniku Husa.
- Jest: jeden brązowawy bruk po horyzont [Z]. W kodzie brak krzyży i południka [K].
- Naprawdę: 27 krzyży w miejscu egzekucji czeskich panów, mosiężna linia południka praskiego z łacińskim napisem. Chodniki w centrum mają mozaikę zmieniającą wzór od domu do domu.
- Źródła: https://prague.eu/cs/objevujte/staromestske-namesti, https://prague.eu/cs/dlazba/

**11. Brak pomnika Karola IV przy wieży mostowej. Nakład: mały do średniego.**
- Miejsce: (207, 55).
- Jest: punkt jest w danych, ale kod rysuje z mapy tylko posągi mostu, więc pomnik nie powstaje [K]. Nie widać go też w kadrze z (250, 85) [Z].
- Naprawdę: neogotycki pomnik z 1848 r. (odsłonięty w 1849), postać prawie 4 m. Źródła spierają się, czy to żeliwo, czy brąz.
- Źródło: https://prague.eu/cs/objevujte/socha-karla-iv/

**12. Kamienny mur przecina Malostranské náměstí. Nakład: mały.**
- Miejsce: ok. (-466, -150), od (-462, -174) do (-488, -103).
- Jest: ciężki mur zasłaniający dół placu i tramwaj [Z]. Jego 2,2 m to wartość domyślna z `scripts/build-data.ts`, nie pomiar; tak samo ma 385 z 426 murów [K].
- Naprawdę: miasto projektowało tu otwartą przestrzeń z jednolitym brukiem, ławkami i zielenią. Co dokładnie stoi w tym miejscu dziś, nie potwierdziłem. Najpierw sprawdzić na zdjęciach, potem obniżyć lub usunąć.
- Źródło: https://www.iprpraha.cz/uploads/assets/malostranske-namesti/03_autorska_zprava.pdf (z wyniku wyszukiwania)

## B) 8 brakujących elementów atmosfery

1. **Pełna godzina pod Orlojem** (693, -22), codziennie 9–23.
   - Kostucha dzwoni, figury kręcą głowami, w okienkach idą apostołowie, na końcu pieje kogut; około 45 s. Tłum zbiera się chwilę wcześniej.
   - W kodzie ruszają się tylko wskazówki i zodiak, a przy zegarze stoi stała grupa [K].
   - Jedno źródło podaje zimą koniec o 21.
   - https://en.wikipedia.org/wiki/Prague_astronomical_clock, https://www.travelmyth.co.uk/blog/prague-astronomical-clock

2. **Dzwony z konkretnych wież.**
   - Teraz jeden syntetyczny dzwon bije godziny jednakowo głośno wszędzie [K].
   - W katedrze (-756, -431) dzwoni się ręcznie co niedzielę, także największym Zikmundem. Potrzebne są kierunek i odległość.
   - https://ct24.ceskatelevize.cz/clanek/domaci/chram-sv-vita-uz-ma-sedm-zvonu-rozezni-se-v-nedeli-273303

3. **Artyści i muzycy na moście Karola**, w dzień.
   - Jest jeden akordeonista, a most na zrzutach w słoneczne popołudnie jest prawie pusty [Z][K].
   - Naprawdę do 90 twórców dziennie w dobrych warunkach (110 miejsc): portreciści, karykaturzyści, grafiki, biżuteria. Muzycy (jazz, klasyka, stare praskie piosenki) grają w blokach trzygodzinnych od strony Starego Miasta.
   - https://www.praha1.cz/bezmala-tri-desitky-let-sdruzeni-vytvarniku-karlova-mostu/

4. **Jarmark bożonarodzeniowy na rynku**, 28.11.2026–6.01.2027, 10–22.
   - Świerk 23 m, pokaz świateł co godzinę od 16:30 do 21:30, scena przy Husie, chóry, kowal, stragany z ozdobami i jedzeniem.
   - Dziś zimą rynek jest pusty [Z].
   - https://prague.eu/cs/akce/vanocni-trhy-staromestske-namesti/

5. **Jarmark wielkanocny na rynku.**
   - W 2026 r. 21.03–12.04, 10–22 (Praga 1 podaje start 15.03), 71 stoisk, kraslice, pomlázki, mazanec, występy 16–19.
   - https://www.kudyznudy.cz/aktuality/velikonocni-trhy-v-centru-prahy-zacnou-uz-tuto-sob

6. **Latarnik i gazowe światło na moście.**
   - 9–31.01.2027 codziennie o zmierzchu (16:28 pierwszego dnia, 17:03 ostatniego), rusza z Křižovnickiego náměstí w dawnym mundurze, z tyczką z końca XIX w.
   - Na moście jest 37 lamp gazowych. W grze latarnie są [Z], ale gasną i zapalają się same [K]. Zapalanie kolejno byłoby pięknym momentem.
   - https://prague.eu/cs/akce/lampar-na-karlove-moste/

7. **Prawdziwa zima.** Teraz śnieg to tylko pogoda.
   - W śniegu stoją zielone drzewa i rozłożone parasole ogródków, jeden chłopiec jest w cienkim swetrze [Z]. TODO.md potwierdza brak czapek i szalików.
   - Od listopada do marca: gołe korony, złożone parasole, para z oddechu, grzane wino, wczesny zmierzch [W].

8. **Tłum, który ma porę i kierunek.**
   - Jest 280 przechodniów wokół gracza i stałe grupki [K].
   - Przez most przechodzi dziennie kilkadziesiąt tysięcy ludzi (szacunek dziennikarski). O świcie jest prawie pusty, w południe gęsty [W].
   - Brakuje wycieczek z przewodnikiem z parasolką i wielojęzycznego gwaru, kolejki do robienia zdjęć, turkotu walizek na bruku [W].
   - https://www.novinky.cz/clanek/cestovani-prazsky-karluv-most-galerie-pod-sirym-nebem-40309717

**Nie dodawać dorożek na rynku.** Miasto wypowiedziało ich stanowisko, a sąd utrzymał karę za dalsze przewozy: https://www.pravniprostor.cz/aktuality/nejvyssi-spravni-soud-potvrdil-pokutu-za-fiakry-na-staromestskem-namesti

## C) Co już jest prawdziwe i czego nie zepsuć

- **Wieże Týna nad dachami**: ciemne hełmy z wieżyczkami i złotym detalem na szczycie między nimi. Od razu wiadomo, gdzie jestem [Z].
- **Widok z mostu na Hradczany, Petřín i czerwone dachy**, w dzień i nocą z podświetlonym zamkiem [Z].
- **Wieże mostowe po obu stronach** z ciemnymi, stromymi dachami i różną wysokością po stronie Małej Strany [Z]. Detal nowych figur nie może zgubić tych sylwetek.
- **Orloj**: układ dwóch tarcz, kolory, figury po bokach [Z], a wskazówki i zodiak chodzą według czasu [K].
- **Złota krata i zegar na południowej wieży katedry** [Z].
- **Kampa**: szpaler drzew, ławki, stoliki, cień na bruku. Najbardziej „moje" miejsce w całej grze [Z].
- **Ciepłe światło latarni wieczorem** na moście i rynku [Z]. Nie rozjaśniać nocy.
- **Tramwaje** z prawdziwymi liniami i przystankami z mapy, także starsze T3 [K], i ich obecność na Malej Stranie [Z].
- **Prawdziwe nazwy lokali i ogródki z mapy**, łabędzie, gołębie, łódki [K; gołębie, szyldy i ogródki także Z].
- **Spokój**: dużo ciszy, kroki na bruku, inne kroki na śniegu [K]. Nowe dźwięki powinny być miejscowe, nie stałe.
- **Pastelowe tynki, gzymsy i nieregularny plan ulic** [Z]. Poprawiać pojedyncze słynne domy, nie całą paletę.

## Moja rekomendacja dla zespołu

- **Szybkie i widoczne:** Ściana Lennona (A8), krzyże i południk (A10), mur na Malostranskim po sprawdzeniu (A12), pełna godzina pod Orlojem (B1).
- **Największa zmiana wrażenia:** pierzeja wschodnia rynku razem (A2, A3, A6), potem cztery grupy na moście (A1) i św. Salwator (A4).
- **Sezon:** jarmark bożonarodzeniowy razem z prawdziwą zimą (B4, B7), bo osobno wyglądają niespójnie.

## Czego nie sprawdziłem

- Dźwięku nie słyszałem; opisuję go wyłącznie z kodu.
- Nie oglądałem Nerudovej, młyna na Čertovce, mgły ani deszczu.
- Przy źródłach „z wyniku wyszukiwania" oraz tych z A7, A8, A9 (kościół), A10, A11, A5 (audiala), B1 (travelmyth), B2, B5, B8 i o dorożkach czytałem streszczenie wyszukiwarki, nie całą stronę (wyjątek w A7: artykuł o Kolumnie Mariackiej otworzyłem). Przed modelowaniem warto je otworzyć i dobrać zdjęcia referencyjne.

