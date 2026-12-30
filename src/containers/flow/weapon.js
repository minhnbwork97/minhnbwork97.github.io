import * as THREE from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* The great sword that Act I makes and the hero carries from then on. It
   points up (+y), the hand is at 0 and the flat of the blade faces z.
   raw    blunt black iron, straight from the anvil
   sharp  ground: the bevels are bright, the runes still dark
   awake  the runes burn
   Also here: what else a smith has in his hands. */
const FROM = 11;
export const PIECE = 17.75; // length of a quarter of the blade
export const TIP = FROM + PIECE * 4;
export const POMMEL = 13;
export const pieceAt = i => FROM + PIECE * (i + 0.5);
export const SWORDS = ["raw", "sharp", "awake"];

const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Half the width of the blade: two hooks above the guard, then long and slim
const half = y => {
  if (y > 68) return 3.05 * Math.pow(Math.max(0, (TIP - y) / (TIP - 68)), 0.8);
  const slim = mix(3.9, 3.05, step(18, 68, y));
  if (y < 15) return 2.9;
  if (y < 19.5) return mix(2.9, 7.4, Math.pow((y - 15) / 4.5, 1.6));
  if (y < 20.2) return mix(7.4, slim, (y - 19.5) / 0.7);
  return slim;
};
const groove = y => step(12, 16, y) * (1 - step(56, 64, y));

const surface = quads => {
  const spots = [];
  const uvs = [];
  quads.forEach(([a, b, c, d]) =>
    [a, b, c, a, c, d].forEach(p => {
      spots.push(...p);
      uvs.push(p[0] / 14 + 0.5, p[1] / 40);
    })
  );
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
};
// Cross sections of quarter i, as distances from the middle to one edge
const sections = i => {
  const rows = [];
  for (let y = FROM + PIECE * i; y < FROM + PIECE * (i + 1) - 0.01; y += 0.71)
    rows.push(y);
  rows.push(FROM + PIECE * (i + 1));
  return rows.map(y => {
    const w = Math.max(0.01, half(y));
    const t = Math.min(1.9, w * 0.62);
    const k = groove(y);
    // Every face leans a little, so each one catches the light differently
    return {
      y,
      line: [
        [0, t * (1 - 0.66 * k)],
        [0.5 * k + 0.01, t * (1 - 0.66 * k)],
        [0.95 * k + 0.02, t * (1 - 0.06 * k)],
        [w * 0.56, t * 0.62],
        [w, 0]
      ]
    };
  });
};
// Both sides and both faces between two of those lines
const blade = (i, from, to) => {
  const rows = sections(i);
  const quads = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let n = from; n < to; n++) {
      [1, -1].forEach(sx =>
        [1, -1].forEach(sz => {
          const at = (row, k) => [
            row.line[k][0] * sx,
            row.y,
            row.line[k][1] * sz
          ];
          const quad = [
            at(rows[r], n),
            at(rows[r], n + 1),
            at(rows[r + 1], n + 1),
            at(rows[r + 1], n)
          ];
          quads.push(sx * sz > 0 ? quad : quad.reverse());
        })
      );
    }
  }
  return surface(quads);
};
const plain = g => (g.index ? g.toNonIndexed() : g);
const at = (g, x, y, z = 0) => plain(g.translate(x, y, z));

const guard = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 5.6);
  [1, -1].forEach(side => {
    const line = [
      [2.4, 5.8],
      [8.5, 7.6],
      [15, 14.6], // the point
      [10, 10],
      [5.2, 9.2],
      [2.8, 10.6]
    ];
    (side > 0 ? line : line.reverse()).forEach(([x, y]) =>
      s.lineTo(x * side, y)
    );
    if (side > 0) s.lineTo(0, 11.6);
  });
  s.closePath();
  return plain(
    new THREE.ExtrudeGeometry(s, {
      depth: 1.8,
      bevelSize: 0.55,
      bevelThickness: 0.9,
      bevelSegments: 1
    }).translate(0, 0, -0.9)
  );
};
// Angular signs cut into the groove, on both faces
const runes = i => {
  const SIGNS = [
    [
      [-0.5, 0, 0.5, 1.6],
      [0.5, 1.6, -0.5, 3.2]
    ],
    [
      [0, 0, 0, 3.2],
      [0, 1.6, 0.6, 2.8]
    ],
    [
      [-0.5, 0, 0.5, 3.2],
      [0.5, 0, -0.5, 3.2]
    ],
    [
      [0, 0, 0, 3.2],
      [-0.6, 2.4, 0, 1.4]
    ]
  ];
  const out = [];
  for (let n = 0; n < 4; n++) {
    const y = FROM + PIECE * i + 1.6 + n * 4.3;
    if (y > 56 || y < 15) continue;
    SIGNS[(n + i) % 4].forEach(([ax, ay, bx, by]) =>
      [1, -1].forEach(side => {
        const long = Math.hypot(bx - ax, by - ay);
        const g = new THREE.BoxGeometry(0.3, long, 0.12);
        g.rotateZ(-Math.atan2(bx - ax, by - ay));
        out.push(at(g, (ax + bx) / 2, y + (ay + by) / 2, side * 0.7));
      })
    );
  }
  return out;
};

// [look, geometry] of everything but the blade
const hilt = () => [
  ["iron", guard()],
  ["leather", at(new THREE.CylinderGeometry(1.25, 1.35, 15, 12), 0, -2)],
  ...Array.from({length: 13}, (_, n) => [
    "leather",
    at(
      new THREE.TorusGeometry(1.36, 0.26, 5, 14)
        .rotateX(Math.PI / 2)
        .rotateZ(0.22),
      0,
      -8.8 + n * 1.12
    )
  ]),
  ["brass", at(new THREE.CylinderGeometry(1.9, 1.6, 1, 12), 0, 5.4)],
  ["brass", at(new THREE.CylinderGeometry(1.5, 1.9, 1, 12), 0, -9.8)],
  ["iron", at(new THREE.CylinderGeometry(1.6, 2.7, 1.6, 8), 0, -10.9)],
  ["iron", at(new THREE.ConeGeometry(2.7, 3, 8).rotateX(Math.PI), 0, -13.2)]
];
const quarter = i => [
  ["steel", blade(i, 0, 3)],
  ["edge", blade(i, 3, 4)],
  ...runes(i).map(g => ["rune", g])
];

// Layers of folded steel, with scratches along the blade
const folded = () => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const c = canvas.getContext("2d");
  c.fillStyle = "#a9afb8";
  c.fillRect(0, 0, 256, 512);
  // Hammer marks, then fine lines from the grindstone
  for (let n = 0; n < 230; n++) {
    const x = (n * 67) % 256;
    const y = (n * 131) % 512;
    const r = 7 + ((n * 11) % 17);
    const spot = c.createRadialGradient(x, y, 0, x, y, r);
    const dark = n % 3;
    spot.addColorStop(0, dark ? "rgba(48,50,58,.34)" : "rgba(236,240,246,.3)");
    spot.addColorStop(1, "rgba(120,124,132,0)");
    c.fillStyle = spot;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let n = 0; n < 170; n++) {
    const x = (n * 97) % 256;
    const y = (n * 211) % 512;
    c.strokeStyle = n % 2 ? "rgba(255,255,255,.2)" : "rgba(20,20,26,.3)";
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + ((n * 13) % 26) - 13, y + 12 + ((n * 7) % 40));
    c.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
};

/* The materials of all three states. What is raw is black all over. */
export function swordLooks(own) {
  const map = own(folded());
  const metal = extra =>
    own(
      new THREE.MeshStandardMaterial({
        metalness: 0.85,
        envMapIntensity: 1.5,
        ...extra
      })
    );
  const scale = metal({
    map,
    // Blue against the warm light of the forge, or it looks like wood
    color: "#b2c4e4",
    metalness: 0.64,
    roughness: 0.42,
    envMapIntensity: 1.9,
    emissiveMap: map,
    bumpMap: map,
    bumpScale: 1.6,
    side: THREE.DoubleSide
  });
  const bevel = metal({
    color: "#c3d0e6",
    metalness: 0.6,
    roughness: 0.34,
    envMapIntensity: 2,
    side: THREE.DoubleSide
  });
  const steel = metal({
    map,
    color: "#aeb8c8",
    metalness: 0.7,
    roughness: 0.3,
    side: THREE.DoubleSide
  });
  const edge = metal({
    color: "#ffffff",
    metalness: 0.55,
    roughness: 0.2,
    envMapIntensity: 2.4,
    emissive: "#9db8dd",
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide
  });
  const iron = metal({color: "#a3a9b6", roughness: 0.4, metalness: 0.5});
  const brass = metal({color: "#a8813f", roughness: 0.36});
  const leather = metal({color: "#6b3a2c", roughness: 0.8, metalness: 0});
  const dark = metal({color: "#1b1e26", roughness: 0.7});
  const fire = own(
    new THREE.MeshBasicMaterial({color: new THREE.Color(0.7, 2.4, 4.4)})
  );
  const common = {iron, brass, leather};
  return {
    raw: {...common, steel: scale, edge: bevel, rune: scale},
    sharp: {...common, steel, edge, rune: dark},
    awake: {...common, steel, edge, rune: fire}
  };
}

const merged = (own, parts) => {
  const names = [...new Set(parts.map(p => p[0]))];
  return names.map(look => {
    const mine = parts.filter(p => p[0] === look).map(p => p[1]);
    const g = own(mergeGeometries(mine));
    mine.forEach(m => m.dispose());
    return [look, g];
  });
};

/* The sword for the hand: for each state [geometry, material]s */
export function forgeSword(own) {
  const looks = swordLooks(own);
  const parts = merged(own, [...hilt(), ...[0, 1, 2, 3].flatMap(quarter)]);
  return Object.fromEntries(
    SWORDS.map(state => [
      state,
      parts.map(([look, geometry]) => [geometry, looks[state][look]])
    ])
  );
}

/* A sword in quarters that can lie loose and glow each on its own */
export function createSword(own, state) {
  const looks = swordLooks(own)[state];
  const group = new THREE.Group();
  const put = (parent, geometry, material, y = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.position.y = y;
    parent.add(mesh);
  };
  merged(own, hilt()).forEach(([look, g]) => put(group, g, looks[look]));
  const quarters = [0, 1, 2, 3].map(i => {
    const holder = new THREE.Group();
    holder.position.y = pieceAt(i);
    group.add(holder);
    const steel = own(looks.steel.clone());
    const edge = own(looks.edge.clone());
    merged(own, quarter(i)).forEach(([look, g]) =>
      put(
        holder,
        g,
        look === "edge"
          ? edge
          : looks[look] === looks.steel
          ? steel
          : looks[look],
        -pieceAt(i)
      )
    );
    return {holder, steel, edge};
  });
  return {group, quarters};
}

/* Ore: broken dark rock, a vein of metal through it, and what has grown out
   of the vein. Four kinds, one for each skill: nuggets of copper, cubes of
   gold, and two with long crystals. */
export const VEINS = ["#ff7a35", "#ffc34d", "#5fd6c0", "#7fa8ff"];
export function createOre(own) {
  const rock = own(
    new THREE.MeshStandardMaterial({
      color: "#6d6561",
      roughness: 0.78,
      metalness: 0.2,
      flatShading: true
    })
  );
  const UP = new THREE.Vector3(0, 1, 0);
  return VEINS.map((color, kind) => {
    const chance = n => {
      const v = Math.sin((n + kind * 37) * 91.7 + 4.1) * 43758.5;
      return v - Math.floor(v);
    };
    // Rough planes cut the lump, that gives it edges
    const planes = Array.from({length: 15}, (_, n) => {
      const y = 1 - ((n + 0.5) / 15) * 2;
      const a = n * 2.4 + kind;
      const r = Math.sqrt(1 - y * y);
      return {
        way: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
        far: 6.6 + chance(n) * 2.6
      };
    });
    const reach = way =>
      planes.reduce((far, plane) => {
        const lean = way.dot(plane.way);
        return lean > 0.05 ? Math.min(far, plane.far / lean) : far;
      }, 11);
    const surface = way => {
      const far = reach(way);
      return new THREE.Vector3(
        way.x * far * 1.2,
        way.y * far * 0.88,
        way.z * far
      );
    };
    const ball = new THREE.IcosahedronGeometry(1, 7);
    const from = ball.getAttribute("position");
    const [stone, vein] = [[], []];
    const [a, b, c, m] = [0, 1, 2, 3].map(() => new THREE.Vector3());
    // How far from the middle of the vein, which winds around the lump
    const off = p =>
      Math.abs(
        p.y * 0.8 +
          p.x * 0.45 -
          0.12 +
          0.16 * Math.sin(p.x * 5 + kind * 2) +
          0.12 * Math.sin(p.z * 7 + kind)
      );
    for (let i = 0; i < from.count; i += 3) {
      [a, b, c].forEach((p, n) => p.fromBufferAttribute(from, i + n));
      m.copy(a).add(b).add(c).normalize();
      const rich = off(m) < 0.1;
      [a, b, c].forEach(p => {
        const q = surface(p.normalize());
        if (rich) q.multiplyScalar(1.035);
        (rich ? vein : stone).push(q.x, q.y, q.z);
      });
    }
    ball.dispose();
    const faces = list => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
      g.computeVertexNormals();
      return g;
    };
    // What grows out of it: in three groups, the middle one the biggest
    const parts = [faces(vein)];
    [
      [0.35, 0.62, 0.7, 1],
      [-0.75, 0.5, 0.45, 0.72],
      [0.8, -0.1, -0.6, 0.72],
      [-0.4, 0.3, -0.85, 0.8]
    ].forEach(([x, y, z, big], group) => {
      const way = new THREE.Vector3(x, y, z).normalize();
      const count = group ? 4 : 6;
      for (let n = 0; n < count; n++) {
        const id = group * 10 + n;
        const lean = n ? 0.34 : 0;
        const out = way
          .clone()
          .add(
            new THREE.Vector3(
              Math.cos(n * 2.1 + group),
              Math.sin(n * 2.9),
              Math.sin(n * 2.1 + group)
            ).multiplyScalar(lean)
          )
          .normalize();
        const k = big * (n ? 0.6 + chance(id) * 0.35 : 1.1);
        let g;
        if (kind === 0) {
          g = new THREE.IcosahedronGeometry(2.7 * k, 0);
          g.scale(1.2, 0.85, 1);
        } else if (kind === 1) {
          g = new THREE.BoxGeometry(4 * k, 4 * k, 4 * k).toNonIndexed();
          g.rotateY(n).translate(0, 0.9 * k, 0);
        } else {
          const long = (kind === 2 ? 6 : 7.6) * k;
          const wide = (kind === 2 ? 1.6 : 1.25) * k;
          const shaft = new THREE.CylinderGeometry(wide, wide * 0.85, long, 6);
          const tip = new THREE.ConeGeometry(wide, wide * 2, 6);
          tip.translate(0, long / 2 + wide, 0);
          g = mergeGeometries([shaft, tip]).toNonIndexed();
          g.translate(0, long * 0.3, 0);
          shaft.dispose();
          tip.dispose();
        }
        const p = surface(out).multiplyScalar(0.95);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, out));
        g.translate(p.x, p.y, p.z);
        g.deleteAttribute("uv");
        parts.push(g);
      }
    });
    const metal = own(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).offsetHSL(0, 0.12, -0.12),
        emissive: color,
        emissiveIntensity: 0.3,
        metalness: kind < 2 ? 0.85 : 0.35,
        roughness: kind < 2 ? 0.3 : 0.12,
        envMapIntensity: 1.1,
        flatShading: true
      })
    );
    const veins = own(mergeGeometries(parts));
    parts.forEach(g => g.dispose());
    return [
      [own(faces(stone)), rock],
      [veins, metal]
    ];
  });
}

/* The hammer; its head lies across, one face towards -z */
export function createHammer(own) {
  const wood = own(
    new THREE.MeshStandardMaterial({color: "#6b4326", roughness: 0.8})
  );
  const iron = own(
    new THREE.MeshStandardMaterial({
      color: "#7d838e",
      metalness: 0.8,
      roughness: 0.4,
      envMapIntensity: 1.4
    })
  );
  return [
    [
      own(new THREE.CylinderGeometry(1.15, 1.35, 36, 10).translate(0, 11, 0)),
      wood
    ],
    [own(new THREE.BoxGeometry(7.5, 8, 17).translate(0, 28, 0)), iron],
    [own(new THREE.BoxGeometry(9, 9, 3).translate(0, 28, -8.5)), iron]
  ];
}
