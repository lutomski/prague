# Prague: a calm 3D walk

**Play: https://lutomski.github.io/prague/** (best on a desktop with keyboard and mouse; phones and tablets work with two thumbs)

Walk or cycle through central Prague in the browser, from the Old Town Square over Charles Bridge
to Malá Strana. The cathedral courtyard is reachable from the `Esc` menu. Street layout, building
footprints and terrain come from real map data. Ordinary facades are in the Prague style, not copies
of the real ones. Built with Three.js, TypeScript and Vite, no backend. The in-game interface is in Polish.

```bash
npm install
npm run dev      # development server
npm test         # tests
npm run build    # production site in dist/
```

## Controls

| Key | Action |
|---|---|
| `W A S D` | move |
| mouse | look around |
| `Shift` | go faster |
| `E` | get on or off a bike, tram, bus, metro or river boat, sit down or stand up |
| `E` with the Orloj story open | skip to the next full hour and watch the apostles |
| `B` | bicycle bell |
| `H` | read the story of the place you are looking at |
| `T` | walk by itself, or go on to the next stop of the guided route (start it in `Esc`, Historie) |
| `C` | third-person view |
| `P` | take a photo |
| `M` | sound on or off |
| `Esc` | places, weather, time of day and settings |

Weather: sun, clouds, rain, fog or snow, chosen on the start screen or in the `Esc` menu.
Car traffic can be switched off there too.
Time of day: pick dawn, noon, afternoon, sunset, evening or night, use the current time in Prague, or let a full day pass in 40 minutes.

Low frame rate? Pick a lower quality in the `Esc` menu.

## Data and assets

Everything needed to run is in the repository. To refresh the map data, run `npm run data:fetch`,
then `npm run data:build`. Textures and models are built by `scripts/fetch-assets.ts`, `build-*.sh`
and `build-*.py` (these need Blender and ffmpeg).

Sources: © OpenStreetMap contributors (ODbL), ČÚZK DMR 5G (CC BY 4.0), Poly Haven (CC0), Barlow typeface (OFL),
Microsoft Rocketbox (MIT), Noto Sans Hebrew (OFL). Sounds and music were generated
with ElevenLabs; the chosen takes and their processing are in `scripts/sounds.json` and `scripts/build-sounds.py`.

Current state, known simplifications and pitfalls: [TODO.md](TODO.md) (in Polish).
