// Pobiera do .cache/assets skany materiałów, niebo i modele (Poly Haven, CC0) oraz postacie (Microsoft Rocketbox, MIT).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const OUT = new URL('../.cache/assets/', import.meta.url).pathname;
const UA = { 'User-Agent': 'static-asset-fetch/1.0' };
export const TEXTURES = ['clay_roof_tiles_03', 'patterned_cobblestone', 'cobblestone_floor_08', 'cobblestone_03', 'large_sandstone_blocks_01', 'sandstone_blocks_08', 'roof_slates_02', 'plastered_wall', 'leafy_grass', 'grey_plaster', 'bark_brown_02'];
const MODELS = ['street_lamp_01', 'street_lamp_02', 'outdoor_table_chair_set_01', 'gothic_statue', 'modular_street_seating', 'potted_plant_04', 'planter_pot_clay'];
/** Z ciężkich drzew bierzemy tylko fotografie gałązek i kory. */
const TWIGS = ['tree_small_02', 'island_tree_01', 'jacaranda_tree'];
const HDRI = 'kloofendal_48d_partly_cloudy_puresky';
export const AVATARS = (process.env.AVATARS ?? 'Female_Adult_01,Female_Adult_03,Female_Adult_05,Female_Adult_08,Female_Adult_09,Female_Adult_14,Female_Adult_17,Male_Adult_01,Male_Adult_03,Male_Adult_04,Male_Adult_06,Male_Adult_08,Male_Adult_12,Male_Adult_14,Male_Adult_16,Female_Child_01,Male_Child_01,Female_Adult_02,Female_Adult_04,Female_Adult_06,Female_Adult_07,Female_Adult_11,Female_Adult_13,Female_Adult_15,Female_Party_02,Male_Adult_02,Male_Adult_05,Male_Adult_07,Male_Adult_09,Male_Adult_10,Male_Adult_11,Male_Adult_13,Male_Adult_17,Male_Adult_20,Female_Child_02,Male_Child_02,Business_Female_02,Business_Female_03,Business_Male_07').split(',').filter(Boolean);
const RB = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/';

interface F { url: string; include?: Record<string, { url: string }> }
const jobs: [string, string][] = [];
const files = async (n: string) => (await (await fetch(`https://api.polyhaven.com/files/${n}`, { headers: UA })).json());
await Promise.all([
  ...TEXTURES.map(async (n) => { const f = await files(n); for (const k of ['Diffuse', 'nor_gl', 'arm']) jobs.push([f[k]['2k'].jpg.url, `tex/${n}/${k}.jpg`]); }),
  ...MODELS.map(async (n) => { const f: F = (await files(n)).gltf['1k'].gltf; jobs.push([f.url, `models/${n}/${n}.gltf`]); for (const [p, q] of Object.entries(f.include!)) jobs.push([q.url, `models/${n}/${p}`]); }),
  ...TWIGS.map(async (n) => { const f: F = (await files(n)).gltf['1k'].gltf; for (const [p, q] of Object.entries(f.include!)) if (!p.endsWith('.bin')) jobs.push([q.url, `twigs/${n}/${p}`]); }),
  (async () => { const f = await files(HDRI); jobs.push([f.hdri['4k'].hdr.url, 'sky.hdr']); if (f.tonemapped) jobs.push([f.tonemapped.url, 'sky.jpg']); })(),
]);
for (const a of AVATARS) {
  const dir = /Child/.test(a) ? 'Children' : /^(Male|Female)/.test(a) ? 'Adults' : 'Professions';
  const list = await (await fetch(`https://api.github.com/repos/microsoft/Microsoft-Rocketbox/contents/Assets/Avatars/${dir}/${a}/Textures`, { headers: UA })).json() as { name: string; download_url: string }[];
  jobs.push([`${RB}Avatars/${dir}/${a}/Export/${a}.fbx`, `people/${a}/${a}.fbx`]);
  for (const t of list) if (/(body|head|opacity)_color\.tga$/.test(t.name)) jobs.push([t.download_url, `people/${a}/${t.name}`]);
}
/** Klipy ruchu: chody ze śladem w ziemi (xy), reszta w miejscu. */
const WALKS = ['walk_neutral_01', 'walk_neutral_02', 'walk_neutral_03', 'walk_stroll_01', 'walk_stroll_02', 'walk_cool_01', 'walk_cool_02', 'walk_fast_01', 'walk_slow_01', 'walk_slow_02'];
const STILLS = ['idle_neutral_01', 'idle_look_around_01', 'idle_look_around_02', 'idle_waiting_01', 'idle_touch_hair_01', 'sit_chair_breathe_01', 'sit_chair_idle_look_around', 'sit_chair_gestic_thoughtful', 'gestic_talk_neutral_01', 'gestic_talk_relaxed_01', 'gestic_talk_excited_01', 'gestic_laugh_low', 'cell_phone_talk_01', 'cell_phone_textmessage', 'drink_drinking', 'wave_01', 'crouch_in', 'crouch_gestic', 'crouch_out'];
if (AVATARS.length) for (const g of ['m', 'f']) for (const c of [...WALKS, ...STILLS]) jobs.push([`${RB}Animations/all_animations_max_motextr_${c.startsWith('walk') || (g === 'm' && /crouch_(in|out)/.test(c)) ? 'xy' : 'static'}/${g}_${c}.max.fbx`, `people/anim/${g}_${c}.fbx`]);

let bytes = 0;
const work = jobs.filter(([, p]) => !existsSync(OUT + p));
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let j = work.pop(); j; j = work.pop()) {
    const r = await fetch(j[0], { headers: UA });
    if (!r.ok) { console.log('brak', r.status, j[0]); continue; }
    const b = Buffer.from(await r.arrayBuffer());
    mkdirSync(dirname(OUT + j[1]), { recursive: true }); writeFileSync(OUT + j[1], b); bytes += b.length;
  }
}));
console.log('pobrano', (bytes / 1e6).toFixed(0), 'MB');
