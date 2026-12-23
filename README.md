# Praga: spokojny spacer w 3D

**Zagraj: https://lutomski.github.io/prague/** (komputer z klawiaturą i myszą, około 40 MB)

Spacer pieszo albo rowerem po centrum Pragi w przeglądarce: od Rynku Staromiejskiego
przez most Karola na Malą Stranę. Na dziedziniec katedry przenosi menu pod `Esc`. Układ ulic, obrysy budynków i rzeźba
terenu pochodzą z prawdziwych map. Three.js, TypeScript, Vite, bez backendu.

```bash
npm install
npm run dev      # wersja robocza
npm test         # testy
npm run build    # gotowa strona w dist/
```

Sterowanie: `W A S D` ruch, mysz rozglądanie, `Shift` szybciej, `E` rower, `B` dzwonek,
`T` spacer bez sterowania, `C` widok zza pleców, `P` zdjęcie, `M` dźwięk, `Esc` miejsca i ustawienia.

Dane i zasoby są w repozytorium. Odświeżenie: `npm run data:fetch`, potem `npm run data:build`;
tekstury i modele: skrypty `scripts/fetch-assets.ts`, `build-*.sh`, `build-*.py` (Blender, ffmpeg).

Źródła: © autorzy OpenStreetMap (ODbL), ČÚZK DMR 5G (CC BY 4.0), Poly Haven (CC0),
Microsoft Rocketbox (MIT).

Stan prac, znane uproszczenia i pułapki: [TODO.md](TODO.md).
