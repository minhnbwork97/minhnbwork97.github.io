import * as THREE from "three";

/* Sculpting with distance fields: a figure is described as rounded shapes
   that melt into each other, then turned into one mesh (surface nets) with
   its colours, soft shade and bone weights baked in. y up, facing +z. */

export const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
// Much faster than Math.hypot, and this runs millions of times
export const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
export const smooth = (a, b, n) => {
  const t = clamp((n - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// A rod between two points, with a radius at each end
export const rod = (a, b, ra, rb) => {
  const x = b[0] - a[0];
  const y = b[1] - a[1];
  const z = b[2] - a[2];
  const long = x * x + y * y + z * z;
  return (px, py, pz) => {
    const qx = px - a[0];
    const qy = py - a[1];
    const qz = pz - a[2];
    const t = clamp((qx * x + qy * y + qz * z) / long, 0, 1);
    return len(qx - x * t, qy - y * t, qz - z * t) - (ra + (rb - ra) * t);
  };
};
export const egg = (c, r) => (px, py, pz) => {
  const x = (px - c[0]) / r[0];
  const y = (py - c[1]) / r[1];
  const z = (pz - c[2]) / r[2];
  const k0 = len(x, y, z);
  const k1 = len(x / r[0], y / r[1], z / r[2]);
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r);
};
// A round plate or band around the line from a to b
export const disc = (a, b, radius, round = 0.4) => {
  const way = b.map((n, i) => n - a[i]);
  const long = Math.hypot(...way);
  const u = way.map(n => n / long);
  return (px, py, pz) => {
    const x = px - a[0];
    const y = py - a[1];
    const z = pz - a[2];
    const t = x * u[0] + y * u[1] + z * u[2];
    const out = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t));
    const dx = out - radius + round;
    const dy = Math.abs(t - long / 2) - long / 2 + round;
    return (
      Math.min(Math.max(dx, dy), 0) +
      len(Math.max(dx, 0), Math.max(dy, 0)) -
      round
    );
  };
};
export const hoop =
  (c, radius, thick, flat = 1) =>
  (px, py, pz) => {
    const out = len(px - c[0], (pz - c[2]) / flat) - radius;
    return len(out, py - c[1]) - thick;
  };
// Shapes that melt into each other over the distance k
export const melt =
  (k, ...shapes) =>
  (x, y, z) => {
    let d = shapes[0](x, y, z);
    for (let i = 1; i < shapes.length; i++) {
      const e = shapes[i](x, y, z);
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
export const both = make => (x, y, z) => make(Math.abs(x), y, z);

const SIZES = {
  position: 3,
  normal: 3,
  color: 3,
  finish: 3,
  skinIndex: 4,
  skinWeight: 4
};
const geometryOf = shape => {
  const geometry = new THREE.BufferGeometry();
  Object.entries(SIZES).forEach(([name, n]) => {
    // Its maker moves it to a joint afterwards; what is kept must not move along
    const moves = name === "position" || name === "normal";
    const array = moves ? shape[name].slice() : shape[name];
    geometry.setAttribute(name, new THREE.BufferAttribute(array, n));
  });
  geometry.setIndex(new THREE.BufferAttribute(shape.index, 1));
  return geometry;
};

/* Sculpting takes long, so it is done once, and away from the page if there
   is time (sculptor.js). `make` sculpts something in the same order every
   time; if its shapes are known they are used as they are. */
const known = new Map();
let work = null;
export const remember = (name, shapes) => known.set(name, shapes);
export const recall = name => known.get(name);
export function sculpted(name, make) {
  const before = work;
  work = {shapes: [], ready: known.get(name), next: 0};
  try {
    const made = make();
    if (!work.ready) known.set(name, work.shapes);
    return made;
  } finally {
    work = before;
  }
}

/* layers: [{d, color, rough, metal, glow}], the nearest one wins.
   weights(x, y, z, layer) returns [[bone, weight], ...] */
export function sculpt({layers, weights, low, high, cell}) {
  if (work && work.ready) return geometryOf(work.ready[work.next++]);
  const size = low.map((n, i) => Math.ceil((high[i] - n) / cell) + 1);
  const [nx, ny, nz] = size;
  const field = new Float32Array(nx * ny * nz).fill(1);
  // In any small block only a few layers matter
  const nearest = (x, y, z, list) => {
    let d = 1e9;
    for (let i = 0; i < list.length; i++) {
      const e = list[i].d(x, y, z);
      if (e < d) d = e;
    }
    return d;
  };
  const at = (i, j, k) => i + nx * (j + ny * k);
  // Blocks far from any surface are skipped
  const B = 5;
  const far = cell * B * 0.87 * 1.7;
  const lists = new Map();
  const block = (i, j, k) =>
    Math.floor(i / B) + 1000 * (Math.floor(j / B) + 1000 * Math.floor(k / B));
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const x = low[0] + (i + B / 2) * cell;
        const y = low[1] + (j + B / 2) * cell;
        const z = low[2] + (k + B / 2) * cell;
        const each = layers.map(l => l.d(x, y, z));
        const middle = Math.min(...each);
        const list = layers.filter((_, n) => each[n] < middle + far * 2);
        lists.set(block(i, j, k), list);
        const skip = Math.abs(middle) > far;
        for (let c = k; c < Math.min(k + B, nz); c++)
          for (let b = j; b < Math.min(j + B, ny); b++)
            for (let a = i; a < Math.min(i + B, nx); a++)
              field[at(a, b, c)] = skip
                ? middle
                : nearest(
                    low[0] + a * cell,
                    low[1] + b * cell,
                    low[2] + c * cell,
                    list
                  );
      }

  const spots = [];
  const index = [];
  const slot = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++)
          if (field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))] < 0)
            inside++;
        if (!inside || inside === 8) continue;
        // The vertex sits in the middle of the crossings on the cell's edges
        let n = 0;
        const p = [0, 0, 0];
        for (let c = 0; c < 8; c++)
          for (let axis = 0; axis < 3; axis++) {
            if (c & (1 << axis)) continue;
            const from = [c & 1, (c >> 1) & 1, c >> 2];
            const to = [...from];
            to[axis] = 1;
            const d0 = field[at(i + from[0], j + from[1], k + from[2])];
            const d1 = field[at(i + to[0], j + to[1], k + to[2])];
            if (Math.sign(d0) === Math.sign(d1)) continue;
            const t = d0 / (d0 - d1);
            for (let q = 0; q < 3; q++) p[q] += from[q] + (to[q] - from[q]) * t;
            n++;
          }
        slot[at(i, j, k)] = spots.length / 3;
        spots.push(
          low[0] + (i + p[0] / n) * cell,
          low[1] + (j + p[1] / n) * cell,
          low[2] + (k + p[2] / n) * cell
        );
      }
  const step = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k);
        for (let axis = 0; axis < 3; axis++) {
          const a = field[o] < 0;
          const b = field[o + step[axis]] < 0;
          if (a === b) continue;
          const u = step[(axis + 1) % 3];
          const v = step[(axis + 2) % 3];
          const quad = [slot[o], slot[o - u], slot[o - u - v], slot[o - v]];
          if (quad.includes(-1)) continue;
          if (!a) quad.reverse();
          index.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
        }
      }

  const count = spots.length / 3;
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const finish = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const tint = new THREE.Color();
  const e = cell * 0.55;
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [spots[i * 3], spots[i * 3 + 1], spots[i * 3 + 2]];
    const list = lists.get(
      block((x - low[0]) / cell, (y - low[1]) / cell, (z - low[2]) / cell)
    );
    const all = (px, py, pz) => nearest(px, py, pz, list);
    let best = list[0];
    let near = 1e9;
    list.forEach(l => {
      const d = l.d(x, y, z);
      if (d < near) {
        near = d;
        best = l;
      }
    });
    const n = [
      all(x + e, y, z) - all(x - e, y, z),
      all(x, y + e, z) - all(x, y - e, z),
      all(x, y, z + e) - all(x, y, z - e)
    ];
    const long = Math.hypot(...n) || 1;
    const [a, b, c] = n.map(q => q / long);
    normal.set([a, b, c], i * 3);
    // Creases are darker, open edges a little lighter
    const shade =
      clamp(all(x + a * 2.2, y + b * 2.2, z + c * 2.2) / 2.2, 0, 1) * 0.55 +
      clamp(all(x + a * 6, y + b * 6, z + c * 6) / 6, 0, 1) * 0.45;
    const edge = clamp(-all(x - a * 2, y - b * 2, z - c * 2) / 2, 0, 1);
    const paint = typeof best.color === "function" ? best.color(x, y, z) : 0;
    tint.set(paint || best.color);
    const light = best.glow
      ? 1
      : (0.22 + 0.78 * shade) * (1 + (1 - edge) * 0.35);
    color.set([tint.r * light, tint.g * light, tint.b * light], i * 3);
    finish.set([best.rough, best.metal || 0, best.glow || 0], i * 3);
    const bones = weights(x, y, z, best)
      .filter(w => w[1] > 0.001)
      .sort((p, q) => q[1] - p[1])
      .slice(0, 4);
    const sum = bones.reduce((s, w) => s + w[1], 0);
    bones.forEach(([bone, weight], q) => {
      skinIndex[i * 4 + q] = bone;
      skinWeight[i * 4 + q] = weight / sum;
    });
  }
  const Index = count > 65535 ? Uint32Array : Uint16Array;
  const shape = {
    position: new Float32Array(spots),
    normal,
    color,
    finish,
    skinIndex,
    skinWeight,
    index: new Index(index)
  };
  if (work) work.shapes.push(shape);
  return geometryOf(shape);
}

/* The material for a sculpture: roughness, metal and glow (this many times
   brighter than its colour) come from the layers. */
export function sculptMaterial(glow) {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    envMapIntensity: 1.3
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 finish;\nvarying vec3 vFinish;"
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFinish = finish;"
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFinish;")
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = vFinish.x;"
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor = 0.8 * smoothstep(0.4, 0.6, vFinish.y);"
      )
      .replace(
        "#include <opaque_fragment>",
        `float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += vec3(0.3, 0.55, 1.0) * edge * edge * edge * 0.5;
        outgoingLight = mix(outgoingLight, vColor.rgb * ${glow.toFixed(
          1
        )}, smoothstep(0.4, 0.6, vFinish.z));
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => `sculpture ${glow}`;
  return material;
}
