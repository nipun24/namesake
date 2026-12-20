/*
 * Namesake engine: a name in, a wallpaper out.
 *
 * The first letter picks a starting piece: a shape, its colors, its light. The
 * second can change the shape and the third the colors, so names that start
 * alike still part ways. Every later letter pulls the piece toward its own
 * character and turns its hue, so it morphs and never gets more crowded.
 *
 * Changing the hash, the pieces or the ranges changes everyone's wallpaper.
 * Treat them as frozen once the site is public.
 */

export const normalize = (text) =>
  text.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");

// Text → a repeatable stream of numbers from 0 to 1 (128-bit state, integers
// only, so every browser agrees).
function seeded(str) {
  let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067);
    b = c ^ Math.imul(b ^ k, 2869860233);
    c = d ^ Math.imul(c ^ k, 951274213);
    d = a ^ Math.imul(d ^ k, 2716044179);
  }
  const rand = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 20; i++) rand();
  return rand;
}

/* ── The starting pieces ────────────────────────────────────── */
// letter, shape, kind, then five colors from ground to spark.
const PIECES = `
a Arches  0 120907 5a1409 d8401a ff9a3c ffe3b0
b Prism   0 050816 0d1f6b 2455ff 7fb2ff eef4ff
c Silk    0 03171b 054a50 0d8a88 93d3d2 ffd9c0
d Aurora  0 0b0a1c 37235f a0477f f0846a ffd9a0
e Strata  0 06120f 0e3b33 2f8f6b a9d18e f4f2cf
f Reeds   0 140b07 4a2a1c 9a5f42 d9a987 f8e8d8
g Bloom   0 140717 4f1a63 b455c8 f3a6d8 ffeaf4
h Arches  0 f3fafa b8dde3 5fa9bd 1f5a73 0a2230
i Aurora  0 08060f 2a1a8a e5247c ff7a4a ffe7a0
j Silk    0 17080d 5b1730 c23b5e f59a9a ffe6dc
k Eclipse 0 080d1f 1b2d5e 6a6488 f5a832 ffebbd
l Reeds   1 0a0820 2b1f7a 6a5cf0 b3a8ff f1eeff
m Arches  0 070b1a 1a2a5c 5d5fa8 f0a08c ffe4d2
n Silk    0 031318 07404f 12788a 86c9cf f4efe2
o Bloom   2 0b1210 23453d 6a8f78 e8a578 fde3c8
p Strata  0 120817 432055 8c3f7a e08a6a fbdcae
q Eclipse 2 060607 1d1d1f 5a5a5e b5b5b8 ffffff
r Prism   0 14050a 5c0a1e c81e3a ff6f5e ffd9c2
s Reeds   0 050d1e 123a7a 3f7ae0 a99cf5 f6e4ff
t Aurora  0 07110b 1c4430 4f8a4e d8c25a fbf3c4
u Prism   0 07070c 1b3a6b 1fa38a e8b84a fff0c8
v Silk    0 0f0720 3c1a78 8a3fd1 f07ab8 ffe0e8
w Eclipse 1 0d0a05 4a3410 b0842f ecc977 fff6dc
x Strata  0 f4f1e6 cfd3c6 8fa9b0 3f6076 142433
y Bloom   3 150c0c 54302f a8625a e8b09a fdeee2
z Reeds   1 04140f 0b4a3a 1fae84 9af0c8 f2fff8`;

/* ── Colour ─────────────────────────────────────────────────── */
function hexToLab(hex) {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}


const parse = (line) => {
  const [char, form, kind, ...colors] = line.split(/ +/);
  return [char, { form, kind: +kind, colors: colors.map(hexToLab) }];
};
const pieces = new Map(PIECES.trim().split("\n").map(parse));
// Before you type: the same silk, undyed.
const PLAIN = {
  piece: parse("_ Silk 0 2a2927 6b6762 a8a39b d6d1c8 f7f4ee")[1],
  toward: [0.40, 0.63, 0.43, 0.50, 0.57, 0.50, 0.23, 0.43],
  seed: [0.62, 0.45, 0.55],
};

// How much detail each shape has, least to most. Whole numbers where half of
// one makes no sense (half a petal).
const DETAIL = {
  Silk: [1.15, 1.75], Arches: [5, 9, "whole"], Reeds: [7, 15], Strata: [7, 13], Aurora: [5, 12],
  Prism: [3, 6], Bloom: [5, 11, "whole"], Eclipse: [3, 9, "whole"],
};

// Most shapes come in two kinds. These come in four layouts.
const KINDS = { Bloom: 4, Eclipse: 4 };

const mix = (a, b, k) => a + (b - a) * k;

export const FORMS = Object.keys(DETAIL);
// How far a second letter moves along the list of shapes. Letters are ordered
// by how often they come second, so the common ones all lead somewhere new.
const SECOND = "aeiorhlunymtsckdvpbgwzjxqf";

/* ── The name ───────────────────────────────────────────────── */
// What the letters pull on. Every shape reads all eight, each in its own way.
export const PROPERTIES = ["across", "height", "light", "softness", "depth", "tilt", "detail", "turn"];
const DETAILS = 6;

/** One letter's character: where it pulls each property, and how hard. */
function letter(char) {
  const r = seeded("letter:" + char);
  const toward = PROPERTIES.map(() => r());
  const pull = PROPERTIES.map(() => 0.14);
  // Two or three properties it really cares about.
  for (let i = 0; i < 3; i++) pull[Math.floor(r() * pull.length)] = 0.62;
  const piece = pieces.get(char) || [...pieces.values()][Math.floor(r() * pieces.size)];
  // And it carries the whole shape some way along: new folds, new light.
  const around = r() * 2 * Math.PI, far = 0.45 + 0.4 * r();
  const step = [Math.cos(around) * far, Math.sin(around) * far];
  const hue = (r() - 0.5) * 1.5; // radians
  return { char, toward, pull, step, hue, seed: [r(), r(), r()], piece };
}

/** The whole name as numbers. Two pictures with the same key can be blended. */
export function describe(text) {
  const letters = [...normalize(text)].filter((c) => c !== " ").map(letter);
  const first = letters[0] || PLAIN;
  let { form, kind, colors } = first.piece;
  let { toward: props, seed } = first;
  if (letters.length > 1) {
    const [a, b, c = ""] = letters.map((l) => l.char);
    const r = seeded("pair:" + a + b);
    const step = SECOND.includes(b) ? SECOND.indexOf(b) : Math.floor(r() * 8);
    form = FORMS[(FORMS.indexOf(form) + step) % FORMS.length];
    seed = [r(), r(), r()];
    kind = Math.floor(r() * (KINDS[form] || 2));
    const all = [...pieces.values()];
    colors = all[Math.floor(seeded("color81:" + a + b + c)() * all.length)].colors;
  }
  // Light-to-dark colors suit walls and paper. Anything that glows needs the dark.
  if (colors[0][0] > colors[4][0] && form !== "Arches" && form !== "Strata") colors = [...colors].reverse();
  let drift = [0, 0], turn = 0;
  letters.slice(1).forEach((l, i) => {
    const near = 1 / (1 + i * 0.35); // later letters move it less, so order matters
    drift = drift.map((v, k) => v + l.step[k] * near);
    if (i > 1) turn += l.hue * near * 2.2;
    props = props.map((v, k) => mix(v, l.toward[k], l.pull[k]));
  });
  // Turning every color together keeps them in harmony.
  const cos = Math.cos(turn), sin = Math.sin(turn);
  colors = colors.map(([L, a, b]) => [L, a * cos - b * sin, a * sin + b * cos]);
  // Averages drift to the middle; push them back out to keep names apart.
  props = props.map((v) => Math.min(1, Math.max(0, 0.5 + (v - 0.5) * 1.5)));
  const [least, most, whole] = DETAIL[form];
  let count = mix(least, most, props[DETAILS]);
  if (whole) count = Math.round(count);
  return {
    key: [form, kind, seed, whole ? count : ""].join(),
    form, kind, seed, drift, count, props, colors: colors.flat(),
  };
}

const COMMON_GLSL = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uRes;      // full image size
uniform vec2 uOff;      // tile offset, for big exports
uniform int uAA;
uniform float uGrain;
uniform vec3 uPal[5];   // OKLab, ground → spark
uniform vec3 uSeed;     // fixed by the first letter: where in the noise we are
uniform vec2 uDrift;     // how far the letters have carried it
uniform float uKind;    // which layout, for shapes that have more than one
uniform float uCount;   // folds, arches, ribs, sheets, rays, planes, petals
uniform float P[8];     // what the letters pull on, each 0 to 1 (see PROPERTIES)
#define uSpot (vec2(P[0], P[1]) * 2.0 - 1.0)
#define uSoft P[3]
#define uDepth P[4]
#define uTilt (P[5] * 2.0 - 1.0)
#define uTurn P[7]
out vec4 outColor;
#define TAU 6.2831853

float hash(ivec2 i) {
  uvec2 v = uvec2(i + 100000) * 1664525u + 1013904223u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return float(v.x >> 8u) / 16777216.0;
}
float noise(vec2 p) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x),
             mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 5.7; a *= 0.45; }
  return v / 0.826;
}
vec2 extent() { return 0.5 * uRes / min(uRes.x, uRes.y); }
vec2 lightFrom() { float a = (uSeed.z + (P[2] - 0.5) * 0.55) * 6.2831853; return vec2(cos(a), sin(a)); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0) * 4.0;
  int i = min(int(t), 3);
  float f = t - float(i);
  return mix(uPal[i], uPal[i + 1], mix(f, f * f * (3.0 - 2.0 * f), 0.5));
}
vec3 dim(vec3 c, float k) { return vec3(c.x * k, c.yz * mix(1.0, k, 0.6)); }
vec3 toLinear(vec3 c) {
  vec3 l = vec3(c.x + 0.3963377774 * c.y + 0.2158037573 * c.z,
                c.x - 0.1055613458 * c.y - 0.0638541728 * c.z,
                c.x - 0.0894841775 * c.y - 1.2914855480 * c.z);
  l = l * l * l;
  return clamp(mat3(4.0767416621, -1.2684380046, -0.0041960863,
                   -3.3077115913, 2.6097574011, -0.7034186147,
                    0.2309699292, -0.3413193965, 1.7076147010) * l, 0.0, 1.0);
}
`;

const FORMS_GLSL = {
  // Satin: waves folded into each other, each finer than the last.
  Silk: `
float fold(vec2 p) {
  p = rot(uSeed.x * TAU + uTilt * 0.6) * p * uCount + uSeed.yz * 20.0;
  vec2 at = uDrift * 0.9 + vec2(uTurn, -uTurn) * 0.5;
  for (float i = 1.0; i < 6.0; i++) {
    p.x += 0.62 / i * cos(i * 1.7 * p.y + at.x + i * 1.3);
    p.y += 0.50 / i * cos(i * 1.3 * p.x + at.y + i * 2.1);
  }
  return sin(p.x * 1.5 + p.y * 0.9);
}
vec3 shade(vec2 p) {
  float e = 0.0015, h = fold(p);
  vec2 g = vec2(fold(p + vec2(e, 0)) - fold(p - vec2(e, 0)), fold(p + vec2(0, e)) - fold(p - vec2(0, e))) / (2.0 * e);
  vec3 n = normalize(vec3(-g, mix(2.8, 4.6, uSoft)));
  vec3 L = normalize(vec3(lightFrom(), 0.8));
  float d = dot(n, L), sheen = pow(max(dot(n, normalize(L + vec3(0, 0, 1))), 0.0), mix(26.0, 12.0, uSoft));
  vec2 s = p - uSpot * extent() * 0.75;
  float near = exp(-dot(s, s) * 1.6); // the light falls off away from the focal point
  float t = 0.20 + 0.30 * d + 0.07 * h + mix(0.06, 0.12, uDepth) * near;
  return ramp(t + sheen * mix(0.16, 0.42, near));
}`,
  // Doorways inside doorways, each wall shading the next, light at the far end.
  Arches: `
float door(vec2 q, float r) {
  return (uKind < 0.5 && q.y < 0.0 ? abs(q.x) : length(q)) - r; // arch or porthole
}
vec3 shade(vec2 p) {
  vec2 L = lightFrom(), far = uSpot * extent() * vec2(0.50, 0.32);
  if (uKind > 0.5) far -= L * 0.16; // portholes never sit dead center
  float px = 0.7 / min(uRes.x, uRes.y), big = mix(0.50, 0.72, uTurn);
  vec3 c = ramp(0.05 + 0.10 * dot(p, L));
  for (float i = 0.0; i < uCount; i++) {
    float k = i / (uCount - 1.0), r = mix(big, 0.085, pow(k, 0.72));
    vec2 q = p - far * mix(-0.25, 1.0, k);
    q -= 0.05 * sin(k * 3.1416) * vec2(uTilt + 0.6 * sin(uDrift.x * 2.0), 0.6 * sin(uDrift.y * 2.0));
    float reach = r * mix(0.10, 0.26, uDepth), blur = r * mix(0.03, 0.30, uSoft);
    float lit = 0.10 + 0.80 * pow((i + 1.0) / uCount, 1.15);
    vec3 wall = ramp(lit + 0.16 * clamp(dot(q, L) / r, -1.3, 1.3));
    float shadow = smoothstep(-blur, blur, door(q + L * reach, r));
    wall = dim(wall, 1.0 - 0.42 * shadow);
    float d = door(q, r);
    c = mix(c, wall, smoothstep(px, -px, d));
    c.x += 0.05 * smoothstep(0.004, 0.0, abs(d - 0.002)) * max(0.0, -dot(normalize(q + 1e-5), L)); // a lit edge
  }
  return c;
}`,
  // An arch or a beam of light, seen through ribbed glass.
  Reeds: `
vec3 light(vec2 p) {
  vec2 c = uSpot * extent() * vec2(0.5, 0.4), q = p - c;
  float r = mix(0.16, 0.27, uTurn), d;
  if (uKind < 0.5) d = q.y > 0.0 ? length(q) - r : abs(q.x) - r; // an arch, open below
  else d = abs(dot(q, rot((uSeed.y - 0.5) * 1.2 + uTilt * 0.5) * vec2(0.707))) - r * 0.62;
  float blur = mix(0.004, 0.045, uSoft * uSoft);
  float t = 0.06 + 0.30 * noise(p * 1.4 + uSeed.x * 40.0 + uDrift) * smoothstep(1.0, 0.0, length(q));
  t += 0.30 * exp(-max(d, 0.0) * 7.0);
  float low = uKind < 0.5 ? smoothstep(-0.1, 0.75, -q.y) : 0.0; // and fading into the dark
  t -= 0.12 * low;
  float inner = -0.45 * low + 0.74 + 0.26 * clamp(dot(q, lightFrom()) / (r * 1.5), -1.0, 1.0);
  return ramp(mix(t, inner, smoothstep(blur, -blur, d)));
}
vec3 shade(vec2 p) {
  float n = uCount, a = uTilt * 0.6;
  vec2 dir = vec2(cos(a), -sin(a));
  float u = dot(p, dir) * n, f = fract(u) - 0.5;
  float bend = f * (1.0 + 1.2 * f * f) * (1.0 / n + mix(0.15, 0.32, uDepth));
  vec3 c = light(p - dir * (f / n) + dir * bend);
  float edge = pow(abs(f) * 2.0, 5.0);
  c = dim(c, 1.0 - 0.34 * edge * step(0.0, f) + 0.07 * f);
  return c + vec3(0.07, 0, 0) * pow(max(0.0, 1.0 - abs(f + 0.33) * 7.0), 2.0);
}`,
  // Stacked cut paper, with real cast shadows between sheets.
  Strata: `
float height(vec2 p) {
  vec2 s = p - uSpot * extent() * 0.7;
  float peak = 0.22 * exp(-dot(s, s) * 5.0);
  p = p * 0.85 + uSeed.x * 60.0 + vec2(uTurn, -uTilt) * 0.2 + uDrift * 0.5;
  vec2 w = p + 0.9 * vec2(noise(p * 1.3 + 4.0), noise(p * 1.3 + 31.0));
  float jag = (1.0 - uSoft) * 0.03 * (noise(w * 5.5) - 0.5);
  return mix(fbm(w), noise(w), uSoft * 0.6) * 0.86 + peak + jag;
}
vec3 shade(vec2 p) {
  float n = uCount;
  float v = (height(p) - 0.12) / 0.76 * n, l = floor(v), sh = 0.0;
  float reach = mix(0.004, 0.009, uDepth);
  for (float i = 1.0; i <= 9.0; i++) {
    float up = floor((height(p + lightFrom() * i * reach) - 0.12) / 0.76 * n) - l;
    sh += clamp(up, 0.0, 1.0) * (1.0 - i / 10.0);
  }
  float e = 0.003;
  float s = length(vec2(height(p + vec2(e, 0)), height(p + vec2(0, e))) - height(p)) / e / 0.76 * n;
  float edge = fract(v) / max(s, 0.5);
  vec3 c = ramp(0.04 + 0.92 * l / n);
  c = dim(c, 1.0 - 0.115 * sh);
  return c + vec3(0.06, 0, 0) * smoothstep(0.0035, 0.0, edge);
}`,
  // Curtains of light hanging in a dark sky.
  Aurora: `
vec3 shade(vec2 p) {
  vec2 ex = extent();
  p = rot(uTilt * 0.35) * p;
  float t = 0.03 + 0.07 * smoothstep(ex.y, -ex.y, p.y);
  for (float i = 0.0; i < 3.0; i++) {
    float far = i / 2.0;
    vec2 s = uSeed.xy * 40.0 + vec2(i * 9.7, i * 3.1) + uDrift * 0.6;
    float x = p.x * mix(1.0, 1.7, far);
    float fold = noise(vec2(x * 1.3, 0.0) + s) + 0.35 * noise(vec2(x * 3.1 + uTurn, 4.0) + s);
    float foot = ex.y * mix(-0.60, 0.0, far) + 0.38 * (fold - 0.62) + 0.16 * uSpot.y;
    float h = p.y - foot;
    // Rays bunch up where the curtain folds.
    float u = x + 0.75 * fold;
    float ray = 0.6 * noise(vec2(u * uCount, h * 0.35) + s) + 0.4 * noise(vec2(u * uCount * 3.1, h * 0.5) + s);
    ray = mix(ray, smoothstep(0.15, 0.85, ray), 1.0 - uSoft * 0.7);
    float tall = mix(0.20, 0.50, uDepth) * (0.45 + 1.1 * ray) * mix(1.0, 0.7, far);
    float glow = smoothstep(mix(-0.07, -0.17, uSoft), 0.05, h) * exp(-max(h, 0.0) / tall);
    glow += 0.22 * exp(-abs(h) * 3.0);
    float side = exp(-pow((p.x - uSpot.x * ex.x * 0.6 - (i - 1.0) * 0.35) / (0.55 * ex.x + 0.35), 2.0));
    t += glow * (0.30 + 0.70 * ray) * mix(0.25, 1.0, side) * mix(0.82, 0.45, far);
  }
  return ramp(1.0 - exp(-t * 1.35));
}`,
  // Planes of light crossing, each with one crisp edge.
  Prism: `
vec3 shade(vec2 p) {
  vec2 ex = extent(), L = lightFrom();
  float px = 0.8 / min(uRes.x, uRes.y), t = 0.05 + 0.05 * dot(p, L);
  vec2 at = uSpot * ex * 0.5;
  for (float i = 0.0; i < 6.0; i++) {
    float here = smoothstep(0.0, 1.0, uCount - i); // a new one fades in
    float a = uSeed.x * TAU + uTilt * 0.5 + i * (2.4 + 0.25 * uDrift.x);
    vec2 n = vec2(cos(a), sin(a));
    float off = (fract(uSeed.y * 5.0 + i * 0.618) - 0.5) * 0.75 + 0.12 * uDrift.y * cos(i * 2.0);
    float d = dot(p - at, n) - off;
    float along = dot(p - at, vec2(-n.y, n.x)) + (fract(uSeed.z * 3.0 + i * 0.38) - 0.5) * 0.8;
    float wide = mix(0.12, 0.42, fract(uSeed.z + i * 0.618)) * mix(0.7, 1.4, uTurn);
    float edge = px + 0.02 * uSoft * uSoft * step(2.5, mod(i, 4.0));
    float light = smoothstep(-edge, edge, d) * exp(-max(d, 0.0) / wide);
    light *= exp(-along * along * mix(2.6, 0.9, uDepth));
    t += here * light * mix(0.30, 0.50, fract(uSeed.y + i * 0.38)) * (0.75 + 0.35 * dot(n, L));
  }
  return ramp(1.02 * (1.0 - exp(-t * 1.5)));
}`,
  // Translucent petals: a rosette, a close-up, a lotus on water or falling blossom.
  Bloom: `
// One petal laid over c, growing along +x from the origin. Round, or pointed at 1.
void petal(inout vec3 c, vec2 q, float s, float plump, float at, float lit, float crisp, float point) {
  q.x -= s * 0.52;
  if (abs(q.x) > s * 0.53) return; // nowhere near this petal
  float girth = s * plump * (1.0 + 0.7 * q.x / s);
  q /= vec2(s * 0.52, max(girth, s * 0.02));
  q.y /= mix(1.0, sqrt(max(1.0 - q.x * q.x, 0.02)), point);
  float d = length(q);
  float m = smoothstep(1.0 + crisp, 1.0 - crisp, d);
  float t = mix(0.16, 0.30, uDepth) + 0.46 * at + 0.40 * pow(min(d, 1.0), 3.0) + 0.16 * lit;
  c = mix(c, ramp(t), m * mix(0.50, 0.80, pow(min(d, 1.0), 4.0)));
}
vec3 rosette(vec2 p, float crisp) {
  vec3 c = ramp(0.10 - 0.12 * length(p));
  float n = uCount, rings = 4.0;
  float plump = mix(0.15, 0.27, uSoft) * clamp(sqrt(9.0 / n), 0.8, 1.6);
  for (float ring = 0.0; ring < rings; ring++) {
    float at = ring / (rings - 1.0), s = mix(0.56, 0.17, at) * mix(0.95, 1.5, uTurn);
    for (float i = 0.0; i < n; i++) {
      float a = (i + ring * 0.5) / n * TAU + uSeed.x * TAU + uDrift.x * 0.6 + uTilt * 0.35 * ring;
      petal(c, rot(a) * p, s, plump, at, dot(vec2(cos(a), -sin(a)), lightFrom()), crisp, 0.0);
    }
  }
  return c;
}
vec3 lotus(vec2 p) {
  vec2 ex = extent();
  p -= vec2(uSpot.x * ex.x * 0.35, -0.22 + 0.10 * uSpot.y);
  float deep = max(-p.y, 0.0);
  if (p.y < 0.0) { // the water gives it back, a little broken
    p.y = -p.y * 1.15;
    p.x += (noise(vec2(p.x * 2.0, p.y * 34.0 + uSeed.y * 50.0)) - 0.5) * (0.015 + 0.16 * deep);
  }
  vec3 c = ramp(0.05 + 0.20 * exp(-length(p * vec2(0.7, 1.0)) * 2.6));
  float n = 5.0 + 2.0 * floor(uCount / 4.0), size = min(mix(0.50, 0.68, uTurn), ex.x * 1.12);
  for (float ring = 0.0; ring < 3.0; ring++) {
    float at = ring / 2.0, m = n - ring * 2.0, open = mix(1.45, 0.80, at) * mix(0.80, 1.05, uDepth);
    for (float i = 0.0; i < m; i++) { // from the outside in, so the middle petal is in front
      float side = mod(i, 2.0) * 2.0 - 1.0, k = ceil((m - 1.0 - i) / 2.0) / ((m - 1.0) / 2.0);
      float a = side * k * open + uTilt * 0.10 + 0.06 * uDrift.x * k;
      vec2 dir = vec2(sin(a), cos(a)), q = vec2(dot(p, dir), dot(p, vec2(-dir.y, dir.x)));
      q.y += side * k * 0.22 * q.x * (1.0 - q.x / size); // outer petals curl up
      petal(c, q, size * mix(1.0, 0.62, at) * (1.0 - 0.14 * k), mix(0.19, 0.27, uSoft), 0.10 + at * 0.80, dot(dir, lightFrom()) * 0.7, 0.006, 0.85);
    }
  }
  return dim(c, deep > 0.0 ? 0.62 * exp(-deep * 1.3) + 0.10 : 1.0);
}
vec3 blossom(vec2 p) { // the far ones small and dim, the near ones large
  vec2 ex = extent();
  vec3 c = ramp(0.10 + 0.07 * dot(p, lightFrom()));
  float n = 5.0 + floor(uCount / 3.0);
  for (float i = 0.0; i < n; i++) {
    float near = (i + 0.5) / n, size = mix(0.11, 0.36, near * near) * mix(0.85, 1.2, uTurn);
    vec2 at = fract(uSeed.xy + i * vec2(0.7549, 0.5698)) * 2.0 - 1.0;
    vec2 q = p - at * ex * 0.92 - (uSpot * 0.16 + uDrift * 0.05) * near;
    if (length(q) > size * 1.1) continue;
    float lean = fract(uSeed.z + i * 0.618) * TAU;
    q = rot(lean) * q; // tipped a little away from us
    q.x /= mix(1.0, 0.62, fract(uSeed.y + i * 0.414));
    for (float ring = 0.0; ring < 2.0; ring++) for (float k = 0.0; k < 5.0; k++) {
      float a = (k + ring * 0.5) / 5.0 * TAU + lean + uTilt * 0.5;
      float lit = dot(vec2(cos(a + lean), -sin(a + lean)), lightFrom());
      petal(c, rot(a) * q, size * mix(1.0, 0.5, ring), mix(0.37, 0.45, uSoft), mix(-0.25, 0.45, near) + 0.45 * ring, lit, mix(0.10, 0.008, near), 0.0);
    }
  }
  return c;
}
vec3 shade(vec2 p) {
  vec2 ex = extent();
  if (uKind == 1.0) { // so close that it runs off the edge
    float a = uSeed.y * TAU + uDrift.y * 0.3;
    return rosette((p - (vec2(cos(a), sin(a)) * 0.72 + uSpot * 0.15) * ex) * 0.40, 0.003);
  }
  if (uKind == 2.0) return lotus(p);
  if (uKind == 3.0) return blossom(p);
  return rosette(p - uSpot * ex * vec2(0.45, 0.35), 0.006);
}`,
  // A dark body and the light behind it: up close, from orbit, as phases or over water.
  Eclipse: `
vec3 corona(vec2 p, float R, float spiky) {
  float d = length(p) - R, turn = atan(lightFrom().y, lightFrom().x);
  float lit = 0.5 + 0.5 * dot(normalize(p + 1e-5), vec2(cos(turn), sin(turn)));
  float px = 0.7 / min(uRes.x, uRes.y);
  if (d < -px) return ramp(0.03 + 0.5 * pow(lit, 5.0) * exp(d * 26.0) + 0.05 * lit);
  float edge = smoothstep(-px, px, d), body = 0.03 + 0.5 * pow(lit, 5.0) + 0.05 * lit;
  d = max(d, 0.0);
  float wave = 0.5 + 0.5 * cos((atan(p.y, p.x) - turn) * uCount);
  float rays = mix(1.0, mix(0.35, 1.5, pow(wave, 3.0)), uDepth * spiky), fall = mix(8.0, 3.8, uSoft);
  float t = exp(-d * mix(34.0, fall, pow(lit, 2.0))) * (0.28 + 0.80 * pow(lit, 1.6));
  t += 0.42 * exp(-d * fall * 0.6) * (0.25 + 0.75 * lit) * rays * smoothstep(0.0, 0.10, d);
  return ramp(mix(body, 0.03 + t, edge));
}
vec3 orbit(vec2 p) { // sunrise along the edge of a world
  float R = mix(0.75, 1.5, uTurn), a = uSeed.x * TAU + uDrift.x * 0.4 + uTilt * 0.3;
  vec2 up = vec2(cos(a), sin(a)), at = uSpot * extent() * vec2(0.5, 0.4);
  vec2 q = p - at + up * R;
  float d = length(q) - R, r = sqrt(dot(p - at, p - at) + 0.004);
  float near = exp(-r * mix(3.2, 1.9, uSoft)), px = 0.8 / min(uRes.x, uRes.y);
  float sky = 0.04 + 0.95 * near * exp(-max(d, 0.0) * mix(9.0, 4.5, uSoft)) + 0.55 * exp(-r * 13.0);
  sky += 0.35 * exp(-abs(d) * 60.0) * exp(-r * 0.9);
  float land = 0.02 + 0.50 * near * exp(min(d, 0.0) * mix(30.0, 14.0, uDepth));
  return ramp(mix(land, sky, smoothstep(-px, px, d)));
}
vec3 phases(vec2 p) { // one moon, night after night
  vec2 ex = extent();
  float n = 3.0 + 2.0 * floor((uCount - 2.0) / 3.0), m = (n - 1.0) / 2.0;
  if (ex.y > ex.x) p = vec2(-p.y, p.x); // along the longer side
  p = rot(uTilt * 0.35) * p;
  p.y -= uSpot.y * 0.10;
  float wide = max(ex.x, ex.y) * 2.0 * 0.86 / n, R = min(wide * 0.40, 0.21) * mix(0.8, 1.0, uTurn);
  float t = 0.04 + 0.16 * exp(-dot(p, p) * 3.0), px = 0.8 / min(uRes.x, uRes.y);
  for (float i = -m; i <= m; i++) {
    float k = i / m, r = R * (1.0 - 0.38 * abs(k));
    vec2 q = p - vec2(i * min(wide, R * 2.9), uDrift.y * 0.16 * (k * k - 0.4));
    float d = length(q) - r, a = k * 2.3;
    vec3 N = vec3(q, sqrt(max(r * r - dot(q, q), 0.0))) / r;
    float sun = dot(N, vec3(sin(a), 0.0, cos(a))), full = 0.5 + 0.5 * cos(a);
    float face = smoothstep(-0.04, mix(0.35, 1.0, uSoft), sun + 0.22 * full);
    face *= 0.90 + 0.22 * (fbm(N.xy * 1.6 + uSeed.xy * 30.0) - 0.5) * 2.0 * uDepth;
    t += (0.10 + 0.22 * full) * exp(-max(d, 0.0) * 11.0) * step(0.0, d);
    t = mix(t, 0.06 + 0.88 * face, smoothstep(px, -px, d));
  }
  return ramp(t);
}
vec3 shade(vec2 p) {
  if (uKind == 1.0) return orbit(p);
  if (uKind == 2.0) return phases(p);
  float R = mix(0.17, 0.32, uTurn);
  if (uKind == 3.0) { // low over still water
    vec2 at = vec2(uSpot.x * extent().x * 0.40, R * mix(0.15, 1.25, uTilt * 0.5 + 0.5));
    p.y += 0.14 - 0.08 * uSpot.y;
    float deep = max(-p.y, 0.0);
    if (p.y >= 0.0) return corona(p - at, R, 0.35);
    float wave = noise(vec2(p.x * 2.5, 9.0 * log(deep + 0.03) * 3.0) + uSeed.xy * 30.0 + uDrift) - 0.5;
    vec2 q = vec2(p.x + wave * (0.05 + 0.55 * deep), deep * 0.9 + wave * 0.10) - at;
    return dim(corona(q, R, 0.35), 0.80 - 0.45 * smoothstep(0.0, 0.8, deep));
  }
  p -= uSpot * extent() * vec2(0.40, 0.35);
  return corona(rot(uTilt * 0.6 + uDrift.x * 0.7) * p, R, 0.6);
}`,
};

const MAIN_GLSL = `
void main() {
  vec2 px = gl_FragCoord.xy + uOff;
  vec3 sum = vec3(0);
  float n = float(uAA);
  for (int y = 0; y < uAA; y++) for (int x = 0; x < uAA; x++) {
    vec2 f = floor(px) + (vec2(x, y) + 0.5) / n;
    sum += toLinear(shade((f - 0.5 * uRes) / min(uRes.x, uRes.y)));
  }
  sum /= n * n;
  vec3 c = mix(1.055 * pow(sum, vec3(1.0 / 2.4)) - 0.055, sum * 12.92, vec3(lessThan(sum, vec3(0.0031308))));
  // A little triangular grain: film texture, and no banding in dark gradients.
  ivec2 g = ivec2(px);
  c += (hash(g) + hash(g + 7919) - 1.0) * 0.014 * uGrain;
  outColor = vec4(c, 1);
}`;

const VERTEX_GLSL = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }`;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.programs = {};
    this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!this.gl) throw new Error("WebGL2 unavailable");
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.programs = {}; });
  }

  // Compiled the first time a form is needed, so the page opens fast.
  program(form) {
    if (this.programs[form]) return this.programs[form];
    const gl = this.gl, p = gl.createProgram();
    const fragment = COMMON_GLSL + FORMS_GLSL[form] + MAIN_GLSL;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX_GLSL], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
        throw new Error(`${form}: ${gl.getShaderInfoLog(s)}`);
      }
    }
    gl.linkProgram(p);
    const u = {};
    for (const k of ["uRes", "uOff", "uAA", "uGrain", "uPal", "uSeed", "uDrift", "uKind", "uCount", "P"]) u[k] = gl.getUniformLocation(p, k);
    return (this.programs[form] = { p, u });
  }

  /** Draws w×h, or the canvas-sized tile of a larger w×h image at (x, y). */
  draw(picture, { w, h, x = 0, y = 0, aa = 1, grain = 1, tile = false }) {
    const { gl, canvas } = this;
    if (!tile && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    const { p, u } = this.program(picture.form);
    gl.useProgram(p);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform2f(u.uOff, x, y);
    gl.uniform1i(u.uAA, aa);
    gl.uniform1f(u.uGrain, grain);
    gl.uniform3fv(u.uPal, picture.colors);
    gl.uniform3fv(u.uSeed, picture.seed);
    gl.uniform2fv(u.uDrift, picture.drift);
    gl.uniform1f(u.uKind, picture.kind);
    gl.uniform1f(u.uCount, picture.count);
    gl.uniform1fv(u.P, picture.props);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

let offscreen;
/** Full-quality image on a 2D canvas. Tiled, so 5K works on any GPU. */
export async function renderImage(picture, w, h, aa = 3) {
  const size = 1024;
  if (!offscreen || offscreen.gl.isContextLost()) {
    offscreen = new Renderer(Object.assign(document.createElement("canvas"), { width: size, height: size }));
  }
  const out = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = out.getContext("2d");
  for (let y = 0; y < h; y += size) {
    for (let x = 0; x < w; x += size) {
      // GL counts rows from the bottom, canvas from the top.
      offscreen.draw(picture, { w, h, x, y: h - y - size, aa, tile: true });
      ctx.drawImage(offscreen.canvas, x, y);
    }
    await new Promise((r) => setTimeout(r));
  }
  return out;
}
