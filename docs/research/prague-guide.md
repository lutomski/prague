# Ekspertyza praska: spacer 3D (stan na 23.12.2026)

**Jak czytać**
- lat/lon to punkt, w którym stoi gracz. W nawiasie są metry z `project()`.
- Punkty liczyłem z danych OSM w `public/data/prague.json`. Mieszczą się w `BOUNDS`. Większość sprawdziłem względem brył budynków; wyjątki są w sekcji E.
- Źródła czytałem przez narzędzie, które streszcza strony. „(wyszukiwarka)” oznacza, że znam tylko fragment z wyników, a nie całą stronę.
- W kodzie nic nie zmieniłem i nie uruchamiałem gry. Uwagi o modelu pochodzą z czytania kodu.

## Najważniejsze dla zespołu
1. **Orloj nie zna czasu letniego, a model go stosuje.** To błąd do poprawienia i zarazem najlepsza ciekawostka spaceru (A1, D1).
2. **Lampiarza na moście w adwencie 2026 nie ma.** Przeniesiono go na 9–31 stycznia 2027 (C).
3. **Puste nisze wyższej wieży malostrańskiej** w modelu mają figury (D3).
4. **Zegar katedry ma dwie tarcze,** model ma jedną (D2).

---

## A) 24 miejsca, od najcenniejszego

**1. Pražský orloj / Zegar astronomiczny**: 50.08688, 14.42077 (698, −9)
„Spójrz na złotą rękę i rzymskie cyfry. Latem wskazują godzinę mniej niż twój zegarek, bo orloj nie zna czasu letniego. Zwykły czas pokazują zegary wyżej na wieży.”
Źródła: https://www.hrady.cz/clanky/pravda-o-prazskem-orloji-aneb-jak-27-paru-oci-bdi-nad-jeho-chodem · https://cs.wikipedia.org/wiki/Staroměstský_orloj · https://www.svetcestovatele.cz/ukazuji-zahadne-a-vetsina-z-nas-jim-nerozumi-rucicky-prazskeho-orloje/

**2. Bradáč / Brodacz**: 50.08638, 14.41341 (172, 47), z mostu tuż za wieżą, patrząc w stronę muru klasztoru krzyżowców
„W murze nabrzeża tkwi kamienna głowa brodacza, jeszcze z mostu Judyty. Była wodowskazem: prażanie patrzyli, czy Wełtawa sięga brody, nosa czy uszu, i wiedzieli, jak wysoko stanęła w mieście.”
Źródła: https://prague.eu/cs/objevujte/karluv-most/ · https://www.atlasobscura.com/places/bradac (wyszukiwarka)

**3. Staroměstská mostecká věž / Staromiejska wieża mostowa**: 50.08615, 14.41401 (215, 72), potem przejście na zachodnią stronę
„Od miasta wieża jest pełna królów, świętych i herbów. Przejdź pod bramą i obejrzyj się: od rzeki ściana jest prawie naga. Gotycką dekorację zniszczyła szwedzka artyleria w 1648 roku.”
Źródło: https://cs.wikipedia.org/wiki/Staroměstská_mostecká_věž

**4. Svatý Jan Nepomucký / Jan Nepomucen**: 50.08664, 14.41027 (−52, 18)
„Najstarsza zachowana rzeźba mostu, z 1683 roku. Odlano ją z brązu w Norymberdze, bo w Pradze brakowało odpowiedniej odlewni. Płaskorzeźby na cokole błyszczą od dotyku przechodniów. Legenda: dotknięcie przynosi szczęście.”
Źródła: https://www.kudyznudy.cz/aktivity/socha-svateho-jana-nepomuckeho-z-karlova-mostu · https://prague.eu/cs/objevujte/karluv-most/
Drugi punkt, mosiężny krzyż na balustradzie: ok. 50.08658, 14.41086 (−10, 24), między Janem Chrzcicielem a grupą św. Norberta. Według tradycji tu zrzucono świętego.

**5. Chrám Matky Boží před Týnem / Kościół Tyński**: 50.08743, 14.42164 (760, −70)
„Między wieżami lśni złota aureola Madonny. Według tradycji zrobiono ją z kielicha husytów, który wisiał tu nad posągiem króla Jerzego. Porównaj wieże: południowa, po prawej, jest wyraźnie szersza.”
Źródła: https://www.kudyznudy.cz/aktivity/tynsky-chram · https://virtualni.praha.eu/towers/tynsky-cathedral · https://cs.wikipedia.org/wiki/Chrám_Matky_Boží_před_Týnem

**6. 27 křížů / Krzyże w bruku**: 50.08727, 14.42097 (712, −52)
„Białe krzyże w bruku upamiętniają 27 przywódców powstania straconych 21 czerwca 1621 roku. Policz je: jest ich 28. Ostatni dołożyła w 2011 roku grupa artystyczna Ztohoven, dla Martina Fruweina, który zmarł przed egzekucją.”
Źródła: https://prague.eu/cs/objevujte/27-krizu-staromestske-namesti/ · https://ct24.ceskatelevize.cz/clanek/kultura/kolik-bylo-popraveno-ceskych-panu-235567 (wyszukiwarka)
Biały kolor krzyży podaję z wiedzy własnej.

**7. Pražský poledník a Mariánský sloup / Południk praski**: 50.0875, 14.42129 (735, −78)
„Od kolumny biegnie na północ linia w bruku. W prawdziwe południe pada na nią cień kolumny i tak wyznaczano praski czas. Kolumnę obalono w 1918 roku, a replika stoi od 2020.”
Źródła: https://cs.wikipedia.org/wiki/Mariánský_sloup_(Staroměstské_náměstí) · https://prague.eu/cs/objevujte/staromestske-namesti (wyszukiwarka)

**8. Dům U Obrázku Panny Marie / Dom z obrazem Madonny**: 50.08687, 14.40865 (−168, −8), z mostu lub ze schodów na Kampę
„Na domu poniżej wisi obraz Madonny, a obok dwa wałki magla. Legenda: praczce wciągnęło w nie ręce, a po modlitwie wałki się rozstąpiły. Sam obraz miała tu przynieść powódź.”
Źródła: https://www.slevomat.cz/magazin/1482-kampa-trochu-jinak-certovka-sovovy-mlyny-lenonnova-zed · https://prague.eu/cs/objevujte/kampa/ (tylko istnienie domu, nr 514)

**9. Kalvárie / Krucyfiks z hebrajskim napisem**: 50.08639, 14.41234 (96, 46)
„Wokół Chrystusa biegną złote hebrajskie litery. Powstały w 1696 roku, po procesie Eliasa Backoffena, oskarżonego o znieważenie krzyża. Tabliczki dodane w 2000 roku wyjaśniają, że proces był niesprawiedliwy.”
Źródła: https://prague.eu/cs/objevujte/karluv-most-sochy-a-sousosi/ · https://en.wikipedia.org/wiki/Calvary,_Charles_Bridge (wyszukiwarka)
Temat wymaga powagi: bez żartów i bez powtarzania pogłoski o kpinie jako faktu.

**10. Bruncvík**: 50.08653, 14.40925 (−125, 30), z Kampy
„Rycerz ze złotym mieczem stoi poza balustradą, na filarze. Pierwotny posąg oznaczał prawo Starego Miasta do opłat od łodzi i tratw. Legenda: czarodziejski miecz zamurowano w moście, na czas największej potrzeby Czechów.”
Źródła: https://prague.eu/cs/bruncvikova-socha-jako-kosmicky-zdroj-mesta/ · https://cs.wikipedia.org/wiki/Bruncvík

**11. Malostranské mostecké věže / Małostrańskie wieże mostowe**: 50.08718, 14.40715 (−275, −42)
„Dwie wieże, dwie epoki. Niższa jest romańska, starsza od mostu Karola. Wyższą zbudowano po 1464 roku i przygotowano w niej nisze na posągi. Posągów nigdy nie wstawiono: nisze wciąż są puste.”
Źródła: https://prague.eu/cs/objevujte/malostranske-mostecke-veze/ · https://cs.wikipedia.org/wiki/Malostranské_mostecké_věže

**12. Dům U Kamenného zvonu / Dom Pod Kamiennym Dzwonem**: 50.0875, 14.42189 (778, −78)
„Ten gotycki pałac długo krył się za barokową fasadą. Odsłonięto go podczas remontu w latach 1975–1987. Na narożniku wisi kamienny dzwon, który nigdy nie zadzwoni.”
Źródło: https://prague.eu/cs/objevujte/galerie-hlavniho-mesta-prahy-dum-u-kamenneho-zvonu/

**13. Dům U Minuty / Dom Pod Minutą**: 50.08678, 14.42027 (662, 2)
„Renesansowe sgraffita odkryto dopiero w 1919 roku. W latach 1889–1896 mieszkał tu z rodziną mały Franz Kafka. Na narożniku siedzi kamienny lew, pamiątka po dawnej nazwie: Pod Białym Lwem.”
Źródła: https://prague.eu/cs/objevujte/dum-u-minuty/ · https://www.kudyznudy.cz/aktivity/dum-u-minuty (wyszukiwarka)

**14. Velká jižní věž / Zegar katedry św. Wita**: 50.09026, 14.40057 (−745, −385)
„Wieża ma dwie tarcze, jedną nad drugą. Górna, ponad czterometrowa, pokazuje godziny. Dolna, trochę mniejsza, tylko kwadranse. Niżej, w złotej kracie okna, poszukaj litery R cesarza Rudolfa II.”
Źródło: https://virtualni.praha.eu/towers/cathedral-of-st-vitus-at-prague-castle (425 cm i ok. 385 cm)

**15. Zlatá brána / Złota Brama**: 50.09044, 14.40071 (−735, −405)
„Nad trzema łukami rozciąga się Sąd Ostateczny z około miliona szklanych kostek, z lat 1370–1371. Przez stulecia szkło matowiało i obraz znikał. Na dole klęczą Karol IV i jego żona Elżbieta.”
Źródła: https://www.getty.edu/projects/conservation-st-vitus-mosaic-prague/ · https://www.sussex.ac.uk/byzantine/mosaic/view/structure/id/370 (oba: wyszukiwarka)

**16. Svatomikulášská zvonice / Dzwonnica św. Mikołaja**: 50.08815, 14.40393 (−505, −150)
„To miejska dzwonnica, nie kościelna wieża. Strażnik wypatrywał z niej pożarów, a kierunek ognia wskazywał czerwoną chorągwią lub latarnią. Do 1989 roku tajna policja obserwowała stąd zachodnie ambasady.”
Źródło: https://www.kudyznudy.cz/aktuality/v-mikulasske-vezi-je-zpristupnena-pozorovatelna-st

**17. Lennonova zeď / Ściana Lennona**: 50.08615, 14.4068 (−300, 72)
„John Lennon nie ma z tym miejscem nic wspólnego. Po jego śmierci w 1980 roku ludzie zaczęli tu malować i pisać o wolności, a władze to zamalowywały. Ściana należy do zakonu maltańskiego.”
Źródło: https://prague.eu/cs/objevujte/zed-johna-lennona/
Pierwsze zdanie to moje sformułowanie. Bezpieczniej: „To nie dom ani grób Lennona”.

**18. Velkopřevorský mlýn a vodník Kabourek / Młyn i wodnik**: 50.08624, 14.4077 (−236, 62)
„Koło młyńskie ma ponad siedem metrów średnicy. Tuż przy nim siedzi brązowy wodnik Kabourek z fajką, z 2010 roku. Jego wygląd wybrali czytelnicy małostrańskiej gazety.”
Źródła: https://www.praha.eu/jnp/cz/co_delat_v_praze/pamatky/v_certovce_je_vodnik.html · https://zemesveta.cz/kampa-a-jeji-mlyny/ (oba: wyszukiwarka)

**19. Chybějící křídlo radnice / Brakujące skrzydło ratusza**: 50.0872, 14.42101 (715, −45), patrząc na zachód
„Puste miejsce obok wieży to ślad wojny. Stało tu neogotyckie skrzydło ratusza, zniszczone 8 maja 1945 roku, w ostatnich godzinach walk. Mimo kolejnych konkursów nigdy go nie odbudowano.”
Źródła: https://prague.eu/cs/objevujte/staromestska-radnice-s-orlojem/ · https://www.denik.cz/regiony/plany-na-dostavbu-staromests20110707.html (oba: wyszukiwarka)

**20. Astronomická věž Klementina / Wieża astronomiczna**: 50.08653, 14.41667 (405, 30), dziedziniec Klementinum
„Na szczycie Atlas dźwiga sferę niebieską. Od 1842 do 1928 roku z galerii machano w południe chorągwią, żeby miasto nastawiło zegarki. Pogodę mierzy się tu codziennie od 1 stycznia 1775 roku.”
Źródło: https://prague.eu/cs/objevujte/astronomicka-vez-klementina/

**21. Nejužší ulička / Najwęższa uliczka**: wejście przy U Lužického semináře 24, ok. 50.0876, 14.4097 (−92, −95)
„W najwęższym miejscu ma około pół metra, więc dwie osoby się nie miną. Od 1992 roku ruchem pieszych kieruje sygnalizacja: naciśnij przycisk i poczekaj na zielone.”
Źródło: https://www.expats.cz/czech-news/article/intervenes-as-tourist-crowds-spark-feud-over-capital-s-narrowest-street

**22. Nerudova: U Tří housliček i U Dvou slunců / Znaki domów**: 50.08856, 14.40113 (−705, −196) i 50.08854, 14.39717 (−988, −194)
„Zanim w 1770 roku wprowadzono numery, domy rozpoznawano po znakach. Trzy skrzypce przypominają o lutnikach Edlingerach. Wyżej, pod Dwoma Słońcami, mieszkał Jan Neruda, od którego ulica ma nazwę.”
Źródła: https://prague.eu/cs/tajemstvi-vetknuta-do-domovnich-znameni/ · https://mapamatky.cz/?p=3180 (wyszukiwarka)

**23. Dům U Francouzské koruny / Dom Keplera**: 50.08603, 14.41456 (254, 86), Karlova 4
„W tym domu mieszkał Johannes Kepler. W 1609 roku, w praskich latach, wydał dzieło z dwoma prawami ruchu planet: krążą po elipsach, a nie po okręgach. Przypomina o tym tablica.”
Źródła: https://prague.eu/cs/kratkozraky-muz-ktery-nahledl-do-nebe/ · https://www.astro.cz/userfiles/files/Tiskova_Prohlaseni/tisk_129.pdf (oba: wyszukiwarka)

**24. Valdštejnská zahrada / Ogród Wallensteina**: 50.08981, 14.4068 (−300, −335)
„Posągi w alei to kopie. Oryginały Adriaena de Vriesa Szwedzi wywieźli w 1648 roku i do dziś stoją w Drottningholmie. Ściana jak z jaskini jest ze stiuku. Po trawie chodzą pawie.”
Źródło: https://prague.eu/cs/objevujte/valdstejnska-zahrada/ (otwarte IV–X, pn.–pt. 7–19, sob.–niedz. 9–19)

**Na pierwszą wersję polecam numery 1–13.** Czternastka i piętnastka zależą od dojścia na Hradczany, bo dziś da się tam wejść tylko z menu.

---

## B) Trasy

**1. „Czas i woda”** (13 → 1 → 6 → 19 → 7 → 5 → 12 → 20 → 23 → 3 → 2)
*Zobaczysz, jak Praga mierzyła czas słońcem, chorągwią i kamienną brodą.* Główna trasa dla nowego gracza, od Rynku do rzeki.

**2. „Most legend”** (3 → 2 → 9 → 4 → 10 → 8 → 11 → 18 → 17)
*Oddzielisz praskie legendy od tego, co naprawdę widać w kamieniu.* Najkrótsza i najbardziej nastrojowa, dobra o świcie lub wieczorem. Punkt 10 można też obejrzeć z balustrady, bez zejścia na Kampę.

**3. „Ciche podwórka Małej Strany”** (11 → 21 → 24 → 16 → 22, finał z menu: 14 → 15)
*Skręcisz tam, gdzie wycieczki idą prosto.* Finał na Hradczanach wymaga przeniesienia z menu.

---

## C) Pory dnia i roku

| Kiedy | Co widać lub słychać | Źródło i pewność |
|---|---|---|
| Każda pełna godzina **9:00–23:00** | Apostołowie w okienkach orloja. Śmierć ciągnie sznur dzwonka i obraca klepsydrę, na koniec pieje kogut. | https://prague.eu/en/old-town-hall/ (wyszukiwarka). Inna strona prague.eu podaje 8–23, a hrady.cz 9–21. Przyjąłbym 9–23. |
| Po zamknięciu okienek | Orloj wybija **1–24** uderzenia według czasu środkowoeuropejskiego: o 15:00 zimą piętnaście. | http://www.orloj.eu/cs/orloj_bici_stroj.htm. **Latem o jedno mniej**: to wniosek z braku czasu letniego, bez osobnego potwierdzenia. |
| Codziennie **12:00** | Uroczysta zmiana warty z fanfarami, I dziedziniec Zamku | https://prague.eu/cs/objevujte/prazsky-hrad/ |
| Co godzinę **9–18** | Zwykła zmiana warty przy Bramie Gigantów i Prašným moście | j.w. |
| **6–22** | Otwarty teren Zamku; w nocy dziedziniec powinien być pusty | j.w. |
| Niedziela | Dzwony katedry, wszystkie poruszane ręcznie. Zikmund (1549, ok. 13,5 t) tylko przy wyjątkowych okazjach. | https://cs.wikipedia.org/wiki/Katedrála_svatého_Víta. Dokładnych godzin nie potwierdziłem. |
| Zmierzch, cały rok | Zapalają się lampy **gazowe**: 37 na moście, 9 na Křižovnickým náměstí | https://prague.eu/cs/akce/lampar-na-karlove-moste/ |
| **9–31 stycznia 2027** | Lampiarz w stroju z epoki, z tyczką z końca XIX w. Start o zmierzchu (9.01 o 16:28, 31.01 o 17:03) z Křižovnickégo náměstí: jedną stroną mostu tam, drugą z powrotem. | j.w. oraz https://www.expats.cz/czech-news/article/prague-cancels-advent-lamplighter-appearances-on-charles-bridge-sets-january-dates. Wcześniej chodził w **adwencie**; w grze pisałbym „w niektóre zimowe wieczory”. |
| 28.11.2026–6.01.2027 | Jarmark i choinka na Rynku, ok. 10–22 | https://pragueexperience.com/events/christmas-markets.asp (wyszukiwarka); godziny mniej pewne |
| **1 maja** | Pary całują się pod kwitnącymi drzewami i przy pomniku Máchy na Petřínie | https://www.kudyznudy.cz/aktuality/majove-tradice-proc-se-libat-pod-rozkvetlou-tresni (wyszukiwarka) |
| Połowa maja | Navalis, święto Jana Nepomucena: msza, procesja przez most, koncert na wodzie | https://prague.eu/cs/akce/navalis/ (wyszukiwarka); dokładny program na 2026 niespójny w źródłach |
| Ok. **21 czerwca**, ok. 20:30 | Ze staromiejskiego końca mostu słońce zachodzi za katedrą. Że to celowy plan z XIV w., jest hipotezą. | https://www.expats.cz/czech-news/article/see-the-prague-solstice-mystery-from-charles-bridge |
| Noc na **21 czerwca** | **Legenda:** 27 straconych przychodzi sprawdzić, czy orloj chodzi równo | https://www.hrady.cz/clanky/pravda-o-prazskem-orloji-aneb-jak-27-paru-oci-bdi-nad-jeho-chodem |
| IV–X | Otwarty Ogród Wallensteina, słychać pawie | https://prague.eu/cs/objevujte/valdstejnska-zahrada/ |

---

## D) 8 błędów, które sprawdziłbym najpierw

1. **Orloj w czasie letnim i zły sposób bicia (potwierdzone w kodzie).** `pragueTime()` bierze czas z przesunięciem letnim, a dzień w grze ma południe słoneczne o 13:00.
   - *Jak poznać:* w letniej grze o 13:00 złota ręka powinna stać na górnej XII, a stoi na I.
   - Dzwon w `engine.ts` bije 1–12, a orloj 1–24. Zegary wyżej na wieży słusznie pokazują czas letni.

2. **Jedna tarcza z dwiema wskazówkami na katedrze (potwierdzone w kodzie).** Powinny być dwie: godziny u góry, kwadranse niżej.
   - *Jak poznać:* policz tarcze na południowej ścianie. Liczby wskazówek na tarczy nie potwierdziłem, trzeba zdjęcia.

3. **Figury w pustych niszach (potwierdzone w kodzie).** `details.ts` stawia postać pod baldachimem na ścianach wschodniej i zachodniej wyższej wieży malostrańskiej (`msTower`). Nisze powinny zostać, figury zniknąć.

4. **Wszystkie rzeźby mostu z tego samego szarego kamienia (potwierdzone w kodzie, uproszczenie znane w TODO).** Nepomucen jest z ciemnego brązu, krucyfiks to złocony brąz z hebrajskim napisem. Bruncvík jest pomijany, a powinien stać obok mostu.
   - *Jak poznać:* te trzy rzeźby da się rozpoznać z 30 metrów, więc od nich zacząłbym osobne modele.

5. **Kolejność dolnych figur orloja (prawdopodobny błąd).** Według czeskiej Wikipedii od lewej: filozof, archanioł Michał, astronom, kronikarz. W kodzie kronikarz i filozof są zamienieni. Porównać ze zdjęciem.

6. **Zbyt podobne wieże Týna.** Południowa powinna być wyraźnie szersza. Obrysy z mapy są prawie równe (ok. 12,0 i 12,2 m po osiach), a detal identyczny.
   - *Jak poznać:* z Rynku prawa wieża ma wyglądać masywniej. Złota Madonna z aureolą ma być na szczycie między nimi; w modelu jest tam złoty kształt z obręczą.

7. **Zachodnia strona Staromiejskiej wieży mostowej.** Od rzeki ma być uboga, bez królów i herbów; w kodzie tak jest i warto to zachować. Od miasta Karol IV i Wacław IV powinni **siedzieć na tronach**, a między nimi, wyżej, stać św. Wit. Dziś wszystkie figury stoją.

8. **Światło i słońce.** Lampy na moście są gazowe, więc ciepłe i spokojne, inne niż elektryczne. Słońce ma stałą deklinację 15°, więc zachodzi przy azymucie ok. 294°, a katedra z końca mostu leży przy ok. 297°.
   - *Jak poznać:* zachód za katedrą nigdy nie wypada tak jak w czerwcu. Zimą słońce powinno iść dużo niżej i zachodzić ok. 16.

**Poza listą:** nie „odbudowywać” wschodniego skrzydła ratusza. Kolumna Mariacka od listopada 2024 ma komplet czterech aniołów na narożach, a w modelu figury tam są. W kodzie nie znalazłem mozaiki Złotej Bramy, a bez niej punkt 15 nie działa.

---

## E) Czego nie potwierdziłem lub gdzie źródła się różnią

- **Kepler:** mieszkał tu od 1607 albo od 1609 (tak miała podawać tablica). Dlatego w tekście nie ma daty zamieszkania.
- **Bruncvík:** obecny posąg z 1884 lub 1886; jedno źródło mówi o kopii z 1969. Nie podawać roku.
- **Posterunek StB:** początek w latach 50. albo 60. Pewny jest koniec, 1989.
- **Kielich i Madonna z Týna:** 1623 lub 1626, stąd „według tradycji”.
- **Chorągiew w Klementinum:** koniec w 1926, 1928 lub 1929. Przyjąłem 31.01.1928 z prague.eu.
- **Koło młyna:** 7,4 m tylko z jednego źródła. Dzisiejsze koło pochodzi z lat 90. XX w.
- **Legenda o maglu:** jedno źródło popularne.
- **Lutnicy Edlingerowie, lata Nerudy, „nisko” umieszczona litera R:** tylko fragmenty wyników albo jedno źródło.
- **Dom Pod Kamiennym Dzwonem:** na narożniku wisi replika dzwonu. Fasadę zdjętą w remoncie część źródeł nazywa neobarokową (1899).
- **Data 9.07.1357, godz. 5:31:** nowoczesna hipoteza, nie fakt. **Jajka w zaprawie mostu:** legenda; badania z 2010 jej nie potwierdziły (https://cs.wikipedia.org/wiki/Karlův_most).
- **Św. Luitgarda:** zdjęta 5.06.2020, według artykułu z 21.07.2025 znów stoi. Model może ją pokazywać.
- **Rusztowania zimą 2026/27:** nie znalazłem danych. Pod koniec listopada 2026 miała ruszyć wymiana drewnianych izbic przy moście.
- **Punkty stania:** przy nr 21, 22 i 23 wziąłem pozycję lokalu lub ulicy z mapy i nie sprawdziłem kolizji. W nr 2, 4, 8, 9 i 11 gracz stoi na moście. Widoczności Bradáča (nr 2) i obrazu Madonny (nr 8) nie sprawdzałem w grze.
