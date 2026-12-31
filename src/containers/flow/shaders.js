/* All surfaces are procedural, so the page downloads no textures. */

const noise = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; }
  return v;
}
`;

export const quadVertex = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export const worldVertex = `
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

/* One tile of dungeon wall. mode 0 writes the normal and height,
   mode 1 the colour and roughness. */
export const stoneFragment = `
varying vec2 vUv;
uniform float mode;
const float ROWS = 6.0;
const float COLS = 4.0;
float h1(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 43758.5453); }
float tile(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 a = mod(i, period), b = mod(i + 1.0, period);
  return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x),
             mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y);
}
float fbm(vec2 uv, float f) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { v += a * tile(uv * f, f); f *= 2.0; a *= 0.5; }
  return v;
}
vec3 block(vec2 uv) {
  uv += (vec2(fbm(uv, 16.0), fbm(uv + 0.37, 16.0)) - 0.5) * 0.012;
  float y = uv.y * ROWS;
  float row = mod(floor(y), ROWS);
  float x = uv.x * COLS + mod(row, 2.0) * 0.5 + h1(vec2(row, 3.0)) * 0.3;
  float col = floor(x);
  float left = col + (h1(vec2(mod(col, COLS), row)) - 0.5) * 0.45;
  if (x < left) {
    col -= 1.0;
    left = col + (h1(vec2(mod(col, COLS), row)) - 0.5) * 0.45;
  }
  float right = col + 1.0 + (h1(vec2(mod(col + 1.0, COLS), row)) - 0.5) * 0.45;
  if (x > right) {
    col += 1.0;
    left = right;
    right = col + 1.0 + (h1(vec2(mod(col + 1.0, COLS), row)) - 0.5) * 0.45;
  }
  float dx = min(x - left, right - x) / COLS;
  float dy = min(fract(y), 1.0 - fract(y)) / ROWS;
  float corner = length(max(vec2(0.018) - vec2(dx, dy), 0.0));
  return vec3(0.018 - corner, mod(col, COLS), row);
}
float height(vec2 uv) {
  vec3 b = block(uv);
  float id = h1(b.yz + 7.0);
  float chip = fbm(uv + 0.11, 40.0);
  float face = smoothstep(0.0, 0.0065, b.x - 0.004 * smoothstep(0.5, 0.8, chip));
  float rough = fbm(uv + id, 8.0);
  float grain = fbm(uv, 90.0) + 0.7 * tile(uv * 512.0, 512.0);
  float crack = 1.0 - abs(fbm(uv + id * 3.0, 5.0) * 2.0 - 1.0);
  crack = smoothstep(0.984, 0.999, crack) * step(0.62, id);
  float pits = smoothstep(0.66, 0.8, fbm(uv + 0.5, 32.0));
  return face * (0.62 + id * 0.2 + rough * 0.55) + grain * 0.13
    - crack * 0.4 - pits * 0.2;
}
void main() {
  float e = 1.0 / 2048.0;
  float h = height(vUv);
  if (mode < 0.5) {
    float dx = height(vUv + vec2(e, 0.0)) - height(vUv - vec2(e, 0.0));
    float dy = height(vUv + vec2(0.0, e)) - height(vUv - vec2(0.0, e));
    gl_FragColor = vec4(normalize(vec3(-dx * 5.0, -dy * 5.0, 1.0)) * 0.5 + 0.5, h);
  } else {
    vec3 b = block(vUv);
    float id = h1(b.yz + 21.0);
    float stain = fbm(vUv + 0.2, 6.0);
    vec3 c = mix(vec3(0.115, 0.118, 0.122), vec3(0.19, 0.18, 0.168), id);
    c = mix(c, vec3(0.13, 0.15, 0.12), smoothstep(0.5, 0.75, stain) * 0.7);
    c *= 0.35 + 0.8 * smoothstep(0.1, 1.1, h);
    c *= 0.75 + 0.5 * fbm(vUv, 48.0);
    float rough = 0.8 + 0.2 * fbm(vUv + 0.8, 12.0) - 0.3 * smoothstep(0.58, 0.72, stain);
    gl_FragColor = vec4(c, rough);
  }
}
`;

/* Carved channel that fills with soulfire up to uHead (in pixels) */
export const veinFragment = `
varying vec2 vUv;
varying vec3 vWorld;
uniform float uTime, uHead, uWidth, uBreak;
${noise}
void main() {
  float s = vUv.x;
  float d = (vUv.y - 0.5) * uWidth;
  d += (noise(vec2(s * 0.022, 1.0)) - 0.5) * 20.0 + (noise(vec2(s * 0.09, 5.0)) - 0.5) * 7.0;
  float w = 2.6 + 3.2 * noise(vec2(s * 0.03, 9.0));
  float a = abs(d);
  // hairline splits beside the main crack
  float side = abs(d - (noise(vec2(s * 0.016, 20.0)) - 0.5) * 60.0);
  float split = smoothstep(1.6, 0.3, side) * smoothstep(0.45, 0.7, noise(vec2(s * 0.01, 31.0)));
  float carved = max(smoothstep(w + 4.0, w - 1.0, a), split * 0.7);
  float lit = smoothstep(uHead + 6.0, uHead - 50.0, s);
  float flow = fbm(vec2(s * 0.02 - uTime * 1.5, d * 0.09));
  float heat = smoothstep(w + 1.0, 0.0, a) * (0.5 + 1.1 * flow) + split * 0.4;
  float near = exp(-max(uHead - s, 0.0) / 420.0);
  vec3 fire = mix(vec3(0.02, 0.16, 0.7), vec3(0.35, 0.85, 1.6), heat) * heat * (0.55 + near * 2.0);
  fire += vec3(0.03, 0.17, 0.5) * exp(-a / 13.0) * (0.22 + near * 0.4);
  float edge = smoothstep(0.5, 0.36, abs(vUv.y - 0.5));
  gl_FragColor = vec4(fire * lit * edge, carved * 0.88 * edge * step(-uBreak, vWorld.y));
}
`;

export const flameFragment = `
varying vec2 vUv;
uniform float uTime, uSeed;
uniform vec3 uHot, uCool;
${noise}
void main() {
  vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);
  float t = uTime * 1.5 + uSeed * 13.0;
  float n = fbm(vec2(p.x * 2.2 + uSeed, p.y * 2.6 - t));
  float m = fbm(vec2(p.x * 5.0, p.y * 5.0 - t * 1.9));
  p.x += (n - 0.5) * 0.95 * p.y;
  float body = 1.0 - length(vec2(p.x * (1.9 + p.y * 1.6), (p.y - 0.18) * (p.y < 0.18 ? 6.0 : 1.22)));
  float f = body + (m - 0.5) * 1.5 * (0.2 + p.y) + (n - 0.5) * 0.5 * p.y;
  float core = smoothstep(0.22, 0.95, f);
  float rim = smoothstep(0.0, 0.3, f);
  vec3 c = uCool * rim * (0.35 + 0.65 * smoothstep(0.0, 0.6, f)) + uHot * core * core * 1.5;
  c *= smoothstep(1.0, 0.7, vUv.y) * smoothstep(0.0, 0.08, vUv.y);
  gl_FragColor = vec4(c, rim * 0.25);
}
`;

export const glowFragment = `
varying vec2 vUv;
uniform vec3 uColor;
uniform float uPower;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float g = pow(max(1.0 - d, 0.0), 2.6);
  gl_FragColor = vec4(uColor * g * uPower, 0.0);
}
`;

// The sun behind an idea
export const raysFragment = `
varying vec2 vUv;
uniform vec3 uColor;
uniform float uPower, uTime;
void main() {
  vec2 p = vUv - 0.5;
  float d = length(p) * 2.0, a = atan(p.y, p.x);
  float rays = 0.5 + 0.28 * sin(a * 9.0 + uTime * 0.25)
    + 0.22 * sin(a * 14.0 - uTime * 0.17);
  float g = pow(max(1.0 - d, 0.0), 2.0) * (0.25 + 1.1 * rays * rays);
  gl_FragColor = vec4(uColor * g * uPower, 0.0);
}
`;

export const novaFragment = `
varying vec2 vUv;
uniform float uAge, uCold;
${noise}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = length(p);
  float r = 1.0 - pow(1.0 - uAge, 3.0);
  float n = fbm(vec2(atan(p.y, p.x) * 3.0, d * 6.0 - uAge * 5.0));
  float ring = exp(-abs(d - r * 0.86 - (n - 0.5) * 0.12) * 32.0);
  float trail = smoothstep(r, r - 0.55, d) * step(d, r) * n * 0.0;
  vec3 c = mix(vec3(1.5, 0.35, 0.05), vec3(2.6, 1.5, 0.6), ring) * (ring * (0.5 + n) + trail);
  c = mix(c, c.bgr * vec3(0.8, 0.9, 1.2), uCold);
  gl_FragColor = vec4(c * pow(1.0 - uAge, 1.5) * step(d, 1.0), 0.0);
}
`;

/* Mist and clouds are soft, so they are worked out at the corners of a fine
   grid instead of in every pixel */
export const fogVertex = `
varying vec2 vUv;
varying float vMist;
uniform float uTime;
${noise}
void main() {
  vUv = uv;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec2 p = w.xy * 0.0021;
  vMist = fbm(p + vec2(uTime * 0.035, fbm(p * 1.7 - uTime * 0.03) * 1.3));
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const fogFragment = `
varying vec2 vUv;
varying float vMist;
void main() {
  float a = smoothstep(0.42, 0.85, vMist) * 0.4;
  // the light does not reach the corners of the screen
  float dark = smoothstep(0.24, 0.62, length((vUv - 0.5) * vec2(1.05, 0.95))) * 0.86;
  gl_FragColor = vec4(vec3(0.03, 0.036, 0.046) * a * (1.0 - dark), max(a * 0.75, dark));
}
`;

export const emberVertex = `
attribute vec4 seed;
uniform float uTime, uTop, uHeight, uWidth, uScale;
varying float vLife;
void main() {
  float speed = 22.0 + seed.z * 55.0;
  float y = mod(seed.y * uHeight + uTime * speed - uTop, uHeight);
  float x = seed.x * uWidth + sin(uTime * (0.4 + seed.w) + seed.z * 40.0) * 34.0;
  vec4 mv = viewMatrix * vec4(x, uTop + y - uHeight, 30.0 + seed.w * 160.0, 1.0);
  vLife = (0.45 + 0.55 * sin(uTime * (2.0 + seed.w * 5.0) + seed.x * 60.0)) * (1.0 - y / uHeight);
  gl_PointSize = (1.6 + seed.z * 3.4) * uScale;
  gl_Position = projectionMatrix * mv;
}
`;

export const emberFragment = `
varying float vLife;
uniform float uCold;
void main() {
  float g = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(mix(vec3(3.2, 1.05, 0.22), vec3(0.3, 1.1, 3.2), uCold) * g * vLife, 0.0);
}
`;

/* Glass globe of liquid in a forged ring */
export const globeFragment = `
varying vec2 vUv;
uniform float uTime, uLevel;
uniform vec3 uColor;
${noise}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float R = 0.8;
  float px = fwidth(r);
  vec3 c = vec3(0.0);
  vec2 q = p / R;
  float z = sqrt(max(1.0 - dot(q, q), 0.0));
  float top = uLevel * 2.0 - 1.0 + sin(q.x * 5.0 + uTime * 1.6) * 0.022 + sin(q.x * 9.0 - uTime * 2.3) * 0.012;
  vec2 s = q / (0.55 + z * 0.75);
  float swirl = fbm(s * 2.4 + vec2(fbm(s * 2.0 + uTime * 0.16) * 2.2, -uTime * 0.13));
  float wet = smoothstep(0.012, -0.012, q.y - top);
  vec3 liquid = uColor * (0.12 + 1.5 * swirl * swirl + 0.55 * smoothstep(0.62, 0.75, swirl));
  liquid *= 0.3 + 0.95 * z;
  liquid += uColor * smoothstep(0.05, 0.0, abs(q.y - top)) * 0.8 * z;
  c = mix(vec3(0.02, 0.018, 0.018) + 0.05 * pow(1.0 - z, 2.0), liquid, wet);
  c += vec3(1.0, 0.95, 0.88) * pow(smoothstep(0.42, 0.0, length(q - vec2(-0.36, 0.5))), 2.0) * 0.5;
  c += vec3(0.6) * smoothstep(0.1, 0.0, abs(length(q - vec2(0.05, 0.05)) - 0.86)) * smoothstep(0.2, -0.9, q.y + q.x * 0.4) * 0.14;
  // ring: a half-round metal band with notches
  float band = (r - 0.89) / 0.1;
  float inRing = smoothstep(1.0 + px * 10.0, 1.0, abs(band));
  float ang = atan(p.y, p.x);
  vec3 n = normalize(vec3(p / max(r, 0.001) * band, sqrt(max(1.0 - band * band, 0.02))));
  float notch = smoothstep(0.9, 1.0, abs(sin(ang * 8.0)));
  float light = max(dot(n, normalize(vec3(-0.5, 0.8, 0.5))), 0.0);
  vec3 metal = vec3(0.36, 0.25, 0.14) * (0.06 + light * 1.1 + pow(light, 14.0) * 1.8);
  metal *= (0.65 + 0.6 * fbm(p * 14.0)) * (1.0 - notch * 0.65);
  c = mix(c, metal, inRing * step(R, r + 0.012));
  float a = smoothstep(0.99, 0.99 - px * 1.5, r);
  gl_FragColor = vec4(pow(c, vec3(0.75)) * a, a);
}
`;

/* What is behind the wall: deep sky and a living network. The part near
   uLight, the pointer or the hero, wakes up. */
export const voidVertex = `
varying vec3 vWorld;
varying vec2 vSky;
uniform float uTime, uView;
${noise}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vec2 far = vec2(w.x, w.y - uView * 0.55);
  vSky = vec2(fbm(far * 0.0016 + fbm(far * 0.0011 + uTime * 0.008) * 1.6),
    fbm(far * 0.0009 + 5.0));
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const voidFragment = `
varying vec3 vWorld;
varying vec2 vSky;
uniform float uTime, uView;
uniform vec2 uLight;
${noise}
vec2 node(vec2 id) {
  float a = hash(id), b = hash(id + 7.7 + a);
  return id + 0.5 + 0.38 * sin(uTime * 0.3 * (0.4 + a) + 6.28 * vec2(a, b));
}
void link(vec2 p, vec2 a, vec2 b, inout float line, inout float pulse) {
  vec2 pa = p - a, ba = b - a;
  float len = length(ba);
  float h = clamp(dot(pa, ba) / (len * len), 0.0, 1.0);
  float d = length(pa - ba * h);
  float on = smoothstep(1.35, 0.7, len);
  line += smoothstep(0.013, 0.002, d) * on;
  float s = hash(floor(a * 9.0) + floor(b * 5.0));
  float run = fract(uTime * (0.12 + 0.2 * s) + s) * 1.6 - 0.3;
  pulse += smoothstep(0.03, 0.0, d) * smoothstep(0.09, 0.0, abs(h - run)) * on * step(0.45, s);
}
float stars(vec2 p, float size) {
  vec2 id = floor(p), f = fract(p) - 0.5;
  float a = hash(id), b = hash(id + 3.3);
  f += (vec2(a, b) - 0.5) * 0.8;
  return smoothstep(size, 0.0, length(f)) * step(0.8, hash(id + 9.1)) * (0.5 + 0.5 * sin(uTime * (1.0 + a * 3.0) + b * 40.0));
}
void main() {
  vec2 w = vWorld.xy;
  vec2 far = vec2(w.x, w.y - uView * 0.55);
  float cloud = vSky.x;
  float tone = vSky.y;
  vec3 c = vec3(0.004, 0.007, 0.016);
  c += mix(vec3(0.03, 0.13, 0.42), vec3(0.27, 0.07, 0.42), smoothstep(0.35, 0.65, tone)) * pow(cloud, 3.6) * 0.62;
  c += vec3(0.7, 0.85, 1.2) * (0.8 * stars(far * 0.017, 0.055) + 0.4 * stars(far * 0.033 + 11.0, 0.08));
  vec2 p = w / 215.0;
  vec2 id = floor(p);
  vec2 n[9];
  for (int i = 0; i < 9; i++) n[i] = node(id + vec2(float(i % 3) - 1.0, float(i / 3) - 1.0));
  float line = 0.0, pulse = 0.0, dots = 0.0;
  for (int i = 0; i < 9; i++) {
    if (i != 4) link(p, n[4], n[i], line, pulse);
    dots += smoothstep(0.05, 0.0, length(p - n[i])) + 0.25 * smoothstep(0.2, 0.0, length(p - n[i]));
  }
  link(p, n[1], n[3], line, pulse);
  link(p, n[1], n[5], line, pulse);
  link(p, n[7], n[3], line, pulse);
  link(p, n[7], n[5], line, pulse);
  float awake = exp(-length(w - uLight) / 260.0);
  c += vec3(0.1, 0.42, 1.25) * line * (0.05 + awake * 0.8);
  c += vec3(0.5, 1.1, 2.4) * pulse * (0.28 + awake * 1.2);
  c += vec3(0.25, 0.7, 1.7) * dots * (0.08 + awake * 0.7);
  c += vec3(0.012, 0.035, 0.09) * awake;
  gl_FragColor = vec4(c, 1.0);
}
`;

/* A swirl of light: the way to the next gate */
export const portalFragment = `
varying vec2 vUv;
uniform float uTime, uPower, uCold;
${noise}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = length(p);
  float a = atan(p.y, p.x);
  float turn = d * 5.0 - uTime * 1.3;
  float swirl = fbm(mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p * 2.6);
  float edge = 0.7 + 0.05 * sin(a * 3.0 + uTime * 2.0);
  float rim = exp(-abs(d - edge) * 17.0) * (0.7 + swirl);
  float hole = smoothstep(edge, edge - 0.2, d);
  float light = hole * pow(swirl, 1.6) * 1.5 * smoothstep(0.0, 0.55, d);
  vec3 c = vec3(2.6, 1.2, 0.3) * rim + vec3(1.7, 0.5, 0.12) * light;
  c = mix(c, c.bgr, uCold) * smoothstep(1.0, 0.85, d);
  gl_FragColor = vec4(c * uPower, hole * 0.85 * uPower);
}
`;

/* Where a blow is about to land: a disc that fills up, or a lane */
/* A beam from left to right. uAge: how far it has got (0 to 1), uPower: how
   strong it is */
export const beamFragment = `
varying vec2 vUv;
uniform float uTime, uAge, uPower;
${noise}
void main() {
  float x = vUv.x;
  float y = abs(vUv.y * 2.0 - 1.0);
  float n = noise(vec2(x * 7.0 - uTime * 16.0, vUv.y * 4.0));
  float wide = (0.3 + 0.16 * n) * (0.55 + 0.45 * x);
  float core = smoothstep(wide * 0.6, 0.0, y);
  float body = smoothstep(wide * 1.5, 0.0, y);
  float halo = pow(max(0.0, 1.0 - y), 3.0) * 0.35;
  float front = step(x, uAge) * smoothstep(0.0, 0.03, x);
  vec3 c = vec3(3.4, 2.9, 2.0) * core + vec3(3.0, 0.75, 0.14) * body + vec3(1.6, 0.25, 0.05) * halo;
  gl_FragColor = vec4(c * front * uPower * (0.8 + 0.4 * n), 0.0);
}
`;
export const warnFragment = `
varying vec2 vUv;
uniform float uAge, uLane;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float d = length(p);
  float disc = smoothstep(1.0, 0.97, d) *
    (smoothstep(0.93, 0.98, d) * 1.4 + step(d, uAge) * 0.24 + smoothstep(0.05, 0.0, abs(d - uAge)) * 0.8);
  float arrow = fract(vUv.x * 5.0 - abs(p.y) * 0.5 - uAge * 3.0);
  float lane = smoothstep(1.0, 0.85, abs(p.y)) *
    (smoothstep(0.86, 0.96, abs(p.y)) + smoothstep(0.55, 1.0, arrow) * 0.5) * (1.0 - vUv.x * 0.7);
  vec3 c = vec3(2.4, 0.3, 0.08) * mix(disc, lane, uLane);
  gl_FragColor = vec4(c * (0.55 + 0.6 * uAge), 0.0);
}
`;
