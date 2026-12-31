import * as THREE from "three";

const PAD = 14;

/* Squared distance along one line, Felzenszwalb & Huttenlocher */
function line(f, n, out, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s;
    do {
      const r = v[k];
      s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r);
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

function distanceInside(alpha, w, h) {
  const FAR = 1e8;
  const grid = new Float32Array(w * h);
  for (let i = 0; i < grid.length; i++)
    grid[i] = alpha[i * 4 + 3] > 127 ? FAR : 0;
  const size = Math.max(w, h);
  const f = new Float32Array(size);
  const d = new Float32Array(size);
  const v = new Int32Array(size);
  const z = new Float32Array(size + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    line(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    line(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = Math.sqrt(d[x]);
  }
  return grid;
}

function soften(src, w, h) {
  const out = new Float32Array(src.length);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      out[i] =
        (src[i] * 4 +
          (src[i - 1] + src[i + 1] + src[i - w] + src[i + w]) * 2 +
          src[i - w - 1] +
          src[i - w + 1] +
          src[i + w - 1] +
          src[i + w + 1]) /
        16;
    }
  }
  return out;
}

/* Every word of an element with its position on the page */
function words(el, origin) {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const found = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const pattern = /\S+/g;
    let match;
    while ((match = pattern.exec(node.data))) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const r = range.getBoundingClientRect();
      found.push({
        text: match[0],
        x: r.left - origin.left,
        y: r.top - origin.top
      });
    }
  }
  return found;
}

/* Turns a heading into chiselled metal: the distance to the letter's edge is
   its height, which gives the ridge down the middle of every stroke. */
export function forge(el, origin, scale, tint = [255, 212, 138]) {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  const fontSize = parseFloat(style.fontSize);
  const pad = PAD + fontSize * 0.25;
  const left = box.left - origin.left - pad;
  const top = box.top - origin.top - pad;
  const width = box.width + pad * 2;
  const height = box.height + pad * 2;
  const w = Math.ceil(width * scale);
  const h = Math.ceil(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", {willReadFrequently: true});
  ctx.scale(scale, scale);
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing;
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  const ascent = ctx.measureText("H").fontBoundingBoxAscent;
  words(el, origin).forEach(({text, x, y}) =>
    ctx.fillText(text, x - left, y - top + ascent)
  );
  const image = ctx.getImageData(0, 0, w, h);
  let d = distanceInside(image.data, w, h);
  // Large letters need more smoothing to hide the steps of the pixel grid
  const passes = Math.min(9, Math.max(2, Math.round((fontSize * scale) / 45)));
  for (let i = 0; i < passes; i++) d = soften(d, w, h);

  const normal = new Uint8ClampedArray(w * h * 4);
  const color = image.data;
  const rim = fontSize * scale * 0.012;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      if (!color[p + 3]) {
        // Keep the metal colour under the edge so it blends without a halo
        color[p] = tint[0] * 0.16;
        color[p + 1] = tint[1] * 0.13;
        color[p + 2] = tint[2] * 0.12;
        normal[p] = normal[p + 1] = 128;
        normal[p + 2] = normal[p + 3] = 255;
        continue;
      }
      const grit = Math.sin(x * 0.61 + y * 1.7) * Math.sin(x * 1.31 - y * 0.47);
      const nx = -((d[i + 1] || 0) - (d[i - 1] || 0)) * 0.62 + grit * 0.05;
      const ny = ((d[i + w] || 0) - (d[i - w] || 0)) * 0.62 + grit * 0.05;
      const len = Math.hypot(nx, ny, 1);
      normal[p] = (nx / len) * 127 + 128;
      normal[p + 1] = (ny / len) * 127 + 128;
      normal[p + 2] = (1 / len) * 127 + 128;
      normal[p + 3] = 255;
      const wear = Math.min(1, 0.22 + (d[i] / rim) * 0.3);
      color[p] = tint[0] * wear;
      color[p + 1] = tint[1] * wear;
      color[p + 2] = tint[2] * wear;
    }
  }
  ctx.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const other = document.createElement("canvas");
  other.width = w;
  other.height = h;
  other.getContext("2d").putImageData(new ImageData(normal, w, h), 0, 0);
  const normalMap = new THREE.CanvasTexture(other);
  [map, normalMap].forEach(t => {
    t.anisotropy = 4;
  });
  // Soft darkness around the letters, to part them from what is behind
  const small = 0.5;
  const dark = document.createElement("canvas");
  dark.width = Math.ceil(width * small);
  dark.height = Math.ceil(height * small);
  const soft = dark.getContext("2d");
  soft.shadowColor = "#000";
  soft.shadowBlur = Math.min(pad * 0.8, 26) * small;
  soft.drawImage(canvas, 0, 0, dark.width, dark.height);
  soft.drawImage(canvas, 0, 0, dark.width, dark.height);
  const shade = new THREE.CanvasTexture(dark);
  return {map, normalMap, shade, fontSize, left, top, width, height};
}
