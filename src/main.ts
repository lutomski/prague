import * as THREE from 'three';
import { Sound } from './audio/engine.ts';
import { loadCity } from './data/geo.ts';
import type { P2 } from './data/geo.ts';
import { createBridges } from './landmarks/bridges.ts';
import { createChurches } from './landmarks/churches.ts';
import { createDetails } from './landmarks/details.ts';
import { createEastSide } from './landmarks/eastSide.ts';
import { createTraces } from './landmarks/traces.ts';
import { createPetrin } from './landmarks/petrin.ts';
import { createOrloj, pragueTime } from './landmarks/orloj.ts';
import { nextShow, playsWhenFlowing } from './landmarks/orlojHour.ts';
import { LooseBikes, RidingBike, bikeMaterial } from './life/bike.ts';
import { Crowd } from './life/crowd.ts';
import type { Pose } from './life/crowd.ts';
import { Cruise } from './life/boat.ts';
import { Accordion } from './life/accordion.ts';
import { People } from './life/people.ts';
import { createProps } from './life/props.ts';
import { Pigeons, River } from './life/traffic.ts';
import { Trams, tramLights } from './life/trams.ts';
import { Cars } from './life/carFleet.ts';
import { Buses } from './life/buses.ts';
import { BusCar, joinRides } from './life/busline.ts';
import { TramRide } from './life/tramline.ts';
import { park, squeeze } from './life/parked.ts';
import { createTransit } from './world/transit.ts';
import { Gaze, Guide, whereIs } from './story/guide.ts';
import type { Target } from './story/guide.ts';
import { ROUTE, Route } from './story/route.ts';
import { STORIES } from './story/stories.ts';
import type { Story } from './story/stories.ts';
import { Tale } from './ui/tale.ts';
import { WalkGraph } from './life/walkGraph.ts';
import { BOUNDS, CollisionWorld } from './physics/collision.ts';
import { AutoWalk } from './player/autoWalk.ts';
import { Player } from './player/controller.ts';
import { Sitting } from './player/sitting.ts';
import { Keys } from './player/input.ts';
import { Touch } from './player/touch.ts';
import { Menu } from './ui/menu.ts';
import { clockText } from './ui/menuModel.ts';
import { Minimap } from './ui/minimap.ts';
import { Metro } from './metro/metro.ts';
import { stationAt, waitFor } from './metro/line.ts';
import { savePhoto } from './ui/photo.ts';
import { PLACES, PlaceFinder } from './ui/places.ts';
import { createBuildings } from './world/buildings.ts';
import { createDecks } from './world/decks.ts';
import { createGround } from './world/ground.ts';
import { createMaterials } from './world/materials.ts';
import type { View } from './world/parts.ts';
import { createPassages } from './world/passages.ts';
import { createPost } from './world/post.ts';
import type { Post } from './world/post.ts';
import { SUN, Sky } from './world/sky.ts';
import { Terrain } from './world/terrain.ts';
import { createTextures } from './world/textures.ts';
import { createVegetation } from './world/vegetation.ts';
import { createWater } from './world/water.ts';
import { Precipitation } from './world/precipitation.ts';
import { Clock, TIMES, blaze, dayAt, streetLife, windows } from './world/daytime.ts';
import { LAMPLIGHT, lampPoints, layLamps } from './world/lamplight.ts';
import { WEATHERS, approach, parseWeather } from './world/weather.ts';
import type { Weather } from './world/weather.ts';
import { SURFACE, nightProof, weatherProof } from './world/wetness.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const START: P2 = [738, -36], ORLOJ = { at: [693.1, -21.7] as P2, face: [0.41, 0.91] as P2 };
const QUALITY = { niska: { ratio: 0.8, ao: false, shadow: 2048 }, średnia: { ratio: 1, ao: true, shadow: 2048 }, wysoka: { ratio: 1.5, ao: true, shadow: 3072 } } as const;
type Quality = keyof typeof QUALITY;

function fail(e: unknown) {
  console.error(e);
  const gl = e instanceof Error && /webgl/i.test(e.message), p = document.createElement('p');
  p.className = 'plate white error'; p.setAttribute('role', 'alert');
  p.textContent = gl ? 'Ta przeglądarka nie uruchomiła grafiki 3D (WebGL 2). Włącz przyspieszenie sprzętowe w ustawieniach albo otwórz stronę w aktualnym Chrome, Firefoksie lub Safari.' : 'Nie udało się wczytać miasta. Sprawdź połączenie i odśwież stronę.';
  $('actions').replaceChildren(p);
}
const status = (text: string, f: number) => { $('status').textContent = text; $('bar').style.transform = `scaleX(${f})`; return new Promise((r) => setTimeout(r, 20)); };

async function main() {
  const canvas = $<HTMLCanvasElement>('view'), renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const city = await loadCity(), terrain = new Terrain(city.terrain);
  const [tex, crowd] = await Promise.all([createTextures(8, (f) => void status('Wczytuję bruk, tynki i dachówki…', 0.05 + f * 0.4)), Crowd.load()]);
  await status('Stawiam kamienice…', 0.5);
  const mat = createMaterials(tex, SUN), decks = createDecks(city, terrain), world = new CollisionWorld(city, terrain, decks), graph = new WalkGraph(city, world), scene = new THREE.Scene();
  let quality: Quality = matchMedia('(pointer: coarse)').matches ? 'niska' : 'wysoka', weather: Weather = 'słonecznie', hour: number = TIMES.popołudnie, flowing = true;
  try { const q = localStorage.getItem('praga-jakość'); if (q && q in QUALITY) quality = q as Quality; weather = parseWeather(localStorage.getItem('praga-pogoda')); const t = localStorage.getItem('praga-pora'); if (t && Object.hasOwn(TIMES, t)) hour = TIMES[t as keyof typeof TIMES]; else if (t && Number.isFinite(+t)) hour = ((+t % 24) + 24) % 24; flowing = localStorage.getItem('praga-czas') !== 'stoi'; } catch { /* prywatne okno bez pamięci */ }
  const clock = new Clock(hour, flowing);
  const sky = new Sky(tex.sky, QUALITY[quality].shadow, 1100);
  const fog = (scene.fog = new THREE.FogExp2(0xffffff, 0)), air = approach(WEATHERS[weather]), fall = new Precipitation();
  const buildings = createBuildings(city, terrain, mat);
  const details = createDetails(city, buildings.bases, mat); scene.add(sky.dome, sky.light, sky.fill, buildings.object, details.object, createEastSide(city, buildings.bases, mat), createChurches(city, buildings.bases, mat));
  await status('Układam kostkę i napełniam Wełtawę…', 0.65);
  const water = createWater(city, terrain, 1024), trees = createVegetation(city, terrain, tex);
  scene.add(createGround(city, terrain, mat, tex), water.object, trees.object, createBridges(city, decks, mat), createPetrin(terrain, mat), createPassages(terrain, mat), createTraces(city, terrain));
  for (const t of trees.trunks) world.addPost(t.x, t.z, 0.3 * t.s);
  await status('Zapraszam ludzi na ulice…', 0.82);
  const orloj = createOrloj(mat); orloj.object.position.set(693.1, terrain.heightAt(693, -20), -21.7); orloj.object.rotation.y = Math.atan2(0.41, 0.91); scene.add(orloj.object); world.addPost(693.1, -21.7, 2.4);
  const props = await createProps(city, world, graph, mat, [START[0] - 6, START[1] + 4]);
  const charles = decks.find((d) => d.name === 'Karlův most')!, onDeck = (s: number, off: number): P2 => { const o = charles.at(s); return [o.p[0] - o.d[1] * off, o.p[1] + o.d[0] * off]; };
  const groups = [{ at: [699, -6] as P2, n: 9, spread: 14, look: [693, -22] as P2 }, { at: [745, -55] as P2, n: 9, spread: 55 }, { at: [790, -80] as P2, n: 5, spread: 30 }, { at: [232, 76] as P2, n: 5, spread: 18, look: [186, 70] as P2 }, { at: [-540, -120] as P2, n: 5, spread: 40 }, ...[70, 150, 215, 280, 345, 410].map((s, i) => ({ at: onDeck(s, i % 2 ? 2.8 : -2.8), n: 2, spread: 3.5 }))];
  const parked = park(city, world, graph); squeeze(graph, parked); for (const c of parked) for (const k of [-0.32, 0, 0.32]) world.addPost(c.x + Math.sin(c.yaw) * c.type.len * k, c.z + Math.cos(c.yaw) * c.type.len * k, c.type.width / 2, c.y);
  const people = new People(crowd, graph, world, props.seats, groups, 280, START), trams = new Trams(city, world, crowd.people, clock.hour), river = new River(world), cruise = new Cruise(world, crowd.people), voyage = cruise.voyage, pigeons = new Pigeons(world, [{ at: [762, -50], n: 34 }, { at: [712, -60], n: 16 }, { at: [236, 82], n: 10 }, { at: [-535, -112], n: 14 }]);
  // Akordeonista przy balustradzie, z otwartym futerałem.
  const spot = onDeck(238, -3.7), by = charles.height(238), busker: Pose = { who: crowd.people.findIndex((p) => p.name === 'Male_Adult_08'), x: spot[0], y: by, z: spot[1], yaw: Math.atan2(charles.at(238).p[0] - spot[0], charles.at(238).p[1] - spot[1]), clip: 'play', frame: 0, scale: 1, shade: 0.4 };
  const box = new THREE.Group(), accordion = new Accordion(), dark = new THREE.MeshStandardMaterial({ color: '#1d1b1c', roughness: 0.6 }); accordion.object.position.set(spot[0], by, spot[1]); box.add(accordion.object);
  const open = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.42), dark); open.position.set(0.2, 0.05, 1.15); const pitch = new THREE.Group(); pitch.add(open); pitch.position.set(spot[0], by, spot[1]); pitch.rotation.y = busker.yaw; box.add(pitch);
  let traffic = true; try { traffic = localStorage.getItem('praga-auta') !== 'nie'; } catch { /* jw. */ }
  const cars = new Cars(city, world, clock.hour, traffic, parked), buses = new Buses(cars.traffic, crowd.people), tram = new TramRide(joinRides(trams.traffic, buses.stops), world), transit = createTransit(city, world, trams.traffic, cars.traffic.busRuns);
  const ride = new RidingBike(bikeMaterial()), loose = new LooseBikes();
  scene.add(props.object, crowd.object, trams.object, cars.object, buses.object, transit.object, river.object, cruise.object, cruise.wakes, pigeons.object, box, ride.object, loose.object, fall.object, people.umbrellas.mesh);
  await status('Zapalam latarnie…', 0.9);
  layLamps(props.lamps, city, terrain, charles, { x0: BOUNDS.x0, z0: BOUNDS.z0, w: BOUNDS.x1 - BOUNDS.x0, h: BOUNDS.z1 - BOUNDS.z0 }, (x, z) => world.solid(x, z, terrain.heightAt(x, z) + 1.5));
  const points = lampPoints(props.lamps), lantern = new THREE.PointLight(new THREE.Color(1, 0.6, 0.28), 0, 16, 1.5); scene.add(points.object, lantern); nightProof(crowd.object);
  const own = new Set<THREE.Material>(); crowd.object.traverse((o) => { if (o instanceof THREE.Mesh) own.add(o.material); }); water.object.traverse((o) => { if (o instanceof THREE.Mesh) own.add(o.material); });
  weatherProof(scene, new Set([mat.ground, mat.cobble]), own);
  await status('Czekam na dobre światło…', 0.95);

  const cam = new THREE.PerspectiveCamera(64, 1, 0.12, 5200), first = world.freeSpot(START[0], START[1], terrain.heightAt(...START), 0.6), player = new Player(world, first[0], first[1]), keys = new Keys(), auto = new AutoWalk(graph), sitting = new Sitting(), sound = new Sound(), metro = new Metro(city, world, renderer, crowd);
  player.yaw = player.heading = Math.atan2(START[0] - 830, START[1] + 95); player.pitch = 0.1;
  let lightT = 0, nudged = 0, total = 0, life = streetLife(clock.hour), scenery = blaze(air.now, dayAt(clock.hour));
  const showWeather = (relight: boolean) => {
    const day = dayAt(clock.hour), l = (scenery = blaze(air.now, day)), k = l.lamps; life = streetLife(clock.hour); sky.apply(l, day, total); fog.color.setRGB(...l.haze); fog.density = l.fog; scene.environmentIntensity = l.env;
    SURFACE.uWet.value = l.wet; SURFACE.uSnow.value = l.snow; SURFACE.uGlow.value = 0.35 * l.ambient + 0.65 * (l.sun / WEATHERS.słonecznie.sun);
    LAMPLIGHT.uLamps.value = k; SURFACE.uLit.value = windows(clock.hour) * k; props.glow(k); tramLights(k); cars.lights(k); fall.tint(l.ambient * 0.9 + k * 0.1); points.set(k, renderer.getPixelRatio());
    water.weather(l); people.weather(l.walkers * life.walkers, l.seats * life.seats, l.rain, l.snow > 0.3);
    post.grade.uniforms.uExp.value = l.exposure; document.body.classList.toggle('night', l.ambient < 0.3); post.grade.uniforms.uWarm.value = l.warm;
    if (relight) scene.environment = sky.environment(renderer);
  };
  const setWeather = (w: Weather) => { weather = w; air.to(w); lightT = 0; try { localStorage.setItem('praga-pogoda', w); } catch { /* jw. */ } };
  const remember = (h: number) => { try { localStorage.setItem('praga-pora', h.toFixed(2)); localStorage.setItem('praga-czas', clock.flowing ? 'płynie' : 'stoi'); } catch { /* jw. */ } };
  let post: Post, cellar: Post | null = null, scale = 1, pinned = false;
  // Mały, gęsty ekran telefonu ma mało punktów, więc stać go na ostrzejszy obraz.
  const sharpness = () => Math.min(devicePixelRatio, QUALITY[quality].ratio * (Math.min(innerWidth, innerHeight) < 600 && devicePixelRatio > 1.9 ? 1.75 : 1));
  const resize = () => { const r = sharpness() * scale; renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); post.resize(innerWidth, innerHeight, r); cellar?.resize(innerWidth, innerHeight, r); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  // Podziemie ma własny tor obrazu, tylko na czas pobytu, żeby nie trzymać dwóch kompletów buforów.
  const cellarPost = () => { cellar?.dispose(); cellar = createPost(renderer, metro.scene, cam, QUALITY[quality].ao, true, 0.5); cellar.grade.uniforms.uExp.value = 1.15; cellar.grade.uniforms.uWarm.value = 0.6; };
  const setQuality = (q: Quality) => { quality = q; scale = 1; try { localStorage.setItem('praga-jakość', q); } catch { /* jw. */ } post?.dispose(); post = createPost(renderer, scene, cam, QUALITY[q].ao, true); if (cellar) cellarPost(); sky.light.shadow.mapSize.setScalar(QUALITY[q].shadow); sky.light.shadow.map?.dispose(); sky.light.shadow.map = null; resize(); showWeather(false); };
  setQuality(quality); showWeather(true); addEventListener('resize', resize);

  let satFor = 0, playing = false, behind = false, photo = false, bike: (typeof props.bikes)[number] | null = null, shownPlace = '', placeT = 0, bob = 0, steering = 0;
  const finder = new PlaceFinder(city, (x, z) => charles.contains(x, z) && charles.heightAt(x, z) - player.y < 1.3), map = new Minimap($('map'), city), prompt = $('prompt'), menu = $('menu'), strip = $('strip'), place = $('place'), veil = $('veil');
  const say = (t: string | null) => { prompt.hidden = !t; if (t) prompt.innerHTML = t; };
  const nearBike = () => { let b: typeof bike = null, d = 2.5; for (const q of props.bikes) { const e = Math.hypot(q.x - player.x, q.z - player.z); if (e < d && Math.abs(q.y - player.y) < 2) { d = e; b = q; } } return b; };
  const mount = (b: NonNullable<typeof bike>) => { b.hide(true); props.bikes.splice(props.bikes.indexOf(b), 1); bike = b; player.mount(b); [player.x, player.z] = world.freeSpot(b.x, b.z, b.y, 0.5); ride.object.visible = true; };
  /** Czarne mgnienie przy zejściu i wyjściu; bez animacji, gdy system o to prosi. */
  let changing = false; const blink = (then: () => void) => { if (changing) return; changing = true; keys.clear(); touch.clear(); veil.classList.add('on'); setTimeout(() => { then(); veil.classList.remove('on'); changing = false; }, calm.matches ? 60 : 340); };
  const surfaced = () => { cellar?.dispose(); cellar = null; document.body.classList.remove('under'); bob = 0; shownPlace = ''; placeT = 0; showWeather(true); };
  const descend = (e: NonNullable<ReturnType<typeof metro.near>>) => blink(() => { auto.stop(); auto.lost = false; onward = false; gaze.cancel(); guide.card = null; tale.show(null, null, null); behind = false; metro.enter(player, e, Math.min(1, scenery.ambient)); cellarPost(); resize(); document.body.classList.add('under'); shownPlace = ''; placeT = 0; });
  const ascend = () => blink(() => { metro.leave(player, world, scene); surfaced(); });
  const quitMetro = () => { if (metro.active) { metro.abandon(player, world, scene); surfaced(); } };
  const nearSeat = () => (bike || voyage.active || sitting.active || tram.active ? null : sitting.near(player, props.seats, (s) => people.taken(s)));
  const dismount = () => {
    const at = player.dismount(), b = bike!; bike = null; ride.object.visible = false;
    // Rower zostaje dokładnie tam, gdzie ktoś z niego zsiadł.
    props.bikes.push({ ...b, ...at, ...loose.leave(at) });
  };
  // Na telefonie nie ma kursora do przejęcia; chodzi się i rozgląda kciukami.
  const touch = new Touch(), knob = $('stick'); let byTouch = matchMedia('(pointer: coarse)').matches, taught = 0; document.body.classList.toggle('touch', byTouch);
  const lock = () => { if (byTouch) return; try { const p = canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* rozglądanie działa też przeciąganiem */ } };
  const showMenu = (v: boolean) => { menu.hidden = !v; panel.closePlate(false); showStrip(v); $('hud').classList.toggle('off', v); canvas.tabIndex = v ? -1 : 0; touch.clear(); if (v) { keys.clear(); panel.fill(); panel.refresh(); menu.querySelector<HTMLElement>('.blue')?.focus(); } else canvas.focus(); };
  const teleport = (p: (typeof PLACES)[number], ground?: number) => { quitMetro(); gaze.cancel(); onward = false; route.end(); guide.card = null; if (bike) dismount(); voyage.abandon(); tram.abandon(); sitting.abandon(); people.reserved = null; const y = ground ?? (p.name === 'Karlův most' ? charles.heightAt(...p.at) : world.groundAt(p.at[0], p.at[1], -1e9)), s = world.freeSpot(p.at[0], p.at[1], y, 0.4); player.x = s[0]; player.z = s[1]; player.y = world.groundAt(s[0], s[1], y + 0.5); if (p.look) player.yaw = player.heading = Math.atan2(s[0] - p.look[0], s[1] - p.look[1]); player.pitch = 0.06; auto.stop(); auto.lost = false; shownPlace = ''; placeT = 0; showMenu(false); lock(); };
  // Historie miejsc: karta tylko na życzenie, a wzrok obraca się raz, gdy gość o nią poprosi.
  let onward = false; const calm = matchMedia('(prefers-reduced-motion: reduce)'), gaze = new Gaze(), known = new Set<string>();
  try { for (const s of (localStorage.getItem('praga-historie') ?? '').split(',')) if (s) known.add(s); } catch { /* jw. */ }
  const guide = new Guide(STORIES, known), target = (s: Story): Target => [s.look[0], s.look[1], terrain.heightAt(...s.look) + s.up], guest = () => ({ x: player.x, z: player.z, speed: player.speed, bike: !!bike, aboard: voyage.active || tram.active });
  const route = new Route(ROUTE.stops), stroll = () => { if (route.goal) auto.to(player, route.goal.at); else auto.start(player); };
  const read = (s: Story) => { try { localStorage.setItem('praga-historie', [...known].join()); } catch { /* jw. */ } if (!calm.matches && player.speed < 2 && !bike) gaze.to(player, target(s)); tale.show(null, s, whereIs(player, target(s))); };
  const tell = () => {
    const had = guide.card, s = guide.toggle();
    if (s) { if (auto.active) { auto.stop(); onward = true; } read(s); return; }
    if (had && onward) { onward = false; stroll(); }
    tale.show(guide.offer, null, null);
  };
  // Trasa: gość dochodzi sam, na przystanku otwiera się karta, a `T` prowadzi dalej.
  const goRoute = () => { quitMetro(); if (Math.hypot(player.x - ROUTE.from[0], player.z - ROUTE.from[1]) > 260) teleport({ ...PLACES[0], at: ROUTE.from }); else { sitting.abandon(); people.reserved = null; voyage.abandon(); tram.abandon(); showMenu(false); lock(); } guide.card = null; route.begin(); stroll(); };
  const tale = new Tale($('tale'), $('voice'), () => { tell(); canvas.focus(); });
  // Orloj: przy otwartej historii `E` przewija niebo do pełnej godziny i zaczyna się przedstawienie.
  let waiting = false; const canWait = () => guide.card?.id === 'orloj' && !waiting && !orloj.hour.active;
  const waitHour = () => { waiting = true; guide.card = null; const h = nextShow(clock.hour); clock.to(h); remember(h); if (!calm.matches) gaze.to(player, [693.1, -21.7, orloj.object.position.y + 12.4]); };
  const goStory = (s: Story) => { teleport({ name: s.cs, pl: s.pl, at: s.at, r: s.r, look: s.look }, world.groundAt(s.at[0], s.at[1], 1e9)); guide.card = null; guide.update(0.1, guest()); if (guide.near) tell(); };
  const showStrip = (v: boolean) => { strip.classList.toggle('off', !v); };
  const panel = new Menu({
    weathers: Object.keys(WEATHERS), weather: () => weather, setWeather: (w) => setWeather(w as Weather), cover: () => air.now.cover,
    times: TIMES, hour: () => clock.hour, scrub: (h) => { clock.set(h); nudged = 0.6; remember(h); }, sweepTo: (h) => { clock.to(h); remember(h); }, flowing: () => clock.flowing, setFlowing: (v) => { clock.flowing = v; remember(clock.hour); }, pragueHour: () => { const p = pragueTime(); return p.h + p.m / 60; },
    muted: () => sound.muted, toggleSound: () => sound.toggle(), cars: () => cars.traffic.on, setCars: (v) => { cars.traffic.on = v; try { localStorage.setItem('praga-auta', v ? 'tak' : 'nie'); } catch { /* jw. */ } }, qualities: { niska: 'niski', średnia: 'średni', wysoka: 'wysoki' }, quality: () => quality, setQuality: (q) => setQuality(q as Quality),
    here: () => { if (metro.active) { const e = metro.above(player); return { x: e.x, z: e.z, name: e.station, pl: 'Stacja metra' }; } return { x: player.x, z: player.z, ...(finder.at(player.x, player.z) ?? { name: 'Praha', pl: '' }) }; }, go: (p) => teleport(p), stories: STORIES, known: (id) => known.has(id), goStory, resume: () => { showMenu(false); lock(); }, route: { name: ROUTE.name, stops: ROUTE.stops, active: () => route.active, toggle: () => { if (route.active) { route.end(); auto.stop(); panel.fill(); } else goRoute(); } }, auto: () => { quitMetro(); route.end(); sitting.abandon(); people.reserved = null; auto.start(player); showMenu(false); lock(); }, city: map.map, cityBox: map.box,
  }, strip, menu);
  new ResizeObserver(() => document.body.style.setProperty('--strip', `${strip.offsetHeight}px`)).observe(strip);

  keys.listen(window);
  addEventListener('blur', () => { drag = false; touch.clear(); });
  let drag = false, locked = false;
  const look = (dx: number, dy: number) => { if (dx || dy) gaze.cancel(); const k = 0.0021 * (cam.fov / 64); player.yaw -= dx * k; player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch - dy * k)); };
  canvas.addEventListener('pointerdown', (e) => { byTouch = e.pointerType === 'touch'; document.body.classList.toggle('touch', byTouch); if (!playing) return; if (!menu.hidden) showMenu(false); if (byTouch) { canvas.setPointerCapture(e.pointerId); touch.down(e.pointerId, e.clientX, e.clientY, innerWidth, innerHeight); return; } drag = true; lock(); });
  for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, (e) => touch.up(e.pointerId));
  // Podpowiedź i przyciski robią to samo co klawisze.
  const tap = (code: string) => { dispatchEvent(new KeyboardEvent('keydown', { code })); dispatchEvent(new KeyboardEvent('keyup', { code })); };
  prompt.addEventListener('click', () => { const k = prompt.querySelector('kbd')?.textContent; if (k) tap(`Key${k}`); }); $('open').addEventListener('click', () => showMenu(true));
  addEventListener('pointerup', () => { drag = false; });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { const d = playing ? touch.move(e.pointerId, e.clientX, e.clientY) : null; if (d) look(d[0] * 2, d[1] * 2); return; } if (playing && (locked || drag || (menu.hidden && e.pointerType === 'mouse'))) look(e.movementX, e.movementY); });
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (was && !locked && playing && document.hasFocus()) showMenu(true); });
  addEventListener('wheel', (e) => { if (playing && menu.hidden) { cam.fov = Math.max(28, Math.min(74, cam.fov + e.deltaY * 0.02)); cam.updateProjectionMatrix(); } }, { passive: true });
  document.addEventListener('visibilitychange', () => sound.pause(document.hidden));
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && panel.closePlate()) return;
    if (!playing || e.repeat || e.metaKey || e.ctrlKey) return;
    if (e.code === 'Escape') { const open = menu.hidden === true; showMenu(open); if (!open) lock(); return; }
    if (!menu.hidden) return;
    if (/^(Key[WASD]|Arrow)/.test(e.code)) { auto.stop(); auto.lost = false; onward = false; gaze.cancel(); if (e.code.startsWith('Arrow')) e.preventDefault(); }
    if (changing) return;
    if (metro.active) {
      if (e.code === 'KeyE') { if (metro.ride.active) metro.ride.leave(player, total); else if (metro.ride.near(player, total)) metro.ride.board(player, total); else if (metro.atExit(player)) ascend(); }
      if (e.code === 'KeyM') sound.toggle(); if (e.code === 'KeyP') photo = true; return;
    }
    if (e.code === 'KeyE' && !bike && !voyage.active && !tram.active && !sitting.active && metro.near(player)) { descend(metro.near(player)!); return; }
    if (e.code === 'KeyE' && canWait()) { waitHour(); return; }
    if (e.code === 'KeyE') { const chair = nearSeat(); if (sitting.active) sitting.stand(); else if (tram.active) tram.leave(player); else if (!bike && !voyage.active && tram.near(player)) { auto.stop(); auto.lost = false; tram.board(player, tram.near(player)!); sound.chime(); } else if (voyage.active) voyage.leave(total); else if (!bike && voyage.canBoard(player, total)) { auto.stop(); voyage.board(player, total); } else if (bike) dismount(); else { const b = nearBike(); if (b) mount(b); else if (chair) { auto.stop(); auto.lost = false; people.reserved = chair; sitting.sit(player, chair); sound.cup(); } } }
    if (/^(Key[WASD]|Arrow)/.test(e.code) && sitting.settled) sitting.stand();
    if (e.code === 'KeyT' && !voyage.active && !sitting.active && !tram.active) { if (auto.active) auto.stop(); else { guide.card = null; onward = false; gaze.cancel(); stroll(); } }
    if (e.code === 'KeyH') tell();
    if (e.code === 'KeyC') behind = !behind;
    if (e.code === 'KeyM') sound.toggle();
    if (e.code === 'KeyB' && bike) sound.bicycleBell();
    if (e.code === 'KeyP') photo = true;
  });
  const begin = (onBike: boolean) => {
    playing = true; sound.start(); $('start').classList.add('gone'); $('start').inert = true; $('hud').classList.remove('off'); panel.closePlate(false); showStrip(false); canvas.focus(); lock();
    if (onBike) { const b = [...props.bikes].sort((a, c) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(c.x - player.x, c.z - player.z))[0]; if (b) { const yaw = player.yaw; mount(b); player.yaw = player.heading = yaw; } }
  };
  const minutes = (s: number) => (s < 8 ? 'za chwilę' : `za ${s < 60 ? `${Math.ceil(s / 5) * 5} s` : `${Math.floor(s / 60)} min ${Math.floor((s % 60) / 5) * 5} s`}`);
  /** Podpowiedź przy przystani i na pokładzie; w trakcie rejsu ekran zostaje pusty. */
  const boatHint = (): string | null => {
    if (voyage.active) {
      const at = voyage.canLeave(total), b = voyage.boat(total); if (!voyage.sailing || !b) return null;
      if (at) return `<kbd>E</kbd>Wysiadam: ${at.name}`;
      return !b.stop && b.left < 14 ? `Dopływamy: ${b.next.name}` : null;
    }
    if (voyage.canBoard(player, total)) return '<kbd>E</kbd>Wsiadam na statek';
    const w = voyage.wait(player, total); return w ? `Statek przypłynie ${minutes(w.seconds)}` : null;
  };
  /** Podpowiedzi przy przystanku i w wagonie. */
  const html = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let rideFor = 0, calling = '';
  const tramHint = (): string | null => {
    const t = tram.tram;
    if (t) {
      const next = tram.next(); if (t.at) { rideFor = 0; return tram.canLeave() ? `<kbd>E</kbd>Wysiadam: ${html(t.at.n)}${next ? '' : ' (ostatni przystanek w tej części miasta)'}` : null; }
      if (next && next.n !== calling) { calling = next.n; rideFor = 0; } rideFor += 0.066; return next && (rideFor < 6 || next.s - t.s < 70) ? `${next.s - t.s < 70 ? 'Dojeżdżamy' : 'Następny przystanek'}: ${html(next.n)}` : null;
    }
    const q = tram.near(player); if (q) return `<kbd>E</kbd>Wsiadam: ${q instanceof BusCar ? 'autobus' : 'linia'} ${q.line.ref}, kierunek ${html(q.line.to)}`;
    const a = trams.soon(player), b = buses.stops.soon(player), s = a && b ? (a.seconds < b.seconds ? a : b) : a ?? b; return s && s.seconds < 240 ? `${s === b ? 'Autobus' : 'Linia'} ${s.ref}, ${html(s.to)}: ${minutes(s.seconds)}` : null;
  };
  people.avoid = (x, z) => { const a = trams.avoid(x, z), b = cars.avoid(x, z); return a && b ? (a.d < b.d ? a : b) : a ?? b; };
  trams.ring = (d) => sound.tramBell(d);

  const now24 = () => { const m = Math.floor(clock.hour * 60 + 1e-6) % 1440; return { h: Math.floor(m / 60), m: m % 60, s: 0 }; }, away = (x: number, z: number) => people.hidden(seenBy, x, z);
  const seenBy: View = { x: 0, z: 0, dx: 0, dz: -1, cos: 0 };
  const eye = new THREE.Vector3(), me: Pose = { who: crowd.people.findIndex((p) => p.name === 'Male_Adult_04'), x: 0, y: 0, z: 0, yaw: 0, clip: 'idle', frame: 0, scale: 1, shade: 0.6 };
  let dry = air.now.rain < 0.5, last = performance.now(), slow = 0, fast = 0, mapT = 0, clockT = 0, panelT = 0, frames = 0;
  const metroHint = (): string | null => {
    const r = metro.ride, q = r.train(total); if (q) { const next = r.next(total); return q.at ? (r.canLeave(total) ? `<kbd>E</kbd>Wysiadam: ${q.at.name}` : null) : next && Math.abs(q.x - next.x) < 200 ? `Dojeżdżamy: ${next.name}` : null; }
    const t = r.near(player, total); if (t) return `<kbd>E</kbd>Wsiadam: linia A, kierunek ${t.dir < 0 ? 'Nemocnice Motol' : 'Depo Hostivař'}`;
    if (metro.atExit(player)) return '<kbd>E</kbd>Wychodzę na ulicę'; if (Math.abs(player.z) < 5.2) return null;
    // Z drugiej strony peronu pociągi odjeżdżają poza tę część miasta.
    const s = stationAt(player.x), dir = player.z < 0 ? -1 : 1, away = dir === (s.x === 0 ? 1 : -1), w = waitFor(s, dir, total); return away ? `Ten pociąg wyjeżdża z tej części miasta. ${s.x === 0 ? 'Na Malostranską' : 'Na Staroměstską'} jedzie z drugiej strony peronu` : w > 1 ? `Pociąg ${s.x === 0 ? 'na Malostranską' : 'na Staroměstską'}: ${minutes(w)}` : null;
  };
  /** Klatka pod ziemią: rysuje tylko metro, miasto stoi. */
  const underground = (dt: number) => {
    const p = player, riding = metro.ride.active; bob = p.travelled * (Math.PI / 0.72); SURFACE.uGlow.value = 1; LAMPLIGHT.uLamps.value = 0;
    eye.set(p.x, p.y + 1.68 + (riding ? Math.sin(total * 11) * 0.002 * ((metro.ride.train(total)?.v ?? 0) / 16) : Math.abs(Math.sin(bob)) * Math.min(1, p.speed / 1.5) * 0.017), p.z); cam.position.copy(eye); cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); cam.updateMatrixWorld();
    Object.assign(seenBy, { x: eye.x, z: eye.z, dx: -Math.sin(p.yaw), dz: -Math.cos(p.yaw), cos: Math.abs(p.pitch) > 0.4 ? -1 : Math.cos(Math.min(3, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.21)) });
    metro.update(dt, total, seenBy); const cue = metro.cue(total, p); if (cue) sound.metro(cue);
    if ((clockT -= dt) < 0) { clockT = 1; $('clock').textContent = clockText(clock.hour); }
    if (!menu.hidden && (panelT -= dt) < 0) { panelT = 0.2; panel.refresh(); }
    if ((mapT -= dt) < 0) { mapT = 0.066; say(changing ? null : metroHint()); sound.update({ crowd: 0, night: 0, river: 0, trees: 0, tram: Infinity, car: Infinity, busker: Infinity, rain: 0, snow: 0, moving: riding ? 0 : p.speed, bike: false, travelled: p.travelled, metro: metro.noise(total, p) }); }
    const here = stationAt(p.x); if ((placeT -= dt) < 0) { placeT = 0.6; if (here.name !== shownPlace && Math.abs(p.x - here.x) < 120) { shownPlace = here.name; place.children[0].textContent = here.name; place.children[1].textContent = 'Metro, linia A'; place.style.opacity = '1'; placeT = 4.5; } else place.style.opacity = '0'; }
    renderer.info.reset(); cellar!.render(total, dt); if (photo) { photo = false; savePhoto(canvas); }
  };
  const frame = (now: number) => {
    const dt = Math.min(0.25, (now - last) / 1000); last = now; total += dt; frames++;
    // Słońce i cienie suną co klatkę. Światło otoczenia jest drogie: co 0,3 s przy zmianie, co 10 s przy płynącym czasie.
    const was = clock.hour, swept = clock.sweeping, turning = air.step(dt); clock.step(dt); const quick = turning || clock.sweeping || nudged > 0; nudged -= dt;
    if (quick || clock.hour !== was) { if (quick) lightT = Math.min(lightT, 0.3); const due = (lightT -= dt) < 0; if (due) lightT = 10; showWeather(due || (turning && air.done) || (swept && !clock.sweeping)); } else sky.drift(total);
    fall.update(dt, total, air.now.rain, air.now.flakes);
    if (playing) {
      const thumb = touch.intent(); knob.hidden = !touch.stick; if (touch.stick) { const q = touch.stick, dx = q.x - q.x0, dy = q.y - q.y0, k = Math.min(1, 56 / (Math.hypot(dx, dy) || 1)); knob.style.transform = `translate(${q.x0}px, ${q.y0}px)`; (knob.firstElementChild as HTMLElement).style.transform = `translate(${dx * k}px, ${dy * k}px)`; }
      if (thumb && (thumb.forward || thumb.side)) { taught = 9; if (auto.active) { auto.stop(); auto.lost = false; onward = false; } gaze.cancel(); if (sitting.settled) sitting.stand(); } else if (byTouch) taught += dt;
      const f = (keys.down('KeyW', 'ArrowUp') ? 1 : 0) - (keys.down('KeyS', 'ArrowDown') ? 1 : 0), s = (keys.down('KeyD', 'ArrowRight') ? 1 : 0) - (keys.down('KeyA', 'ArrowLeft') ? 1 : 0), i = menu.hidden === false ? { forward: 0, side: 0, fast: false } : changing ? { forward: 0, side: 0, fast: false } : auto.active ? auto.steer(player, dt) : thumb ?? { forward: f, side: s, fast: keys.down('ShiftLeft', 'ShiftRight') };
      if (auto.arrived) { auto.arrived = false; const s = route.arrive(); if (s) read(guide.open(s)); }
      if (metro.active) metro.walk(dt, total, i, player); else if (sitting.active) { sitting.update(dt, player, 1.68); if (!sitting.active) people.reserved = null; } else if (tram.active) tram.update(dt, i, player); else if (voyage.active) voyage.update(dt, total, i, player); else player.update(dt, i); steering += (-i.side * 0.35 / (1 + player.speed * 0.4) - steering) * (1 - Math.exp(-dt * 7));
      if (bike && auto.active) player.yaw += Math.atan2(Math.sin(player.heading - player.yaw), Math.cos(player.heading - player.yaw)) * (1 - Math.exp(-dt * 1.5));
      if (menu.hidden) gaze.step(dt, player);
    } else player.yaw += Math.sin(total * 0.12) * dt * 0.018;
    if (metro.active && cellar) { underground(dt); adapt(dt); return; }
    const p = player, riding = p.mode === 'bike', want = air.now.rain < 0.5 && life.walkers > 0.35; if (dry !== want && people.hidden(seenBy, spot[0], spot[1])) dry = want;
    const extra: Pose[] = [...cruise.update(dt, total), ...trams.update(dt, clock.hour, p, eye, cars.traffic.obstacles())]; cars.update(dt, clock.hour, seenBy, [{ x: p.x, z: p.z }, ...people.onFoot()], trams.traffic.sweeps()); extra.push(...buses.update(dt, eye)); if (!voyage.active && !tram.active && !sitting.active) cars.push(player, world, player.y); transit.update(eye.x, eye.z); if (dry) extra.push(busker); box.visible = dry;
    if (riding) ride.update(p.x, p.y, p.z, p.heading, p.lean, p.travelled, steering);
    // Jedno prawdziwe światło wędruje: lampion na najbliższym statku albo lampka roweru.
    lantern.intensity = 0;
    if (scenery.lamps > 0.01) {
      let best = 70; for (const b of cruise.line.boats(total)) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < best) { best = d; lantern.position.set(b.x, 2.5, b.z); lantern.intensity = 9 * scenery.lamps; } }
      if (riding) { lantern.position.set(p.x - Math.sin(p.heading) * 1.6, p.y + 1, p.z - Math.cos(p.heading) * 1.6); lantern.intensity = 4 * scenery.lamps; }
    }
    bob = p.travelled * (Math.PI / 0.72);
    const amp = riding ? 0 : Math.min(1, p.speed / 1.5) * 0.017, fx = -Math.sin(p.heading), fz = -Math.cos(p.heading);
    if (behind && !voyage.active && !tram.active) {
      const c = Math.cos(p.pitch), dx = Math.sin(p.yaw) * c, dz = Math.cos(p.yaw) * c, top = p.y + 1.65; let d = 0.4; const goal = riding ? 4.4 : 3.3;
      while (d < goal && !world.blocked(p.x + dx * (d + 0.35), p.z + dz * (d + 0.35), p.y + 0.6) ) d += 0.12;
      eye.set(p.x + dx * d + Math.cos(p.yaw) * 0.35, Math.max(world.groundAt(p.x + dx * d, p.z + dz * d, p.y + 0.5) + 0.35, top - Math.sin(p.pitch) * d), p.z + dz * d - Math.sin(p.yaw) * 0.35);
      Object.assign(me, { x: p.x, y: p.y, z: p.z, yaw: sitting.seat ? sitting.seat.yaw : p.heading + Math.PI, lean: riding ? -p.lean : 0, clip: sitting.active ? 'sit' : riding ? 'ride' : p.speed > 0.15 ? 'walk' : 'idle', frame: riding ? RidingBike.turn(p.travelled) * crowd.people[me.who].clips.ride[1] : p.speed > 0.15 ? (p.travelled / crowd.pace(me.who, 'walk')) * 30 : total * 3 }); extra.push(me);
    } else eye.set(p.x - fx * (riding ? 0.28 : 0), p.y + (sitting.active ? sitting.eye : 1.68) + Math.abs(Math.sin(bob)) * amp, p.z - fz * (riding ? 0.28 : 0));
    cam.position.copy(eye); cam.rotation.set(p.pitch, p.yaw, riding && !behind ? p.lean * 0.45 : 0, 'YXZ'); cam.updateMatrixWorld();

    // Zapas 12 stopni ponad kadr, żeby nic nie wyskakiwało na brzegach.
    Object.assign(seenBy, { x: eye.x, z: eye.z, dx: -Math.sin(p.yaw), dz: -Math.cos(p.yaw), cos: Math.abs(p.pitch) > 0.7 ? -1 : Math.cos(Math.min(3, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + 0.21)) });
    busker.frame += dt * 9; busker.yaw += Math.sin(total * 1.7) * dt * 0.05; accordion.set(busker.frame); accordion.object.rotation.y = busker.yaw;
    // Widzowie schodzą się minutę przed pokazem i zostają do ostatniego uderzenia dzwonu.
    const soon = Math.floor(clock.hour) + 1; people.gather = orloj.hour.active || waiting || (clock.flowing && !clock.sweeping && nudged <= 0 && playsWhenFlowing(soon) && soon - clock.hour < 0.6) ? ORLOJ : null;
    people.update(dt, seenBy, p, extra); river.update(dt, life.walkers > 0.5 && scenery.lamps < 0.5, away); pigeons.update(dt, p, scenery.lamps < 0.6, away); if (pigeons.scared) sound.flutter();
    props.update(seenBy); buildings.update(eye, 130); water.update(total); trees.update(total, eye);
    // Pełna godzina: na prośbę gościa albo gdy doba płynie, co trzecia.
    if (waiting && !clock.sweeping) { waiting = false; clockT = 0; orloj.hour.start(Math.floor(clock.hour + 1e-6)); } else if (!quick && !swept && clock.flowing && Math.floor(clock.hour) !== Math.floor(was) && playsWhenFlowing(Math.floor(clock.hour))) orloj.hour.start(Math.floor(clock.hour));
    if (orloj.hour.active && (nudged > 0 || clock.sweeping)) orloj.hour.stop();
    for (const cue of orloj.play(dt)) sound.orloj(cue, Math.hypot(p.x - 693, p.z + 22));
    if ((clockT -= dt) < 0) { clockT = 1; orloj.update(now24()); details.update(now24()); $('clock').textContent = clockText(clock.hour); }
    if ((!playing || !menu.hidden) && (panelT -= dt) < 0) { panelT = 0.2; panel.refresh(); }
    if (playing && (mapT -= dt) < 0) {
      mapT = 0.066; if (menu.hidden) { guide.update(0.066, guest()); if (!guide.card) onward = false; tale.show(guide.offer, guide.card, guide.card ? whereIs(player, target(guide.card)) : null); } map.draw(p.x, p.z, p.yaw, props.bikes);
      const b = riding || voyage.active || sitting.active || tram.active ? null : nearBike(), chair = b || p.speed > 2.4 ? null : nearSeat(), sea = riding || sitting.active ? null : tram.active ? tramHint() : boatHint() ?? (voyage.active || auto.active ? null : tramHint()); if (sitting.settled) satFor += 0.066; else satFor = 0;
      if (byTouch && taught < 8 && !auto.active) say('Lewy kciuk chodzi, prawy się rozgląda'); else say(!riding && !sitting.active && !tram.active && !voyage.active && !auto.active && metro.near(p) ? `<kbd>E</kbd>Schodzę do metra: ${metro.near(p)!.station}` : canWait() && !riding ? `<kbd>E</kbd>Czekam do ${nextShow(clock.hour)}:00, zegar zagra` : waiting ? null : sitting.active ? (sitting.settled && satFor < 5 ? '<kbd>E</kbd>Wstaję' : null) : sea ?? (b ? '<kbd>E</kbd>Wsiadam na rower' : riding && p.speed < 0.6 && !auto.active ? '<kbd>E</kbd>Zsiadam' : auto.active && total % 40 < 5 ? 'Dowolny kierunek przejmuje sterowanie' : route.goal && !auto.active && !auto.lost && (p.speed < 0.3 || total % 40 < 5) ? `<kbd>T</kbd>Idziemy dalej: ${html(route.goal.pl)}` : chair && !auto.active ? `<kbd>E</kbd>${chair.place ? `Siadam: ${html(chair.place)}` : 'Siadam na ławce'}` : auto.lost ? 'Stąd nie ma drogi na spacer. <kbd>Esc</kbd>Wybierz miejsce' : null));
      const river_ = voyage.active ? 1 : Math.max(0, 1 - Math.abs(p.x - 40) / 190) * (p.z > -560 ? 1 : 0), rynek = Math.max(0, 1 - Math.hypot(p.x - 745, p.z + 50) / 130), most = charles.contains(p.x, p.z) ? 0.6 : 0;
      sound.update({ crowd: Math.max(0.15, rynek, most) * air.now.walkers * (0.12 + 0.88 * life.walkers), night: scenery.lamps, river: river_, trees: Math.max(0.15, 1 - Math.hypot(p.x + 200, p.z - 60) / 160), tram: trams.nearest, car: cars.nearest, busker: dry ? Math.hypot(p.x - spot[0], p.z - spot[1]) : Infinity, rain: air.now.rain, snow: air.now.snow, moving: p.speed, bike: riding, travelled: p.travelled });
    }
    if (playing && (placeT -= dt) < 0) { placeT = 0.6; const q = finder.at(p.x, p.z); if (q && q.name !== shownPlace) { shownPlace = q.name; place.children[0].textContent = q.name; place.children[1].textContent = q.pl; place.style.opacity = '1'; placeT = 4.5; } else place.style.opacity = '0'; }
    // Co drugą klatkę wystarcza, chyba że widać własną postać w ruchu: wtedy cień odstawałby od kół.
    renderer.shadowMap.needsUpdate = (frames % 2 === 0 || voyage.active || tram.active || (behind && p.speed > 0.3)) && scenery.sun > 0; water.reflect(eye.y < 40 && eye.x > -420 && eye.x < 440, [cruise.wakes, props.object, crowd.object, pigeons.object, fall.object, people.umbrellas.mesh]);
    renderer.info.reset(); post.render(total, dt);
    if (photo) { photo = false; savePhoto(canvas); }
    adapt(dt);
  };
  // Rozdzielczość dopasowuje się do karty graficznej, żeby ruch był płynny.
  const adapt = (dt: number) => {
    if (total > 4 && !document.hidden) { if (dt > 1 / 42) { slow += dt; fast = 0; } else { slow = Math.max(0, slow - dt * 0.5); fast += dt; } const ratio = sharpness(); if (slow > 1.5 && ratio * scale > 0.8 && !pinned) { scale *= 0.87; slow = fast = 0; resize(); } else if (fast > 20 && scale < 1 && !pinned) { scale = Math.min(1, scale * 1.12); fast = 0; resize(); } }
  };
  renderer.setAnimationLoop(frame);
  // Sterownik potrafi zabrać stronie kartę graficzną; zamiast zamrożonego obrazu gość widzi, co zrobić.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); renderer.setAnimationLoop(null); playing = false; keys.clear(); sound.pause(true); document.exitPointerLock?.();
    const p = document.createElement('div'), t = document.createElement('p'), b = document.createElement('button'); p.className = 'lost'; p.setAttribute('role', 'alertdialog'); p.setAttribute('aria-label', 'Grafika 3D przestała działać');
    t.className = 'plate white error'; t.textContent = 'Karta graficzna przerwała rysowanie miasta. Pogoda, pora dnia i przeczytane historie są zapisane. Jeśli to się powtarza, wybierz niższą jakość obrazu.'; b.type = 'button'; b.className = 'plate blue'; b.textContent = 'Wczytaj miasto ponownie'; b.onclick = () => location.reload();
    p.append(t, b); document.body.append(p); b.focus();
  });
  const go = (t: string, bikeStart: boolean) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'plate blue'; b.textContent = t; b.onclick = () => begin(bikeStart); return b; };
  $('actions').replaceChildren(go('Idę pieszo', false), go('Biorę rower', true)); $('actions').querySelector('button')?.focus();
  if (import.meta.env.DEV) Object.assign(window, { P: { metro, descend, orloj, waitHour, guide, route, goRoute, tell, goStory, crowd, setWeather, sitting, tram, transit, clock, scenery: () => scenery, air, scene, cam, renderer, player, world, graph, props, auto, people, trams, cars, buses, river, cruise, time: () => total, post: () => post, sky, scale: () => scale, pin(v: number) { pinned = true; scale = v; resize(); }, fps: () => frames, begin, behind: (v: boolean) => { behind = v; }, go(x: number, z: number, yaw: number, pitch = 0, y?: number) { [x, z] = world.freeSpot(x, z, y ?? world.groundAt(x, z, -1e9), 0.35); player.x = x; player.z = z; player.y = world.groundAt(x, z, y ?? -1e9); player.yaw = player.heading = yaw; player.pitch = pitch; } } });
}
main().catch(fail);
