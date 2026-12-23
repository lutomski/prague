// Pobiera surowe dane OSM i kafelki wysokości do .cache/. Uruchamiane ręcznie, raz.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const CACHE = new URL('../.cache/', import.meta.url).pathname;
mkdirSync(CACHE, { recursive: true });
const CORE = '50.0830,14.3960,50.0935,14.4245';
const FAR = '50.0740,14.3780,50.1010,14.4440';
const UA = { 'User-Agent': 'osm-static-export/1.0' };
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];

const queries: Record<string, string> = {
  core: `[out:json][timeout:120];(
    way["building"](${CORE});relation["building"](${CORE});
    way["building:part"](${CORE});relation["building:part"](${CORE});
    way["highway"](${CORE});way["railway"="tram"](${CORE});
    way["leisure"~"park|garden|playground"](${CORE});relation["leisure"~"park|garden"](${CORE});
    way["landuse"~"grass|forest|meadow|flowerbed|vineyard|orchard"](${CORE});relation["landuse"~"grass|forest|meadow|orchard"](${CORE});
    way["natural"~"wood|scrub|grassland"](${CORE});relation["natural"="wood"](${CORE});
    way["man_made"="bridge"](${CORE});way["barrier"~"wall|city_wall|retaining_wall"](${CORE});
    way["area:highway"](${CORE});relation["highway"="pedestrian"](${CORE});
    node["natural"="tree"](${CORE});way["natural"="tree_row"](${CORE});node["highway"="street_lamp"](${CORE});
    node["amenity"~"cafe|restaurant|pub|bar|bicycle_parking|bicycle_rental|bench|fountain|clock"](${CORE});
    way["amenity"="fountain"](${CORE});node["tourism"~"artwork|attraction"](${CORE});node["historic"](${CORE});
    node["shop"](${CORE});node["leisure"="outdoor_seating"](${CORE});way["leisure"="outdoor_seating"](${CORE});
  );out geom;`,
  water: `[out:json][timeout:120];(way["natural"="water"](${FAR});relation["natural"="water"](${FAR}););out geom;`,
  far: `[out:json][timeout:120];(way["building"](${FAR});relation["building"](${FAR});way["landuse"="forest"](${FAR});way["natural"="wood"](${FAR});way["leisure"="park"](${FAR});relation["leisure"="park"](${FAR}););out geom;`,
  parking: `[out:json][timeout:60];(way["amenity"="parking"](${CORE});way["amenity"="parking_space"](${CORE}););out tags geom;`,
  transit: `[out:json][timeout:120];(relation["route"~"^(tram|bus)$"](${CORE});)->.r;.r out body;way(r.r)(${FAR});out geom;node(r.r)(${CORE});out;(node["railway"="subway_entrance"](${CORE});node["highway"="bus_stop"](${CORE});node["railway"="tram_stop"](${CORE}););out;`,
};

for (const [name, q] of Object.entries(queries)) {
  const file = `${CACHE}${name}.json`;
  if (existsSync(file)) { console.log(name, 'z pamięci podręcznej'); continue; }
  for (let i = 0; ; i++) {
    const res = await fetch(SERVERS[i % SERVERS.length], { method: 'POST', headers: UA, body: new URLSearchParams({ data: q }) }).catch(() => null);
    const text = res?.ok ? await res.text() : '';
    if (text.startsWith('{') && !JSON.parse(text).remark) { writeFileSync(file, text); console.log(name, (text.length / 1e6).toFixed(1), 'MB'); break; }
    if (i >= 7) throw new Error(`Overpass nie odpowiada dla: ${name}`);
    await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
  }
}
// Lidarowy model gruntu DMR 5G (ČÚZK, CC BY 4.0), siatka około 5 m, bez budynków.
const DMR = `${CACHE}dmr.tif`;
if (!existsSync(DMR)) {
  const [s, w, n, e] = FAR.split(',');
  const url = `https://ags.cuzk.cz/arcgis2/rest/services/dmr5g/ImageServer/exportImage?bbox=${w},${s},${e},${n}&bboxSR=4326&imageSR=4326&size=944,600&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&f=image`;
  const r = await fetch(url, { headers: UA });
  if (!r.ok || !r.headers.get('content-type')?.includes('tiff')) throw new Error(`Teren ČÚZK: ${r.status}`);
  writeFileSync(DMR, Buffer.from(await r.arrayBuffer()));
}
console.log('Gotowe');
