import * as THREE from 'three';
import { LAYERS } from './textures.ts';
import { SURFACE } from './wetness.ts';
import type { Surface, TextureSet } from './textures.ts';

export interface Materials {
  facade: THREE.MeshStandardMaterial;
  tiles: THREE.MeshStandardMaterial;
  slate: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  ground: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
}

/** Normalna z mapy w układzie wyznaczonym przez wektor „w górę połaci”, bez tangentów w geometrii. */
const BUMP = /* glsl */ `
vec3 applyBump(vec3 N, vec3 p, vec2 uv, vec2 nm, float k) {
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1);
  vec3 T = a * du1.x + b * du2.x, B = a * du1.y + b * du2.y;
  float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  vec2 t = (nm * 2.0 - 1.0) * k;
  return normalize(T * m * t.x + B * m * t.y + N);
}`;

interface SurfaceOptions { size: number; bump: number; dirt: number; gain?: number; mix?: boolean; own?: number }
/** size: bok skanu w metrach; gain: rozjaśnienie; mix: łamanie powtórzeń; own: ile koloru zostaje ze skanu. */
function surfaceMat(s: Surface, noise: THREE.Texture, o: SurfaceOptions): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uMap: { value: s.map }, uDat: { value: s.data }, uNoise: { value: noise } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSuv; varying vec3 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvSuv = uv * ${(1 / o.size).toFixed(4)};`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vSuv; varying vec3 vWp; uniform sampler2D uMap, uDat, uNoise;${BUMP}`)
      .replace('#include <map_fragment>', `vec3 big = texture2D(uNoise, vWp.xz * 0.011 + vWp.y * 0.017).rgb;
        float mk = ${o.mix === false ? '0.0' : 'smoothstep(0.42, 0.58, texture2D(uNoise, vSuv * 0.23).g)'};
        vec2 su = vSuv, sv = vSuv + vec2(0.5, 0.25);
        vec4 dat = mix(texture2D(uDat, su), texture2D(uDat, sv), mk);
        vec3 scan = mix(texture2D(uMap, su).rgb, texture2D(uMap, sv).rgb, mk) * ${(o.gain ?? 1).toFixed(2)};
        scan = mix(vec3(dot(scan, vec3(0.3, 0.59, 0.11))) * 1.5, scan, ${(o.own ?? 1).toFixed(2)});
        diffuseColor.rgb *= scan * mix(1.0, 0.5 + big.r, ${o.dirt.toFixed(2)});`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(dat.b, 0.3, 1.0);')
      .replace('#include <normal_fragment_maps>', `normal = applyBump(normal, -vViewPosition, vSuv, dat.rg, ${o.bump.toFixed(2)});`);
  };
  m.customProgramCacheKey = () => `surface${JSON.stringify(o)}`;
  return m;
}

export function createMaterials(t: TextureSet, sun: THREE.Vector3): Materials {
  const facade = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  facade.onBeforeCompile = (sh) => {
    sh.uniforms.uLit = SURFACE.uLit; Object.assign(sh.uniforms, { uAlb: { value: t.facadeAlbedo }, uDat: { value: t.facadeData }, uNoise: { value: t.noise }, uRect: { value: t.facadeRects }, uArch: { value: t.facadeArch }, uSun: { value: sun }, pA: { value: t.plaster.map }, pD: { value: t.plaster.data }, gA: { value: t.grime.map }, stA: { value: t.stone.map }, stD: { value: t.stone.data }, asA: { value: t.ashlar.map }, asD: { value: t.ashlar.data } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aInfo; varying vec2 vF; flat varying vec4 vInfo; varying vec3 vWp; varying vec3 vWn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = uv; vInfo = aInfo; vWn = normal;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec2 vF; flat varying vec4 vInfo; varying vec3 vWp; varying vec3 vWn;
      uniform highp sampler2DArray uAlb, uDat; uniform sampler2D uNoise, pA, pD, gA, stA, stD, asA, asD; uniform vec4 uRect[${LAYERS}]; uniform float uArch[${LAYERS}]; uniform vec3 uSun; uniform float uLit;
      float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float inHole(vec2 f, vec4 r, float arch) {
        if (f.x < r.x || f.x > r.z || f.y < r.y) return 0.0;
        float w = r.z - r.x, x = (f.x - r.x) / w * 2.0 - 1.0, top = r.w;
        if (arch > 1.5) top -= w * 0.55 * (1.0 - sqrt(max(0.0, 1.0 - pow((abs(x) + 1.0) * 0.5, 2.0))) / 0.866);
        else if (arch > 0.5) top -= w * 0.45 * (1.0 - sqrt(max(0.0, 1.0 - x * x)));
        return f.y < top ? 1.0 : 0.0;
      }`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec3 Nw = normalize(vWn), Up = vec3(0.0, 1.0, 0.0), Tw = normalize(cross(Up, Nw));
        float layer = vInfo.x; int li = int(layer + 0.5);
        vec2 cell = floor(vF), f = vF - cell, size = vInfo.zw;
        vec2 gx = dFdx(vF), gy = dFdy(vF);
        vec4 rect = uRect[li]; float arch = uArch[li];
        vec3 V = normalize(cameraPosition - vWp);
        vec2 q = f; float reveal = 0.0, sunk = 0.0, depth = li >= 7 && li <= 9 ? 0.32 : 0.24;
        float lod = clamp(length(gx) * 30.0, 0.0, 1.0);
        if (rect.z > 0.0 && inHole(f, rect, arch) > 0.5) {
          // Wnęka okna liczona analitycznie: promień trafia w szybę albo w boczną ściankę.
          float vz = max(dot(V, Nw), 0.12);
          vec2 off = vec2(dot(V, Tw), V.y) / vz * depth / size * (1.0 - lod);
          q = f - off;
          if (inHole(q, rect, arch) < 0.5) reveal = 1.0;
          float sz = dot(uSun, Nw);
          if (sz > 0.02) { vec2 s = q + vec2(dot(uSun, Tw), uSun.y) / sz * depth / size * (1.0 - lod); sunk = 1.0 - inHole(s, rect, arch); }
        }
        vec4 alb = textureGrad(uAlb, vec3(cell + q, layer), gx, gy), dat = textureGrad(uDat, vec3(cell + q, layer), gx, gy);
        vec2 wuv = vec2(dot(vWp, Tw), vWp.y);
        vec3 n1 = texture2D(uNoise, wuv * 0.09 + vInfo.y).rgb, n2 = texture2D(uNoise, wuv * vec2(0.6, 0.05) + vInfo.y * 3.0).rgb;
        vec3 tint = vColor.rgb;
        bool stony = li == 5 || li == 6 || li == 12 || li == 13;
        // Skan tynku podzielony przez własną średnią daje samą fakturę, kolor nadaje budynek.
        vec3 pl = texture2D(pA, wuv * 0.45).rgb / vec3(0.434, 0.396, 0.328), gr = texture2D(gA, wuv * vec2(0.31, 0.27) + vInfo.y * 5.0).rgb / vec3(0.258, 0.235, 0.168);
        vec4 pd = texture2D(pD, wuv * 0.45);
        float streak = smoothstep(0.35, 0.8, n2.g) * smoothstep(0.3, 0.75, n1.r);
        vec3 wall = tint * pl * mix(vec3(1.0), gr, 0.42);
        vec2 det = pd.rg * 2.0 - 1.0;
        if (stony) {
          float w = smoothstep(0.1, 0.55, n1.r);
          vec3 s1 = texture2D(stA, wuv / 3.0).rgb, s2 = texture2D(asA, wuv / 3.0).rgb;
          wall = mix(s1 * 1.35, s2 * vec3(0.92, 0.9, 0.88), w * 0.75) * tint * 3.1 * (0.72 + n1.g * 0.5);
          wall = mix(vec3(dot(wall, vec3(0.3, 0.59, 0.11))) * vec3(1.05, 1.0, 0.9), wall, 0.45);
          det = mix(texture2D(stD, wuv / 3.0).rg, texture2D(asD, wuv / 3.0).rg, w * 0.75) * 2.0 - 1.0;
        }
        vec3 trimc = alb.rgb * mix(vec3(1.0), gr, 0.35) * mix(vec3(1.0), pl, 0.6);
        if (stony) trimc = wall * 1.12;
        vec3 base = mix(trimc, wall * alb.rgb, alb.a) * (1.0 - 0.3 * streak) * (0.9 + n1.b * 0.2);
        float glass = 1.0 - smoothstep(0.02, 0.12, dat.a);
        if (reveal > 0.5) { base = mix(vec3(0.62, 0.58, 0.5), wall, 0.55) * 0.78; glass = 0.0; dat = vec4(0.5, 0.5, 0.9, 1.0); }
        if (glass > 0.3) {
          // Firanki, rolety i ciemne wnętrza losowane na okno.
          float h = h21(cell + vInfo.y * 91.7), k = h21(cell.yx + vInfo.y * 37.1);
          vec2 g2 = (q - rect.xy) / max(rect.zw - rect.xy, vec2(0.01));
          float side = abs(g2.x - 0.5) * 2.0, fold = 0.85 + 0.15 * sin(q.x * 190.0);
          float cur = h < 0.45 && li < 5 ? smoothstep(0.35 + k * 0.4, 0.4 + k * 0.4, side) : (h < 0.62 && li < 5 ? step(1.0 - k * 0.6, g2.y) : 0.0);
          vec3 inside = mix(vec3(0.02, 0.022, 0.025), vec3(0.36, 0.34, 0.3) * fold, cur * 0.85);
          if (li >= 7 && li <= 9) inside = mix(vec3(0.05, 0.04, 0.03), vec3(0.42, 0.27, 0.13), (0.25 + 0.75 * h21(floor(q * vec2(16.0, 12.0)) + cell)) * smoothstep(0.55, 0.05, f.y));
          base = mix(base, inside + 0.05, glass);
          if (uLit > 0.001) {
            // Każde okno ma własną godzinę gaszenia światła i własną żarówkę; witryny świecą dłużej.
            bool shop = li >= 7 && li <= 9; float own = h21(cell * 1.7 + vInfo.y * 53.3), on = smoothstep(0.0, 0.03, (shop ? min(1.0, uLit * 1.7) : uLit) - own);
            vec3 bulb = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.62, 0.3), k);
            totalEmissiveRadiance += glass * on * bulb * (inside + (shop ? 0.10 : 0.16)) * (shop ? 2.6 : 1.3 + 1.5 * h) * (1.0 - 0.25 * side);
          }
        }
        diffuseColor.rgb = base * (1.0 - 0.55 * sunk);
        // Wilgoć i kurz przy chodniku.
        if (li >= 7 && li <= 10) diffuseColor.rgb *= mix(vec3(0.6, 0.57, 0.52), vec3(1.0), smoothstep(-0.1, 1.3, vF.y * vInfo.w + (n1.r - 0.5) * 1.6));`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.94, 0.05, glass * (1.0 - 0.5 * lod));')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      // Podwójna szyba odbija kilkakrotnie mocniej niż gładki dielektryk.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, vec3(0.2), glass); material.specularColorBlended = mix(material.specularColorBlended, vec3(0.2), glass);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `
        vec2 nt = ((dat.rg * 2.0 - 1.0) + det * (stony ? 0.9 : 0.45)) * (1.0 - glass);
        // Lekko nierówne szyby łamią odbicia nieba.
        nt += glass * (vec2(h21(cell + 3.1), h21(cell + 7.7)) - 0.5) * 0.05;
        normal = normalize((viewMatrix * vec4(normalize(Tw * nt.x + Up * nt.y + Nw), 0.0)).xyz);`);
  };
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.7 });
  return {
    facade, metal,
    trim: surfaceMat(t.plaster, t.noise, { size: 2.2, bump: 0.35, dirt: 0.45, gain: 2.1, own: 0.35 }),
    tiles: surfaceMat(t.tiles, t.noise, { size: 2.6, bump: 1, dirt: 0.5, gain: 1.35 }),
    slate: surfaceMat(t.slate, t.noise, { size: 3, bump: 0.8, dirt: 0.5, gain: 2.1, own: 0.2 }),
    stone: surfaceMat(t.stone, t.noise, { size: 3, bump: 1, dirt: 0.5, gain: 2.1, own: 0.35 }),
    cobble: surfaceMat(t.fan, t.noise, { size: 2.5, bump: 1, dirt: 0.4, gain: 1.9, mix: false }),
    ground: new THREE.MeshStandardMaterial({ roughness: 1 }),
  };
}

export interface GroundUniforms { splat: THREE.Texture; far: THREE.Texture; core: THREE.Vector4; whole: THREE.Vector4 }
/** Grunt: maska mówi, gdzie jezdnia (R), zieleń (G), mozaika (B); A to zaciemnienie przy murach. */
export function patchGround(m: THREE.MeshStandardMaterial, t: TextureSet, u: GroundUniforms) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uSplat: { value: u.splat }, uFar: { value: u.far }, uCore: { value: u.core }, uWhole: { value: u.whole }, uNoise: { value: t.noise },
      fA: { value: t.fan.map }, fD: { value: t.fan.data }, sA: { value: t.setts.map }, sD: { value: t.setts.data }, mA: { value: t.mosaic.map }, mD: { value: t.mosaic.data }, gA: { value: t.grass.map }, gD: { value: t.grass.data },
    });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform sampler2D uSplat, uFar, uNoise, fA, fD, sA, sD, mA, mD, gA, gD; uniform vec4 uCore, uWhole;${BUMP}`)
      .replace('#include <map_fragment>', /* glsl */ `
        vec2 w = vWp.xz, cu = (w - uCore.xy) / uCore.zw, fu = (w - uWhole.xy) / uWhole.zw;
        vec4 sp = texture2D(uSplat, cu); vec4 fr = texture2D(uFar, fu);
        vec2 e = min(cu, 1.0 - cu); float inC = step(0.0, min(e.x, e.y));
        vec3 no = texture2D(uNoise, w * 0.017).rgb, nf = texture2D(uNoise, w * 0.21).rgb;
        float wob = (nf.g - 0.5) * 0.22;
        float road = inC * smoothstep(0.42, 0.58, sp.r), green = mix(smoothstep(0.35, 0.65, fr.g + wob), smoothstep(0.44, 0.56, sp.g + wob), inC), mos = inC * smoothstep(0.42, 0.58, sp.b);
        green *= 1.0 - max(road, mos);
        float ao = inC > 0.5 ? texture2D(uFar, fu).b : 0.0;
        // Place: praska kostka w wachlarze. Jezdnie: duże granitowe kamienie. Chodniki: drobna mozaika.
        vec2 us = w / 2.5, ur = vec2(w.x * 0.8 + w.y * 0.6, -w.x * 0.6 + w.y * 0.8) / 2.2, um = w / 1.7, ug = w / 2.0;
        float big = smoothstep(0.4, 0.6, no.g);
        vec3 cs = texture2D(fA, us).rgb * vec3(2.25, 2.2, 2.2), cr = texture2D(sA, ur).rgb * vec3(0.62, 0.62, 0.64), cm = texture2D(mA, um).rgb * vec3(2.5, 2.45, 2.45), cg = texture2D(gA, ug).rgb;
        vec2 dg0 = abs(fract(w / 0.92) - 0.5);
        cm *= 1.0 - 0.55 * step(dg0.x + dg0.y, 0.26);
        cg = mix(cg, texture2D(gA, vec2(ug.y, -ug.x) * 0.61).rgb, big) * vec3(0.5, 0.72, 0.42) * (0.75 + no.r * 0.6);
        vec4 ds = texture2D(fD, us), dr = texture2D(sD, ur), dm = texture2D(mD, um), dg = texture2D(gD, ug);
        vec3 c = mix(cs, cm, mos); vec4 d = mix(ds, dm, mos);
        c = mix(c, cr, road); d = mix(d, dr, road);
        c = mix(c, cg, green); d = mix(d, dg, green);
        // Kamienny krawężnik na styku jezdni i chodnika.
        float curb = inC * smoothstep(0.34, 0.4, sp.r) * (1.0 - smoothstep(0.44, 0.5, sp.r));
        c = mix(c, vec3(0.42, 0.41, 0.39), curb * 0.8);
        c *= 0.62 + no.r * 0.62 + (nf.r - 0.5) * 0.3;
        c *= 1.0 - 0.5 * ao;
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(d.b * 0.92, 0.97, green) * (0.8 + nf.g * 0.32), 0.3, 1.0);')
      .replace('#include <normal_fragment_maps>', 'normal = applyBump(normal, -vViewPosition, w, d.rg, 1.0 - curb);');
  };
}
