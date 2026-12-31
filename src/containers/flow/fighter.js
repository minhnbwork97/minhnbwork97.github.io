import * as THREE from "three";
import {createHammer, createOre, forgeSword, SWORDS, TIP} from "./weapon";
import {
  both,
  clamp,
  disc,
  egg,
  hoop,
  len,
  melt,
  rod,
  sculpt,
  sculpted,
  smooth
} from "./sculpt";

/* The hero: a hooded fighter with a laptop, sculpted in code and moved by
   poses. A pose says where hips, hands and feet are; the limbs follow. */

const IVORY = "#e9dcc0";
const CRIMSON = "#b0141f";
const NIGHT = "#2a2f45";
const LEATHER = "#5b3621";
const GOLD = "#ffc25e";
const STEEL = "#d3deef";
const SKIN = "#c58a62";

// Joints while being sculpted, for the side x > 0
const SHOULDER = [13, 86.5, 0];
const ELBOW = [26.5, 72, -1.5];
const WRIST = [38.5, 59.5, 1.5];
const HIP = [6.2, 54, 0];
const KNEE = [8.2, 30, 1.2];
const ANKLE = [9, 6, -1];
const BONES = 13;
const [PELVIS, CHEST, HEAD] = [0, 1, 2];
const arm = side => (side > 0 ? 3 : 5); // upper, then lower
const leg = side => (side > 0 ? 7 : 10); // thigh, shin, foot

const away = (a, b) => a.map((n, i) => n - b[i]);
const mirror = (p, side) => [p[0] * side, p[1], p[2]];
const between = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);

function sculptBody() {
  const band = (shell, out, cut) => (x, y, z) =>
    Math.max(shell(x, y, z) - out, cut(x, y, z));

  // Jacket: chest, waist and short sleeves with soft folds
  const jacketBase = melt(
    5,
    egg([0, 80, -0.6], [12.6, 11.5, 8.2]),
    rod([0, 58, 0], [0, 72, 0], 8.4, 8.6),
    both(egg([5.4, 82.5, 4.2], [6.2, 5, 4.2])),
    both(rod([8, 90, -1], [14.5, 86, 0], 4, 5.6)),
    both(rod(SHOULDER, between(SHOULDER, ELBOW, 0.45), 6, 5.7))
  );
  const jacket = (x, y, z) =>
    jacketBase(x, y, z) +
    0.32 *
      Math.sin(y * 0.95 + Math.abs(x) * 0.55 + z * 0.3) *
      smooth(82, 66, y);
  // The skirt of the jacket, open in front and at the sides
  const skirt = (x, y, z) => {
    const t = clamp((61 - y) / 17, 0, 1);
    const angle = Math.atan2(x, z);
    const radius = 10.9 + t * 5.6 + Math.sin(angle * 9) * t * 0.8;
    const shell = Math.abs(len(x, z * 1.12) - radius) - 1.1;
    const hem = Math.max(43 + Math.abs(x) * 0.25 - y, y - 61);
    const slit = 3.2 - Math.abs(Math.abs(angle) - 0.25) * 8;
    return Math.max(shell * 0.8, hem, Math.min(slit, 0.9));
  };
  const hoodBase = melt(
    3,
    egg([0, 101, -1.2], [9, 10.4, 9.8]),
    rod([0, 108, 1], [0, 108.5, 7], 3.4, 1),
    rod([0, 107, -6], [0, 96, -13.5], 5, 2.4),
    egg([0, 91.5, -2], [10, 4.5, 8.4])
  );
  const face = melt(
    2,
    egg([0, 99, 9.5], [5.9, 8.6, 9]),
    rod([0, 105, 6], [0, 107, 12], 2, 1)
  );
  const hood = (x, y, z) =>
    Math.max(hoodBase(x, y, z), -face(x, y, z)) +
    0.1 * Math.sin(y * 1.1 + z * 0.9) * smooth(2, -8, z);
  const sash = (x, y, z) =>
    (len(x, z * 1.12) -
      10.3 -
      0.5 * Math.sin(y * 2.1 + x * 0.28) +
      Math.max(0, Math.abs(y - 61.5) - 4.4) * 3) *
    0.55;
  const thigh = both(
    melt(
      4,
      egg([0, 55, -0.4], [9.6, 6.5, 7.6]),
      rod(HIP, between(HIP, KNEE, 0.86), 7.4, 5.9),
      rod(between(KNEE, HIP, 0.1), [8.8, 19, 0], 5.6, 4.9)
    )
  );
  const pants = (x, y, z) =>
    thigh(x, y, z) +
    0.42 * Math.sin(y * 0.9 + z * 0.5) * smooth(46, 24, y) * smooth(12, 18, y);
  const boot = both(
    melt(
      2.4,
      rod([8.8, 21, -0.4], [9, 8, -1], 5, 3.7),
      rod([9, 3.6, -2.6], [9.6, 2.9, 8.5], 3.4, 2.7)
    )
  );
  const glove = both(
    melt(
      1.6,
      egg([40.4, 57.6, 2], [4, 4.1, 4.3]),
      rod(between(ELBOW, WRIST, 0.2), WRIST, 4.9, 3.7)
    )
  );
  const wrap = (x, y, z) => glove(x, y, z) + 0.28 * Math.sin((x - y) * 1.5);
  const forearm = t => between(ELBOW, WRIST, t);
  const upper = t => between(SHOULDER, ELBOW, t);
  const pauldron = (x, y, z) => {
    // Three overlapping plates on each shoulder
    const a = Math.abs(x);
    let d = 1e9;
    for (let i = 0; i < 3; i++) {
      const c = upper(-0.12 + i * 0.27);
      const r = 8.3 - i * 0.75;
      const ball = len(a - c[0], y - c[1], z - c[2]) - r;
      const cut = (c[0] - a) * 0.67 + (c[1] - y) * -0.74 + i * 0.2;
      d = Math.min(d, Math.max(Math.abs(ball + 0.6) - 1, cut - 1.2));
    }
    return d;
  };
  const pauldronEdge = (x, y, z) => {
    const a = Math.abs(x);
    let d = 1e9;
    for (let i = 0; i < 3; i++) {
      const c = upper(-0.12 + i * 0.27);
      const r = 8.6 - i * 0.75;
      const ball = Math.abs(len(a - c[0], y - c[1], z - c[2]) - r + 0.4);
      const cut = Math.abs(
        (c[0] - a) * 0.67 + (c[1] - y) * -0.74 + i * 0.2 - 1.2
      );
      d = Math.min(d, len(ball, cut) - 0.95);
    }
    return d;
  };
  const shin = both(rod([8.9, 25, 3.6], [9.1, 9, 2], 3.6, 2.6));
  const matte = 0.86;
  const layers = [
    {d: jacket, color: IVORY, rough: matte},
    {d: skirt, color: IVORY, rough: matte},
    {d: hood, color: IVORY, rough: matte},
    // The face stays in the dark; only the eyes show
    {d: egg([0, 99, 0.6], [6.6, 8.4, 7]), color: "#0b0a10", rough: 0.9},
    {
      d: melt(
        1.5,
        egg([0, 95.4, 2.6], [5.6, 4.8, 6.4]),
        rod([0, 97.4, 7.6], [0, 93, 8], 1.4, 1.6)
      ),
      color: CRIMSON,
      rough: 0.8
    },
    {
      d: both((x, y, z) =>
        egg([2.75, 100.4 + (x - 2.7) * 0.32, 7.2], [1.9, 0.72, 0.9])(x, y, z)
      ),
      color: "#ffffff",
      rough: 1,
      glow: 1
    },
    // Scarf around the neck
    {
      d: (x, y, z) =>
        (hoop(
          [0, 89.8 - z * 0.16, 0.6],
          8 + 0.6 * Math.sin(Math.atan2(x, z) * 5 + y),
          3.3,
          0.92
        )(x, y, z) -
          0.45 * Math.sin(y * 1.8 + Math.atan2(x, z) * 3)) *
        0.8,
      color: CRIMSON,
      rough: 0.8
    },
    {d: sash, color: CRIMSON, rough: 0.8},
    {
      d: disc([0, 61.5, 9], [0, 61.5, 11.2], 3.7),
      color: GOLD,
      rough: 0.24,
      metal: 1
    },
    {d: egg([0, 61.5, 11.2], [1.9, 1.9, 1]), color: "#fff", rough: 1, glow: 1},
    // A strap over the chest, and the edge where the jacket closes
    {
      d: band(
        jacket,
        0.95,
        (x, y, z) => Math.abs(x * 0.62 + (y - 78) * 0.78) - 1.9
      ),
      color: LEATHER,
      rough: 0.5
    },
    {
      d: band(jacket, 0.65, (x, y, z) =>
        Math.max(Math.abs(x * 0.86 - (y - 73) * 0.5) - 1, -z)
      ),
      color: GOLD,
      rough: 0.3,
      metal: 1
    },
    // Trims: hood opening, sleeves, hem
    {
      d: (x, y, z) =>
        len(hoodBase(x, y, z), Math.max(0, Math.abs(face(x, y, z)))) - 0.78,
      color: GOLD,
      rough: 0.3,
      metal: 1
    },
    {
      d: (x, y, z) =>
        Math.max(
          skirt(x, y, z) - 0.3,
          Math.abs(y - 44.2 - Math.abs(x) * 0.25) - 0.9
        ),
      color: GOLD,
      rough: 0.3,
      metal: 1
    },
    // Arms
    {
      d: both(
        melt(
          2,
          rod(upper(0.3), ELBOW, 4.6, 3.7),
          egg(between(upper(0.55), [0, 100, 40], 0.03), [4.4, 4.6, 4.4]),
          rod(ELBOW, WRIST, 3.8, 3)
        )
      ),
      color: SKIN,
      rough: 0.55
    },
    {d: wrap, color: LEATHER, rough: 0.6},
    {
      d: both((x, y, z) =>
        Math.max(
          rod(forearm(0.12), forearm(0.92), 6.3, 5)(x, y, z),
          (forearm(0.5)[1] - y) * 0.72 + (forearm(0.5)[0] - x) * 0.7 + 0.4
        )
      ),
      color: STEEL,
      rough: 0.24,
      metal: 1
    },
    ...[0.1, 0.9].map(t => ({
      d: both(disc(forearm(t - 0.045), forearm(t + 0.045), 6.4 - t * 1.3)),
      color: GOLD,
      rough: 0.26,
      metal: 1
    })),
    {d: pauldron, color: STEEL, rough: 0.26, metal: 1},
    {d: pauldronEdge, color: GOLD, rough: 0.26, metal: 1},
    // Legs
    {d: pants, color: NIGHT, rough: 0.8},
    {d: boot, color: LEATHER, rough: 0.5},
    {
      d: (x, y, z) => Math.max(shin(x, y, z), 2 - z),
      color: STEEL,
      rough: 0.26,
      metal: 1
    },
    {
      d: both(egg([8.5, 29.6, 5], [3.4, 4, 2.6])),
      color: GOLD,
      rough: 0.26,
      metal: 1
    },
    ...[20.6, 10].map(y => ({
      d: both(
        disc([8.85, y - 0.8, -0.6], [8.85, y + 0.8, -0.6], y > 15 ? 5.7 : 4.8)
      ),
      color: GOLD,
      rough: 0.3,
      metal: 1
    }))
  ];

  const along = away(ELBOW, SHOULDER);
  const long = Math.hypot(...along);
  const armWay = along.map(n => n / long);
  const weights = (x, y, z, layer) => {
    const side = x < 0 ? -1 : 1;
    const a = Math.abs(x);
    if (layer.d === hood || (y > 93 && a < 12))
      return [
        [HEAD, smooth(88, 95, y)],
        [CHEST, 1 - smooth(88, 95, y)]
      ];
    if (y < 55.5 && a < 24 && layer.d !== skirt) {
      const [t, s, f] = [leg(side), leg(side) + 1, leg(side) + 2];
      if (y < 13) {
        const k = smooth(9, 4, y);
        return [
          [s, 1 - k],
          [f, k]
        ];
      }
      const knee = smooth(35, 25, y);
      const hip = smooth(57, 47, y);
      return [
        [PELVIS, 1 - hip],
        [t, hip * (1 - knee)],
        [s, hip * knee]
      ];
    }
    if (y < 62 && a < 20) {
      // The skirt goes along with the thighs, but only a little
      const k = smooth(59, 44, y) * 0.55 * smooth(0, 6, a);
      return [
        [PELVIS, 1 - k],
        [leg(side), k]
      ];
    }
    const s =
      (a - SHOULDER[0]) * armWay[0] +
      (y - SHOULDER[1]) * armWay[1] +
      (z - SHOULDER[2]) * armWay[2];
    const off = len(
      a - SHOULDER[0] - armWay[0] * s,
      y - SHOULDER[1] - armWay[1] * s,
      z - SHOULDER[2] - armWay[2] * s
    );
    const onArm = smooth(-5, 6, s) * smooth(8, 13, a) * smooth(13, 9, off);
    const lower = smooth(long - 3.5, long + 3.5, s);
    const chest = smooth(60, 74, y);
    return [
      [PELVIS, (1 - onArm) * (1 - chest)],
      [CHEST, (1 - onArm) * chest],
      [arm(side), onArm * (1 - lower)],
      [arm(side) + 1, onArm * lower]
    ];
  };
  return sculpt({
    layers,
    weights,
    low: [-46.5, -1.5, -17],
    high: [46.5, 114, 17],
    cell: 0.82
  });
}

/* The weapon: a laptop. It is held by a short side: x runs from the hinge to
   the front edge, y along the keyboard away from the hand, -z is the lid. */
const WIDE = 31;
const DEEP = 21;
function forgeLaptop() {
  const slab = thick => {
    const [w, h, c] = [DEEP / 2 - 0.35, WIDE / 2 - 0.35, 1.8];
    const shape = new THREE.Shape();
    shape.moveTo(-w + c, -h);
    shape.lineTo(w - c, -h);
    shape.quadraticCurveTo(w, -h, w, -h + c);
    shape.lineTo(w, h - c);
    shape.quadraticCurveTo(w, h, w - c, h);
    shape.lineTo(-w + c, h);
    shape.quadraticCurveTo(-w, h, -w, h - c);
    shape.lineTo(-w, -h + c);
    shape.quadraticCurveTo(-w, -h, -w + c, -h);
    return new THREE.ExtrudeGeometry(shape, {
      depth: thick,
      bevelSize: 0.35,
      bevelThickness: 0.35,
      bevelSegments: 2,
      curveSegments: 5
    }).translate(0, WIDE / 2 - 2.5, 0);
  };
  // A bitten apple with its leaf
  const apple = new THREE.Shape();
  apple.moveTo(0, 2.1);
  apple.bezierCurveTo(1.4, 3, 2.7, 2.5, 3, 1.7);
  apple.bezierCurveTo(1.7, 0.9, 1.9, -0.9, 3.2, -1.3);
  apple.bezierCurveTo(2.6, -3, 1.5, -3.9, 0, -3.1);
  apple.bezierCurveTo(-1.7, -3.9, -3.2, -2.1, -3.2, 0);
  apple.bezierCurveTo(-3.2, 2.4, -1.6, 3, 0, 2.1);
  const leaf = new THREE.Shape();
  leaf.moveTo(-0.1, 2.9);
  leaf.quadraticCurveTo(0, 4.5, 1.7, 4.8);
  leaf.quadraticCurveTo(1.6, 3.2, -0.1, 2.9);
  // Upright for whoever looks at the back of the open lid
  const outside = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, -1)
  );
  const inside = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 1)
  );
  return {
    base: slab(0.9),
    lid: slab(0.3),
    logo: new THREE.ShapeGeometry([apple, leaf], 8).applyMatrix4(outside),
    screen: new THREE.PlaneGeometry(WIDE - 2, DEEP - 2).applyMatrix4(inside),
    keys: new THREE.PlaneGeometry(WIDE - 5, DEEP * 0.45).applyMatrix4(outside)
  };
}
// Some code to look at
function paintScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 168;
  const c = canvas.getContext("2d");
  c.fillStyle = "#0c1424";
  c.fillRect(0, 0, 256, 168);
  const inks = ["#7fd1ff", "#ffc777", "#c3e88d", "#c099ff", "#8a96b8"];
  [0, 1, 2, 2, 1, 2, 3, 3, 2, 1, 0].forEach((indent, i) => {
    let x = 14 + indent * 16;
    for (let n = 0; n < 2 + ((i * 7) % 3); n++) {
      const w = 18 + ((i * 31 + n * 47) % 44);
      c.fillStyle = inks[(i * 3 + n * 2) % inks.length];
      c.fillRect(x, 14 + i * 13, w, 6);
      x += w + 8;
    }
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/* Poses. hips: offset; turn: torso [pitch, yaw, roll]; hands are given from
   the middle of the chest and turn with it, feet from the ground. l is x > 0.
   mac: where the laptop points and where its lid faces, also from the chest;
   lid: how far it is open; two: 1 when both hands hold it; wing: elbows out */
const GUARD = {
  hips: [0, -7, 0],
  turn: [0.16, 0.35, 0],
  l: [12, 2, 20],
  r: [-17, -10, 17],
  fl: [9, 6, 13],
  fr: [-11, 6, -12],
  mac: [
    [0.15, 0.85, 0.5],
    [0.1, -0.5, 0.86]
  ],
  lid: 0,
  two: 0,
  wing: 0.55,
  grip: 0, // 1: the left hand follows the right one down the hilt
  spin: 0
};
const pose = p => ({...GUARD, ...p});
// Hips and head have a turn of their own; left out, they follow the chest
const hipsOf = p =>
  p.pel || [p.turn[0] * 0.25, p.turn[1] * 0.35, p.turn[2] * 0.3];
const headOf = p =>
  p.look || [p.turn[0] * 0.25, p.turn[1] * 0.2, p.turn[2] * 0.4];
// The fourth number of a foot is its pitch, toes down
const footOf = f =>
  f.length > 3
    ? f
    : [...f, clamp((f[1] - 6) * 0.03, 0, 1) * (f[2] < 0 ? 1 : -0.9)];
// What the hands do at the forge
const CARRY = pose({
  hips: [0, -3, 0],
  turn: [-0.12, 0, 0],
  l: [10, -13, 20],
  r: [-10, -13, 20],
  mac: [
    [0, 1, 0.1],
    [0, 0, 1]
  ],
  two: 1,
  wing: 0.5
});
const EMPTY = pose({
  hips: [0, -1.5, 0],
  turn: [0, 0, 0],
  l: [19, -29, 3],
  r: [-19, -29, 3],
  wing: 0.4
});
// Hands and tool given from the ground instead of from the chest, for work
// on things that do not move along with the body
const fixed = p => {
  const [pitch, yaw, roll] = p.turn;
  const turn = (a, b, c) =>
    new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, c, "YXZ"));
  const torso = turn(pitch, yaw, roll);
  const waist = new THREE.Vector3(0, 9, 0)
    .applyQuaternion(turn(...hipsOf(p)))
    .add(new THREE.Vector3(p.hips[0], 57 + p.hips[1], p.hips[2]));
  const back = torso.invert();
  const hand = q => {
    const v = new THREE.Vector3(...q).sub(waist).applyQuaternion(back);
    return [v.x, v.y - 18, v.z];
  };
  const way = q => new THREE.Vector3(...q).applyQuaternion(back).toArray();
  return pose({...p, l: hand(p.l), r: hand(p.r), mac: p.mac.map(way)});
};
/* At the anvil, seen from the side: the left hand holds the blade by its hilt,
   the right one swings the hammer. The anvil is 62 ahead and 50 high. */
const ANVIL = {fl: [10, 6, 19], fr: [-10, 6, -15], l: [3, 53, 19], wing: 0.5};
const BLOW = fixed({
  ...ANVIL,
  turn: [0.2, 0.36, 0.04],
  pel: [0.04, 0.2, 0],
  look: [0.3, 0.1, 0],
  hips: [0, -8, -4],
  r: [-4, 61, 31],
  wing: 0.3,
  mac: [
    [0.04, -0.03, 1],
    [0, -1, -0.03]
  ]
});
const REBOUND = fixed({
  ...ANVIL,
  turn: [0.12, 0.26, 0],
  pel: [0, 0.12, 0],
  look: [0.3, 0.1, 0],
  hips: [0, -6, -4],
  r: [-6, 71, 29],
  wing: 0.35,
  mac: [
    [0.04, 0.3, 1],
    [0, -1, 0.3]
  ]
});
const LIFTED = fixed({
  ...ANVIL,
  turn: [-0.08, -0.42, -0.1],
  pel: [0, -0.2, 0],
  look: [0.24, 0, 0],
  hips: [0, -4, -6],
  r: [-21, 107, -7],
  mac: [
    [0.1, 0.72, -0.7],
    [0, 0.7, 0.72]
  ]
});
const LOOK = pose({
  hips: [0, -2, 0],
  turn: [-0.12, 0.2, 0],
  r: [-8, 13, 23],
  l: [9, 21, 20],
  mac: [
    [0.42, 1, 0.12],
    [-0.2, 0, 1]
  ],
  wing: 0.7,
  fl: [10, 6, 4],
  fr: [-10, 6, -4]
});
/* At the grindstone, 52 ahead and 59 high: the edge lies on the stone and is
   drawn over it from hilt to point, while the near foot works the treadle.
   t: once over and back, 0 to 1; crank: angle of the wheel */
const grinding = (t, crank = 0) => {
  const s = Math.cos(t * Math.PI * 2); // 1 pushed ahead, -1 drawn back
  return fixed({
    hips: [0, -8, 1 + s * 2.5],
    turn: [0.36 + s * 0.09, 0.1, 0],
    r: [-3, 64.5, 20 + s * 8],
    l: [2, 66, 36 + s * 4],
    mac: [
      [0.02, -0.03, 1],
      [1, 0, 0]
    ],
    wing: 0.75,
    fl: [11, 6, -12],
    fr: [-9, 11 - 3.4 * Math.sin(crank), 19]
  });
};
const HIGH = pose({
  hips: [0, 0, 0],
  turn: [-0.24, 0, 0],
  r: [-6, 41, 7],
  l: [25, -4, 3],
  mac: [
    [0.04, 1, 0.02],
    [0, 0, 1]
  ],
  wing: 0.8,
  fl: [13, 6, 5],
  fr: [-13, 6, -5]
});
/* Act II: the sword is led by thought. One hand rests behind the back, the
   other shows it where to go. */
const CALM = pose({
  hips: [0, -1, 0],
  turn: [-0.04, 0.12, 0],
  look: [-0.04, 0, 0],
  l: [9, -20, -13],
  r: [-6, -1, 17],
  wing: 0.75,
  fl: [7, 6, 4],
  fr: [-7, 6, -4]
});
const POINTING = pose({
  hips: [0, -6, 3],
  pel: [0, 0.2, 0],
  turn: [0.06, 0.5, 0],
  look: [0, 0, 0],
  l: [10, -18, -13],
  r: [-9, 8, 44],
  wing: 0.55,
  fl: [10, 6, -10],
  fr: [-8, 6, 15]
});
const DRAWN = pose({
  hips: [0, -4, -3],
  pel: [0, -0.15, 0],
  turn: [-0.05, -0.35, 0],
  look: [0, 0, 0],
  l: [10, -18, -13],
  r: [-20, 12, 6],
  wing: 0.8,
  fl: [10, 6, 10],
  fr: [-9, 6, -10]
});
// Both arms open to the sky, then thrown down
const OPENED = pose({
  hips: [0, 0, -1],
  turn: [-0.26, 0, 0],
  look: [-0.3, 0, 0],
  l: [27, 30, 8],
  r: [-27, 30, 8],
  wing: 0.9,
  fl: [10, 6, 4],
  fr: [-10, 6, -4]
});
const THROWN = pose({
  hips: [0, -13, 5],
  pel: [0.12, 0, 0],
  turn: [0.38, 0, 0],
  look: [0, 0, 0],
  l: [15, 3, 38],
  r: [-15, 3, 38],
  wing: 0.8,
  fl: [10, 6, 16],
  fr: [-11, 6, -14]
});
// Beaten: a step back, down on one knee, a last hold on the sword, and then
// forward on the face; up again over hands and knees
const STRUCK = pose({
  hips: [0, -12, -9],
  pel: [-0.15, 0.1, 0],
  turn: [-0.32, 0.25, 0.08],
  look: [0.25, 0.1, 0],
  l: [27, -8, 12],
  r: [-26, -12, 10],
  mac: [
    [-0.5, 0.1, 0.85],
    [0, 1, 0]
  ],
  wing: 0.7,
  fl: [10, 8, 16, -0.3],
  fr: [-10, 6, -22, 0.3]
});
const PROPPED = pose({
  hips: [0, -31, -3],
  pel: [0.15, 0, 0],
  turn: [0.3, 0.05, 0],
  look: [0.45, 0, 0],
  l: [4, 5, 27],
  r: [-4, 9, 27],
  mac: [
    [0, -0.97, 0.22],
    [1, 0, 0]
  ],
  grip: 1,
  wing: 0.7,
  fl: [10, 6, 17],
  fr: [-9, 9, -24, 0.9]
});
const SAGGING = {
  ...PROPPED,
  hips: [0, -35, -5],
  turn: [0.5, 0.05, 0.05],
  look: [0.95, 0.1, 0.05],
  l: [4, 13, 24],
  r: [-4, 17, 24],
  mac: [
    [0, -0.9, 0.42],
    [1, 0, 0]
  ]
};
// The same without a sword: one hand on the ground, one on the chest
const BENT = pose({
  hips: [0, -31, -3],
  pel: [0.25, 0, 0],
  turn: [0.62, 0.15, 0.1],
  look: [0.7, 0, 0],
  l: [13, -32, 22],
  r: [3, -8, 13],
  wing: 0.6,
  fl: [10, 6, 17],
  fr: [-9, 9, -24, 0.9]
});
const TIPPING = pose({
  hips: [0, -39, 0],
  pel: [0.8, 0, 0],
  turn: [1.05, 0.05, 0.12],
  look: [1, 0.2, 0],
  l: [17, 2, 24],
  r: [-18, -10, 20],
  wing: 0.8,
  fl: [10, 9, -18, 1.1],
  fr: [-9, 9, -30, 1.2],
  spin: 0.6
});
const PRONE = pose({
  hips: [0, -48, 0],
  pel: [1.5, 0, 0.05],
  turn: [1.5, 0, 0.06],
  look: [1.35, 0.75, 0],
  l: [21, 24, 3],
  r: [-20, -20, 3],
  wing: 1,
  fl: [12, 6, -62, 1.4],
  fr: [-13, 6, -48, 1.4],
  spin: 0.95 // it falls past the sword, not onto it
});
const CRAWLING = pose({
  hips: [0, -30, -8],
  pel: [0.9, 0, 0],
  turn: [1, 0.05, 0],
  look: [0.6, 0, 0],
  l: [13, -4, 31],
  r: [-13, -6, 30],
  wing: 0.7,
  fl: [10, 9, -26, 1.1],
  fr: [-9, 9, -30, 1.2],
  spin: 0.7
});
const KNEELING = pose({
  hips: [0, -28, 2],
  pel: [0.2, 0, 0],
  turn: [0.4, 0.1, 0],
  look: [0, 0, 0],
  l: [9, -12, 20],
  r: [-20, -26, 12],
  wing: 0.6,
  fl: [9, 6, 18],
  fr: [-8, 9, -22, 0.9]
});
/* A blow with the sword is a swing in a plane: `slope` is how far the plane
   leans to the left hand, or "up" for a cleave. `hand` and `blade` are angles
   in it, 0 straight ahead and positive to the left (or up). The hips go first,
   then the chest, the hands, and the point of the sword comes last. */
const swing =
  slope =>
  ({hand, blade, far = 28, high = 74, ...p}) => {
    const up = slope === "up";
    const side = up ? [0, 1, 0] : [Math.cos(slope), -Math.sin(slope), 0];
    const way = (degrees, length) => {
      const a = (degrees * Math.PI) / 180;
      return side.map(
        (n, i) => (n * Math.sin(a) + (i === 2 ? Math.cos(a) : 0)) * length
      );
    };
    const at = way(hand, far);
    return fixed({
      wing: 0.7,
      l: [9, 70, 20],
      grip: 1,
      look: [0.12, 0, 0],
      ...p,
      r: [at[0], at[1] + high, at[2] + 3],
      mac: [way(blade, 1), up ? [1, 0, 0] : [side[1], -side[0], 0]]
    });
  };
const DOWN = swing(0.62);
const ACROSS = swing(0.3);
const LEVEL = swing(0.08);
const CLEAVE = swing("up");
const READY = CLEAVE({
  hips: [0, -9, 0],
  pel: [0.06, -0.25, 0],
  turn: [0.14, -0.3, 0],
  hand: -22,
  blade: 42,
  far: 21,
  high: 72,
  fl: [10, 6, 15],
  fr: [-12, 6, -14]
});
// Each strike: [moment, pose] keys; `hit` is the moment it lands
export const STRIKES = {
  calm: {at: () => CALM},
  will: {
    keys: [
      [0, DRAWN],
      [0.16, DRAWN],
      [0.4, POINTING],
      [1, POINTING]
    ]
  },
  all: {
    keys: [
      [0, OPENED],
      [0.42, OPENED],
      [0.58, THROWN],
      [0.85, THROWN],
      [1, CALM]
    ]
  },
  // `loose` is when the hand lets go of the sword
  fall: {
    loose: 0.62,
    keys: [
      [0, READY],
      [0.09, STRUCK],
      [0.27, PROPPED],
      [0.36, PROPPED],
      [0.6, SAGGING],
      [0.74, TIPPING],
      [0.87, PRONE],
      [1, PRONE]
    ]
  },
  drop: {
    keys: [
      [0, GUARD],
      [0.09, STRUCK],
      [0.27, BENT],
      [0.55, {...BENT, hips: [0, -34, -3], look: [0.95, 0.1, 0]}],
      [0.72, TIPPING],
      [0.87, PRONE],
      [1, PRONE]
    ]
  },
  wake: {
    keys: [
      [0, PRONE],
      [0.35, CRAWLING],
      [0.68, KNEELING],
      [1, CALM]
    ]
  },
  pick: {
    hit: 0.5,
    keys: [
      [0, EMPTY],
      [
        0.5,
        pose({
          hips: [0, -25, 0],
          turn: [0.85, 0, 0],
          l: [9, -13, 22],
          r: [-9, -13, 22],
          mac: CARRY.mac,
          two: 1,
          fl: [11, 6, 12],
          fr: [-11, 6, -10]
        })
      ],
      [1, CARRY]
    ]
  },
  toss: {
    hit: 0.55,
    keys: [
      [0, CARRY],
      [0.32, {...CARRY, hips: [0, -13, 0], l: [9, -15, 15], r: [-9, -15, 15]}],
      [
        0.58,
        {
          ...CARRY,
          hips: [0, 1, 3],
          turn: [-0.18, 0, 0],
          l: [9, 19, 26],
          r: [-9, 19, 26]
        }
      ],
      [1, CARRY]
    ]
  },
  hammer: {
    hit: 0.55,
    keys: [
      [0, REBOUND],
      [0.38, LIFTED],
      [0.46, LIFTED],
      [0.55, BLOW],
      [0.61, BLOW],
      [0.78, REBOUND],
      [1, REBOUND]
    ]
  },
  examine: {
    hit: 0.5,
    keys: [
      [0, REBOUND],
      [0.18, LOOK],
      [
        0.6,
        {
          ...LOOK,
          mac: [
            [-0.12, 1, 0.12],
            [0.7, 0, 0.7]
          ],
          turn: [-0.2, -0.05, 0]
        }
      ],
      [1, LOOK]
    ]
  },
  grind: {hit: 0.5, at: grinding},
  raise: {
    hit: 0.3,
    keys: [
      [0, EMPTY],
      [0.12, {...HIGH, hips: [0, -14, 0], r: [-10, 6, 20]}],
      [0.24, HIGH],
      [1, {...HIGH, turn: [-0.3, 0, 0]}]
    ]
  },
  // From the right shoulder down to the left hip, one step into it
  right: {
    hit: 0.43,
    keys: [
      [0, READY],
      [
        0.27,
        DOWN({
          hips: [-2, -8, -7],
          pel: [0, -0.5, 0],
          turn: [-0.06, -0.95, -0.12],
          hand: -112,
          blade: -178,
          far: 25,
          fl: [10, 9, 12],
          fr: [-11, 6, -15]
        })
      ],
      [
        0.36,
        DOWN({
          hips: [0, -9, 2],
          pel: [0.05, 0.12, 0],
          turn: [0.08, -0.5, -0.06],
          hand: -82,
          blade: -132,
          far: 28,
          fl: [10, 6, 2],
          fr: [-9, 15, 8]
        })
      ],
      [
        0.43,
        DOWN({
          hips: [1, -13, 10],
          pel: [0.1, 0.42, 0],
          turn: [0.3, 0.2, 0.06],
          hand: -8,
          blade: -14,
          far: 36,
          fl: [10, 9, -17],
          fr: [-9, 6, 25]
        })
      ],
      [
        0.52,
        DOWN({
          hips: [2, -16, 12],
          pel: [0.12, 0.5, 0],
          turn: [0.42, 0.68, 0.12],
          hand: 62,
          blade: 82,
          far: 30,
          fl: [10, 11, -19],
          fr: [-9, 6, 25]
        })
      ],
      [
        0.68,
        DOWN({
          hips: [2, -17, 12],
          pel: [0.12, 0.52, 0],
          turn: [0.44, 0.86, 0.14],
          hand: 88,
          blade: 128,
          far: 26,
          fl: [10, 11, -19],
          fr: [-9, 6, 25]
        })
      ],
      [
        1,
        DOWN({
          hips: [2, -12, 8],
          pel: [0.08, 0.4, 0],
          turn: [0.26, 0.7, 0.08],
          hand: 84,
          blade: 122,
          far: 25,
          fl: [10, 9, -16],
          fr: [-9, 6, 25]
        })
      ]
    ]
  },
  // The way back, from the left hip up and across
  left: {
    hit: 0.42,
    keys: [
      [0, READY],
      [
        0.25,
        ACROSS({
          hips: [2, -13, 3],
          pel: [0.05, 0.6, 0],
          turn: [0.22, 1, 0.1],
          hand: 104,
          blade: 168,
          far: 24,
          high: 70,
          fl: [10, 8, -14],
          fr: [-10, 6, 20]
        })
      ],
      [
        0.35,
        ACROSS({
          hips: [0, -12, 8],
          pel: [0.05, -0.05, 0],
          turn: [0.18, 0.55, 0.04],
          hand: 74,
          blade: 120,
          far: 28,
          high: 72,
          fl: [9, 14, 6],
          fr: [-10, 6, 8]
        })
      ],
      [
        0.42,
        ACROSS({
          hips: [-1, -12, 12],
          pel: [0.05, -0.4, 0],
          turn: [0.16, -0.15, -0.04],
          hand: 8,
          blade: 12,
          far: 36,
          high: 74,
          fl: [9, 6, 26],
          fr: [-10, 8, -14]
        })
      ],
      [
        0.51,
        ACROSS({
          hips: [-2, -12, 13],
          pel: [0.04, -0.5, 0],
          turn: [0.1, -0.68, -0.08],
          hand: -62,
          blade: -84,
          far: 31,
          high: 76,
          fl: [9, 6, 26],
          fr: [-10, 10, -17]
        })
      ],
      [
        0.67,
        ACROSS({
          hips: [-2, -12, 12],
          pel: [0.04, -0.52, 0],
          turn: [0.06, -0.9, -0.1],
          hand: -90,
          blade: -130,
          far: 27,
          high: 77,
          fl: [9, 6, 26],
          fr: [-10, 10, -17]
        })
      ],
      [
        1,
        ACROSS({
          hips: [-1, -9, 6],
          pel: [0.03, -0.4, 0],
          turn: [0.08, -0.7, -0.06],
          hand: -84,
          blade: -120,
          far: 25,
          high: 76,
          fl: [9, 6, 24],
          fr: [-10, 9, -14]
        })
      ]
    ]
  },
  // Once around with the sword at arm's length
  whirl: {
    hit: 0.55,
    keys: [
      [0, READY],
      [
        0.24,
        LEVEL({
          hips: [2, -16, 0],
          pel: [0.05, 0.3, 0],
          turn: [0.2, 0.75, 0.05],
          hand: 70,
          blade: 118,
          far: 24,
          high: 72,
          fl: [9, 6, 12],
          fr: [-10, 6, -12]
        })
      ],
      [
        0.36,
        LEVEL({
          hips: [0, -8, 4],
          pel: [0.03, -0.2, 0],
          turn: [0.1, -0.1, 0],
          hand: -10,
          blade: 20,
          far: 34,
          high: 75,
          grip: 0.3,
          l: [22, 74, 8],
          fl: [7, 6, 5],
          fr: [-8, 16, -8],
          spin: -1.3
        })
      ],
      [
        0.55,
        LEVEL({
          hips: [0, -2, 3],
          pel: [0.02, -0.4, 0],
          turn: [0.06, -0.55, -0.08],
          hand: -52,
          blade: -58,
          far: 38,
          high: 77,
          grip: 0,
          l: [27, 78, -6],
          fl: [5, 9, 2],
          fr: [-8, 26, -16],
          spin: -4.9
        })
      ],
      [
        0.7,
        LEVEL({
          hips: [-1, -13, 5],
          pel: [0.05, -0.5, 0],
          turn: [0.16, -0.85, -0.08],
          hand: -84,
          blade: -112,
          far: 32,
          high: 73,
          grip: 0,
          l: [25, 70, 6],
          fl: [11, 6, 20],
          fr: [-11, 7, -16],
          spin: -Math.PI * 2
        })
      ],
      [
        1,
        LEVEL({
          hips: [-1, -12, 3],
          pel: [0.05, -0.4, 0],
          turn: [0.16, -0.75, -0.05],
          hand: -84,
          blade: -118,
          far: 27,
          high: 73,
          grip: 0.4,
          l: [18, 66, 14],
          fl: [11, 6, 19],
          fr: [-11, 7, -15],
          spin: -Math.PI * 2
        })
      ]
    ]
  },
  // A leap, and the sword comes down with the whole body behind it
  rise: {
    hit: 0.55,
    keys: [
      [0, READY],
      [
        0.2,
        CLEAVE({
          hips: [0, -21, -3],
          pel: [0.2, 0, 0],
          turn: [0.42, -0.2, 0],
          hand: -40,
          blade: 20,
          far: 22,
          high: 64,
          fl: [10, 6, 10],
          fr: [-10, 6, -11]
        })
      ],
      [
        0.4,
        CLEAVE({
          hips: [0, 17, 2],
          pel: [-0.25, 0, 0],
          turn: [-0.42, 0, 0],
          look: [0.2, 0, 0],
          hand: 104,
          blade: 205,
          far: 27,
          high: 104,
          wing: 1,
          fl: [8, 40, 4, 0.5],
          fr: [-8, 30, -24, 1]
        })
      ],
      [
        0.48,
        CLEAVE({
          hips: [0, 10, 7],
          pel: [0.05, 0, 0],
          turn: [0, 0, 0],
          look: [0.25, 0, 0],
          hand: 78,
          blade: 142,
          far: 32,
          high: 94,
          wing: 0.9,
          fl: [9, 28, 22, -0.2],
          fr: [-9, 22, -16, 0.8]
        })
      ],
      [
        0.55,
        CLEAVE({
          hips: [0, -15, 10],
          pel: [0.25, 0, 0],
          turn: [0.55, 0, 0],
          look: [0.3, 0, 0],
          hand: -8,
          blade: 6,
          far: 33,
          high: 66,
          fl: [10, 6, 27],
          fr: [-10, 9, -18]
        })
      ],
      [
        0.62,
        CLEAVE({
          hips: [0, -23, 11],
          pel: [0.3, 0, 0],
          turn: [0.72, 0, 0],
          look: [0.35, 0, 0],
          hand: -34,
          blade: -24,
          far: 32,
          high: 56,
          fl: [11, 6, 27],
          fr: [-10, 9, -20]
        })
      ],
      [
        0.8,
        CLEAVE({
          hips: [0, -23, 11],
          pel: [0.3, 0, 0],
          turn: [0.7, 0, 0],
          look: [0.3, 0, 0],
          hand: -34,
          blade: -22,
          far: 32,
          high: 56,
          fl: [11, 6, 27],
          fr: [-10, 9, -20]
        })
      ],
      [
        1,
        CLEAVE({
          hips: [0, -14, 6],
          pel: [0.15, 0, 0],
          turn: [0.35, -0.1, 0],
          hand: -34,
          blade: 0,
          far: 26,
          high: 68,
          fl: [11, 6, 22],
          fr: [-10, 6, -16]
        })
      ]
    ]
  }
};
const CUTS = ["right", "left", "whirl", "rise"];
const DASH = pose({
  turn: [0.85, 0, 0],
  hips: [0, -15, 4],
  l: [19, -8, -14],
  r: [-18, -12, 10],
  mac: [
    [0, 0.2, -1],
    [-1, 0, 0]
  ],
  wing: 0.3,
  fl: [8, 8, 20],
  fr: [-8, 16, -34]
});
const NUMBERS = ["lid", "two", "wing", "grip", "spin"];
const LISTS = ["hips", "pel", "turn", "look", "l", "r", "fl", "fr"];
const whole = p => ({
  ...p,
  pel: hipsOf(p),
  look: headOf(p),
  fl: footOf(p.fl),
  fr: footOf(p.fr)
});
// The same number of several poses becomes one of the new pose
const joined = (poses, mix) => {
  const all = poses.map(whole);
  const list = pick =>
    pick(all[0]).map((n, i) => mix(all.map(p => pick(p)[i])));
  const p = {mac: [0, 1].map(k => list(q => q.mac[k]))};
  LISTS.forEach(name => (p[name] = list(q => q[name])));
  NUMBERS.forEach(name => (p[name] = mix(all.map(q => q[name]))));
  return p;
};
const blend = (a, b, t) => joined([a, b], ([m, n]) => m + (n - m) * t);
/* Through the keys without stopping at any of them: a blow keeps its speed
   through the target and only rests where it turns back. */
const slopeAt = (before, after, h1, h2) =>
  before * after <= 0
    ? 0
    : (3 * (h1 + h2)) / ((2 * h2 + h1) / before + (h2 + 2 * h1) / after);
const along = (keys, t) => {
  const last = keys.length - 1;
  let i = keys.findIndex(k => k[0] >= t);
  i = clamp(i < 0 ? last : i, 1, last);
  const at = n => keys[clamp(n, 0, last)];
  const four = [at(i - 2), at(i - 1), at(i), at(i + 1)];
  const [t0, t1, t2, t3] = four.map(k => k[0]);
  const h = t2 - t1;
  const u = clamp((t - t1) / h, 0, 1);
  return joined(
    four.map(k => k[1]),
    ([a, b, c, d]) => {
      const now = (c - b) / h;
      const m1 = t1 > t0 ? slopeAt((b - a) / (t1 - t0), now, t1 - t0, h) : 0;
      const m2 = t3 > t2 ? slopeAt(now, (d - c) / (t3 - t2), h, t3 - t2) : 0;
      const v = 1 - u;
      return (
        b * (1 + 2 * u) * v * v +
        c * (3 - 2 * u) * u * u +
        m1 * h * u * v * v -
        m2 * h * v * u * u
      );
    }
  );
};
const strikeAt = ([name, t, extra], from) => {
  const {keys, at} = STRIKES[name];
  if (at) return at(clamp(t, 0, 1), extra);
  return along(from ? [[0, from], ...keys.slice(1)] : keys, clamp(t, 0, 1));
};

/* One gait from a proud walk to a full run. The foot on the ground moves back
   exactly as fast as the hero moves on, so it never slides. */
const running = pace => smooth(0.5, 0.85, pace);
const mixed = (a, b, t) => a + (b - a) * t;
// Ground covered per radian of step, for a figure of 100 units
export const strideOf = pace => mixed(12.4, 25, running(pace));
const gait = (step, pace, held) => {
  const k = running(pace);
  const turnOf = Math.PI * 2;
  const u = step / turnOf;
  const stand = mixed(0.6, 0.36, k); // share of a stride spent on the ground
  const reach = (strideOf(pace) * turnOf * stand) / 2;
  const behind = mixed(-1, -8, k); // a runner pushes off far behind himself
  const foot = (x, at) => {
    const w = at - Math.floor(at);
    if (w < stand) {
      // Heel, sole, and off over the toes
      const t = w / stand;
      const off = smooth(0.55, 1, t);
      return [
        x,
        6 + off * mixed(9, 13, k),
        reach * (1 - 2 * t) + behind,
        off * mixed(0.75, 1, k) - (1 - smooth(0, 0.22, t)) * mixed(0.38, 0.1, k)
      ];
    }
    const t = (w - stand) / (1 - stand);
    // Up behind first, then through under the body, then out ahead
    const up = Math.sin(Math.PI * Math.pow(t, 0.62));
    const from = mixed(9, 13, k);
    return [
      x,
      6 + from * (1 - t) * (1 - t) + up * mixed(6, 27, k),
      reach * (2 * smooth(-0.08, 1, t) - 1) + behind,
      mixed(0.75, 1.25, k) * (1 - smooth(0.15, 0.75, t)) -
        smooth(0.6, 1, t) * mixed(0.38, 0.1, k)
    ];
  };
  const swing = Math.cos(step); // 1: left foot ahead, right arm ahead
  const late = Math.cos(step - 0.35); // chest and hands follow the hips
  const over = Math.sin(step); // 1: the weight is on the left foot
  // Walking is lowest with both feet down, running in the middle of a step
  const bob =
    -Math.cos(step * 2 - 0.6) * 2.5 * (1 - k) -
    Math.cos(step * 2 - 2.2) * 4.4 * k;
  const arm = (side, f) => [
    side * mixed(19.5 - Math.abs(f) * 2, 17 - f * 5, k),
    mixed(
      -29 + (f > 0 ? f * 4 : f * -2),
      f > 0 ? -13 + f * 17 : -13 + f * 3,
      k
    ),
    mixed(3 + f * 15, 5 + f * 24, k)
  ];
  const p = pose({
    hips: [over * 2.2 * (1 - k), mixed(-3.4, -6, k) + bob, k * 2],
    pel: [mixed(0, 0.16, k), -swing * mixed(0.2, 0.34, k), over * 0.08],
    turn: [
      mixed(0.03, 0.36, k) + Math.cos(step * 2) * 0.025,
      late * mixed(0.22, 0.4, k),
      -over * mixed(0.05, 0.08, k)
    ],
    look: [mixed(-0.02, 0.1, k) - Math.cos(step * 2) * 0.03, 0, 0],
    l: arm(1, -late),
    r: arm(-1, late),
    wing: mixed(0.4, 0.3, k),
    fl: foot(mixed(5.5, 4, k), u),
    fr: foot(mixed(-5.5, -4, k), u + 0.5)
  });
  if (held.startsWith("ore")) {
    // Under one arm, against the ribs; the other arm swings
    p.r = [-19, -15 + Math.cos(step * 2 - 0.8) * 1.3, 13 + late * 2];
    p.mac = CARRY.mac;
    p.wing = 0.6;
    p.turn[2] += 0.05;
  } else if (held === "will") {
    p.l = [9, -20 + late, -13];
    p.wing = 0.75;
  } else if (SWORDS.includes(held)) {
    // Carried on the shoulder: the hand low in front of the chest, the blade
    // over the back. It is heavy, so it nods a little after every step.
    const nod = Math.cos(step * 2 - 1.1);
    p.r = [-17 + over * 0.6, -7 + nod * 1.1, mixed(15, 16, k) + late * 1.6];
    p.mac = [
      [-0.16 + over * 0.03, 0.66 + nod * 0.05, -0.74],
      [-1, 0, 0.2]
    ];
    p.wing = 0.35;
    // That side stays calm, the free arm works all the more
    p.turn[1] *= 0.62;
    p.turn[2] += 0.04;
    p.l[1] += late < 0 ? -late * 3 * k : 0;
    p.l[2] -= late * 5 * k;
  } else if (held === "mac") {
    // The laptop is tucked under the arm
    p.r = [-18, -14 + late * 2, 12 + late * 5];
    p.mac = [
      [0.04, 0.3, -0.95],
      [-1, 0, -0.04]
    ];
  }
  return p;
};

/* Walking and standing. With nobody to fight (calm) there is code to write:
   the laptop opens on the right hand and the left one types. */
const stance = (clock, step, pace, calm, held) => {
  const armed = SWORDS.includes(held);
  const empty = held === "none" || held === "hammer";
  const breath = Math.sin(clock * 2.6);
  const tap = Math.sin(clock * 17) * Math.sin(clock * 5.3);
  const rests =
    calm &&
    armed &&
    // The point on the ground, both hands on the hilt, looking over the field
    pose({
      hips: [0, -1 + breath * 0.4, 0],
      turn: [0.02, 0, 0],
      r: [-2.5, -2 + breath * 0.3, 21],
      l: [2.5, 2 + breath * 0.3, 21],
      mac: [
        [0, -1, 0.05],
        [0, 0, 1]
      ],
      two: 0.5,
      wing: 0.95,
      fl: [12, 6, 2],
      fr: [-12, 6, -2]
    });
  const still = held.startsWith("ore")
    ? CARRY
    : held === "will"
    ? {...CALM, hips: [0, -1 + breath * 0.5, 0]}
    : empty
    ? EMPTY
    : rests
    ? rests
    : calm
    ? pose({
        hips: [0, -1.5 + breath * 0.4, 0],
        turn: [0.1, 0, 0],
        r: [-15, -9 + breath * 0.3, 19],
        l: [6 + Math.sin(clock * 4.1) * 3, -5 + tap * 1.3, 17],
        mac: [
          [1, 0.02, 0.05],
          [0, 1, -0.12]
        ],
        lid: 1,
        wing: 0.7,
        fl: [8, 6, 3],
        fr: [-8, 6, -3]
      })
    : armed
    ? {...READY, hips: [0, -9 + breath * 0.8, 0]}
    : pose({
        hips: [0, -7 + breath * 0.7, 0],
        l: [12, 2 + breath, 20],
        r: [-17, -10 - breath * 0.7, 17]
      });
  if (pace < 0.03) return still;
  return blend(still, gait(step, pace, held), clamp(pace * 3.2, 0, 1));
};

export const sculptHero = () => sculpted("hero", sculptBody);

export function createFighters() {
  const owned = [];
  const own = o => {
    owned.push(o);
    return o;
  };
  const body = own(sculptHero());
  const laptop = forgeLaptop();
  Object.values(laptop).forEach(own);
  const suit = own(
    new THREE.MeshStandardMaterial({vertexColors: true, envMapIntensity: 1.5})
  );
  // Roughness, metal and glow come from the sculpture itself
  suit.onBeforeCompile = shader => {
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
        "float metalnessFactor = 0.82 * smoothstep(0.4, 0.6, vFinish.y);"
      )
      .replace(
        "#include <opaque_fragment>",
        `float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        outgoingLight += vec3(0.3, 0.55, 1.0) * edge * edge * edge * 0.45;
        outgoingLight = mix(outgoingLight, vec3(0.5, 1.7, 3.8), smoothstep(0.4, 0.6, vFinish.z));
        #include <opaque_fragment>`
      );
  };
  // Everything a hand can hold besides the laptop; ore1 to ore4 is a pile
  const lumps = createOre(own);
  const PILE = [
    [-6, 5, 0],
    [7, 5, 2],
    [0, 14, 0],
    [1, 6, 11]
  ];
  const pile = lumps.map((lump, i) =>
    lump.map(([g, look]) => [
      own(
        g
          .clone()
          .scale(0.72, 0.72, 0.72)
          .translate(...PILE[i])
      ),
      look
    ])
  );
  const props = {
    ...forgeSword(own),
    none: [],
    will: [], // empty hands that lead a sword from afar
    hammer: createHammer(own),
    ...Object.fromEntries(
      [1, 2, 3, 4].map(n => [`ore${n}`, pile.slice(0, n).flat()])
    )
  };
  const aluminium = own(
    new THREE.MeshStandardMaterial({
      color: "#c9d0da",
      metalness: 0.55,
      roughness: 0.34,
      envMapIntensity: 1.5
    })
  );
  const light = own(
    new THREE.MeshBasicMaterial({color: new THREE.Color(1.5, 2, 2.6)})
  );
  const code = own(paintScreen());
  const shine = own(
    new THREE.MeshBasicMaterial({
      map: code,
      color: new THREE.Color(1.7, 1.7, 1.7)
    })
  );
  const black = own(
    new THREE.MeshStandardMaterial({color: "#14161c", roughness: 0.6})
  );
  const silk = own(
    new THREE.MeshStandardMaterial({
      color: CRIMSON,
      roughness: 0.7,
      side: THREE.DoubleSide,
      emissive: CRIMSON,
      emissiveIntensity: 0.12
    })
  );
  // Spirits and after-images: only an outline of light
  const spirit = (color, power) =>
    own(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: {value: new THREE.Color(color)},
          uPower: {value: power}
        },
        vertexShader: `
          #include <common>
          #include <skinning_pars_vertex>
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            #include <beginnormal_vertex>
            #include <skinbase_vertex>
            #include <skinnormal_vertex>
            #include <begin_vertex>
            #include <skinning_vertex>
            vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
            vN = normalize(normalMatrix * objectNormal);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          varying vec3 vN;
          varying vec3 vV;
          uniform vec3 uColor;
          uniform float uPower;
          void main() {
            float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
            float light = 0.16 + pow(edge, 1.7) * 1.5;
            gl_FragColor = vec4(uColor * light * uPower, 0.3 * uPower);
          }`,
        transparent: true,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor
      })
    );

  const v = p => new THREE.Vector3(...p);
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const frame = (way, pole) => {
    Y.copy(way).normalize();
    X.crossVectors(Y, pole).normalize();
    Z.crossVectors(X, Y);
    return new THREE.Matrix4().makeBasis(X, Y, Z);
  };
  // How a limb lay when it was sculpted
  const rest = (from, to, pole) => {
    const m = frame(v(to).sub(v(from)), pole);
    return m.clone().invert();
  };
  const BACK = new THREE.Vector3(0, 0, -1);
  const FRONT = new THREE.Vector3(0, 0, 1);

  const rig = material => {
    const self = {held: "mac"};
    const root = new THREE.Group();
    const bones = Array.from({length: BONES}, () => new THREE.Bone());
    root.add(...bones);
    const starts = [
      [0, 57, 0],
      [0, 66, 0],
      [0, 90, 0],
      ...[1, -1].flatMap(s => [mirror(SHOULDER, s), mirror(ELBOW, s)]),
      ...[1, -1].flatMap(s => [HIP, KNEE, ANKLE].map(p => mirror(p, s)))
    ];
    const inverses = starts.map(p =>
      new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])
    );
    const mesh = new THREE.SkinnedMesh(body, material);
    root.add(mesh);
    mesh.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
    owned.push(mesh.skeleton);
    mesh.frustumCulled = false;
    mesh.castShadow = material === suit;
    mesh.receiveShadow = material === suit;
    mesh.layers.enable(1);
    const ghostly = material !== suit;
    const mac = new THREE.Group();
    const lid = new THREE.Group();
    const piece = (geometry, look, parent, x, z) => {
      const m = new THREE.Mesh(geometry, ghostly ? material : look);
      m.position.set(x, 0, z);
      m.castShadow = !ghostly;
      m.frustumCulled = false;
      m.layers.enable(1);
      parent.add(m);
      return m;
    };
    piece(laptop.base, aluminium, mac, 0, 0.35);
    lid.position.set(-DEEP / 2, 0, 0);
    piece(laptop.lid, aluminium, lid, DEEP / 2, -0.7);
    piece(laptop.logo, light, lid, DEEP / 2, -1.12).position.y = WIDE / 2 - 2.5;
    if (!ghostly) {
      const middle = WIDE / 2 - 2.5;
      piece(laptop.screen, shine, lid, DEEP / 2, 0.02).position.y = middle;
      piece(laptop.keys, black, mac, -DEEP * 0.16, -0.06).position.y = middle;
    }
    mac.add(lid);
    root.add(mac);
    // One thing at a time: "mac" or one of the props
    const things = {mac: [...mac.children]};
    self.hold = name => {
      if (!things[name])
        things[name] = props[name].map(([geometry, look]) =>
          piece(geometry, look, mac, 0, 0)
        );
      Object.values(things).forEach(all =>
        all.forEach(m => (m.visible = false))
      );
      things[name].forEach(m => (m.visible = true));
      self.held = name;
    };
    const binds = {};
    [1, -1].forEach(side => {
      const [a, b, c] = [SHOULDER, ELBOW, WRIST].map(p => mirror(p, side));
      const [h, k, f] = [HIP, KNEE, ANKLE].map(p => mirror(p, side));
      binds[side] = {
        upper: rest(a, b, BACK),
        lower: rest(b, c, BACK),
        thigh: rest(h, k, FRONT),
        shin: rest(k, f, FRONT),
        arm: [v(a).distanceTo(v(b)), v(b).distanceTo(v(c))],
        leg: [v(h).distanceTo(v(k)), v(k).distanceTo(v(f))]
      };
    });

    const place = (bone, at, matrix, inverse) => {
      bone.position.copy(at);
      bone.quaternion.setFromRotationMatrix(matrix.multiply(inverse));
    };
    // Two bones that reach from `a` to `goal` and bend towards `pole`
    const reach = (bone, a, goal, [one, two], pole, up, low) => {
      const way = goal.clone().sub(a);
      const far = clamp(way.length(), 4, (one + two) * 0.995);
      way.normalize();
      const side = pole
        .clone()
        .addScaledVector(way, -pole.dot(way))
        .normalize();
      const x = (one * one - two * two + far * far) / (2 * far);
      const bend = Math.sqrt(Math.max(0, one * one - x * x));
      const middle = a
        .clone()
        .addScaledVector(way, x)
        .addScaledVector(side, bend);
      const end = a.clone().addScaledVector(way, far);
      place(bones[bone], a, frame(middle.clone().sub(a), pole), up);
      place(bones[bone + 1], middle, frame(end.clone().sub(middle), pole), low);
      reach.way = end.clone().sub(middle).normalize();
      return end;
    };
    const euler = new THREE.Euler();
    const torso = new THREE.Quaternion();
    const hipTurn = new THREE.Quaternion();
    const show = p => {
      const hips = new THREE.Vector3(p.hips[0], 57 + p.hips[1], p.hips[2]);
      torso.setFromEuler(euler.set(p.turn[0], p.turn[1], p.turn[2], "YXZ"));
      hipTurn.setFromEuler(euler.set(...hipsOf(p), "YXZ"));
      bones[PELVIS].position.copy(hips);
      bones[PELVIS].quaternion.copy(hipTurn);
      const waist = v([0, 9, 0]).applyQuaternion(hipTurn).add(hips);
      bones[CHEST].position.copy(waist);
      bones[CHEST].quaternion.copy(torso);
      const inChest = q => v(q).applyQuaternion(torso).add(waist);
      bones[HEAD].position.copy(inChest([0, 24, 0]));
      // The head keeps looking ahead
      bones[HEAD].quaternion.setFromEuler(euler.set(...headOf(p), "YXZ"));
      const palms = {};
      // The right side first: the left hand may hold on to the same hilt
      [-1, 1].forEach(side => {
        const bind = binds[side];
        const hand = side > 0 ? p.l : p.r;
        const goal = inChest([hand[0], hand[1] + 18, hand[2]]);
        if (side > 0 && p.grip > 0.01) {
          const hilt = v(p.mac[0]).normalize().applyQuaternion(torso);
          goal.lerp(
            palms[-1]
              .clone()
              .addScaledVector(hilt, -8)
              .addScaledVector(reach.way, -4),
            p.grip
          );
        }
        const wrist = reach(
          arm(side),
          inChest([SHOULDER[0] * side, SHOULDER[1] - 66, SHOULDER[2]]),
          goal,
          bind.arm,
          v([side * p.wing, -0.6, -0.7]).applyQuaternion(torso),
          bind.upper,
          bind.lower
        );
        palms[side] = wrist.addScaledVector(reach.way, 4.5);
        const hold = reach.way;
        const foot = footOf(side > 0 ? p.fl : p.fr);
        const end = reach(
          leg(side),
          v([HIP[0] * side, HIP[1] - 57, 0])
            .applyQuaternion(hipTurn)
            .add(hips),
          v(foot.slice(0, 3)),
          bind.leg,
          v([side * 0.25, 0.25, 1]),
          bind.thigh,
          bind.shin
        );
        const flat = bones[leg(side) + 2];
        flat.position.copy(end);
        flat.quaternion.setFromEuler(
          euler.set(foot[3], hipsOf(p)[1] * 0.4 + side * 0.14, 0)
        );
        reach.way = hold;
      });
      // The laptop sits in the right hand, or between both
      const y = v(p.mac[0]).normalize();
      const z = v(p.mac[1]).negate();
      z.addScaledVector(y, -y.dot(z)).normalize();
      mac.quaternion
        .setFromRotationMatrix(
          new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)
        )
        .premultiply(torso);
      mac.position
        .copy(palms[-1])
        .lerp(palms[-1].clone().add(palms[1]).multiplyScalar(0.5), p.two);
      lid.rotation.y = p.lid * 1.95;
      root.rotation.y = p.spin;
    };
    const copy = other => {
      if (other.held !== self.held) self.hold(other.held);
      bones.forEach((b, i) => {
        b.position.copy(other.bones[i].position);
        b.quaternion.copy(other.bones[i].quaternion);
      });
      mac.position.copy(other.mac.position);
      mac.quaternion.copy(other.mac.quaternion);
      lid.rotation.y = other.lid.rotation.y;
      root.rotation.y = other.root.rotation.y;
    };
    show(GUARD);
    Object.assign(self, {root, bones, mac, lid, show, copy, material});
    return self;
  };

  /* A ribbon of silk: a chain of points that hangs, lags behind and flutters.
     It lives outside the turning body, so that turning whips it around. */
  const ribbon = (width, count, length) => {
    const points = Array.from({length: count}, () => new THREE.Vector3());
    const old = points.map(p => p.clone());
    const geometry = own(new THREE.PlaneGeometry(1, 1, 2, count - 1));
    const mesh = new THREE.Mesh(geometry, silk);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.layers.enable(1);
    const gap = length / (count - 1);
    const spots = geometry.getAttribute("position");
    let started = false;
    const across = new THREE.Vector3();
    const way = new THREE.Vector3();
    const update = (anchor, sideways, drift, dt, clock, wind) => {
      if (!started) {
        points.forEach((p, i) => p.copy(anchor).add(v([0, -i * gap, -2])));
        old.forEach((o, i) => o.copy(points[i]));
        started = true;
      }
      points.forEach((p, i) => {
        if (!i) return p.copy(anchor);
        const keep = 0.8 + 0.13 * wind;
        const vx = (p.x - old[i].x) * keep;
        const vy = (p.y - old[i].y) * 0.93;
        const vz = (p.z - old[i].z) * keep;
        old[i].copy(p);
        const flap =
          Math.sin(clock * 7 - i * 0.9 + width) *
          (0.15 + wind * (1.85 + drift.length() * 0.9));
        p.x += vx - drift.x + sideways.x * flap * dt * 3;
        p.y += vy - 260 * dt * dt * 2.2;
        p.z += vz - drift.z + sideways.z * flap * dt * 3;
        return p;
      });
      for (let round = 0; round < 4; round++) {
        for (let i = 1; i < count; i++) {
          const p = points[i];
          way.copy(p).sub(points[i - 1]);
          const d = way.length() || 1;
          p.copy(points[i - 1]).addScaledVector(way, gap / d);
          // Neither into the body nor into the floor
          const out = len(p.x, p.z) || 1;
          const least = p.y > 50 ? 11 : 13;
          if (out < least) {
            p.x *= least / out;
            p.z *= least / out;
          }
          p.y = Math.max(p.y, 2);
        }
      }
      points.forEach((p, i) => {
        const t = i / (count - 1);
        across.copy(sideways).multiplyScalar((width / 2) * (0.75 + t * 0.5));
        const fold = Math.sin(clock * 5 - i) * t * 1.2;
        spots.setXYZ(i * 3, p.x - across.x, p.y, p.z - across.z);
        spots.setXYZ(
          i * 3 + 1,
          p.x + sideways.z * fold,
          p.y - (i === count - 1 ? 4 : 0),
          p.z - sideways.x * fold
        );
        spots.setXYZ(i * 3 + 2, p.x + across.x, p.y, p.z + across.z);
      });
      spots.needsUpdate = true;
      geometry.computeVertexNormals();
    };
    return {mesh, update};
  };

  /* The light a blade leaves behind: a strip through the places where its
     upper half has just been. */
  const bladeTrail = tilt => {
    const MANY = 72;
    const LIFE = 0.17;
    const marks = [];
    const geometry = own(new THREE.PlaneGeometry(1, 1, 1, MANY - 1));
    const spots = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const look = own(
      new THREE.ShaderMaterial({
        uniforms: {uColor: {value: new THREE.Color(2.6, 1.5, 0.45)}},
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        // x: 0 inside, 1 at the point; y: 1 fresh, 0 gone
        fragmentShader: `
          varying vec2 vUv;
          uniform vec3 uColor;
          void main() {
            float body = pow(clamp(vUv.x, 0.001, 1.0), 1.8) * vUv.y * vUv.y;
            float rim = smoothstep(0.8, 0.94, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
            vec3 c = uColor * body * 0.5 + (uColor * 0.4 + 0.7) * rim * vUv.y;
            gl_FragColor = vec4(c, body * 0.25);
          }`,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor
      })
    );
    const mesh = new THREE.Mesh(geometry, look);
    mesh.frustumCulled = false;
    mesh.layers.enable(1);
    mesh.renderOrder = 7;
    mesh.visible = false;
    tilt.add(mesh);
    const place = new THREE.Matrix4();
    return {
      color: look.uniforms.uColor.value,
      add(me, turning, dt) {
        marks.forEach(m => (m.age += dt));
        me.root.updateMatrix();
        me.mac.updateMatrix();
        place
          .copy(turning.matrix)
          .multiply(me.root.matrix)
          .multiply(me.mac.matrix);
        const tip = new THREE.Vector3(0, TIP, 0).applyMatrix4(place);
        const base = new THREE.Vector3(0, TIP * 0.42, 0).applyMatrix4(place);
        const before = marks[0];
        // Only what is fast can be seen
        const speed = before
          ? tip.distanceTo(before.tip) / Math.max(dt, 1e-4)
          : 0;
        marks.unshift({tip, base, age: 0, fast: smooth(350, 1100, speed)});
        marks.length = Math.min(marks.length, MANY);
        marks.stepped = true;
      },
      fade(dt) {
        if (!marks.stepped) marks.forEach(m => (m.age += dt));
        marks.stepped = false;
        while (marks.length && marks[marks.length - 1].age > LIFE) marks.pop();
        mesh.visible = marks.length > 2;
        if (!mesh.visible) return;
        for (let i = 0; i < MANY; i++) {
          const m = marks[Math.min(i, marks.length - 1)];
          spots.setXYZ(i * 2, m.base.x, m.base.y, m.base.z);
          spots.setXYZ(i * 2 + 1, m.tip.x, m.tip.y, m.tip.z);
          const fresh = Math.max(0, 1 - m.age / LIFE) * m.fast;
          uv.setXY(i * 2, 0, fresh);
          uv.setXY(i * 2 + 1, 1, fresh);
        }
        spots.needsUpdate = uv.needsUpdate = true;
      }
    };
  };

  return {
    owned,
    /* The hero; `tilt` is the leaning group the figure stands in. Every frame
       goes through move(), which eases between whatever poses come up. */
    hero(tilt) {
      const turning = new THREE.Group();
      const me = rig(suit);
      turning.add(me.root);
      tilt.add(turning);
      const silks = [
        {r: ribbon(6.5, 16, 58), bone: CHEST, at: [5.5, 24, -9], side: 1},
        {r: ribbon(6.5, 16, 48), bone: CHEST, at: [-3.5, 23, -10], side: 1},
        {r: ribbon(8.5, 12, 36), bone: PELVIS, at: [0, 2, 11.5], side: 1},
        {r: ribbon(9.5, 12, 40), bone: PELVIS, at: [0, 2, -11.5], side: 1}
      ];
      silks.forEach(s => tilt.add(s.r.mesh));
      let now = GUARD;
      let from = null; // where the strike under way began
      let last = null;
      let wind = 0;
      const anchor = new THREE.Vector3();
      const sideways = new THREE.Vector3();
      const drift = new THREE.Vector3();
      const edge = bladeTrail(tilt);
      return {
        turning,
        me,
        glint: edge.color,
        // act: null, "dash", or [strike, progress]; drift: ground covered
        move({clock, dt, pace, step, act, calm, dx, dz}) {
          const striking = act && act !== "dash";
          const cuts = striking && CUTS.includes(act[0]);
          turning.updateMatrix();
          // A finished turn is the same as no turn
          const settle = () => {
            if (Math.abs(now.spin) > 3)
              now = {
                ...now,
                spin: now.spin - Math.sign(now.spin) * Math.PI * 2
              };
          };
          if (cuts) {
            // Several looks at every frame, or a fast blade leaves corners
            if (!last || last[0] !== act[0] || last[1] > act[1]) {
              settle();
              from = now;
              last = [act[0], 0];
            }
            const start = last[1];
            const steps = clamp(Math.ceil((act[1] - start) / 0.012), 1, 8);
            for (let n = 1; n <= steps; n++) {
              now = strikeAt(
                [act[0], start + ((act[1] - start) * n) / steps],
                from
              );
              me.show(now);
              if (SWORDS.includes(me.held)) edge.add(me, turning, dt / steps);
            }
            last = [...act];
          } else {
            last = null;
            let goal;
            let speed = pace > 0.1 ? 26 : 10;
            if (act === "dash") {
              goal = DASH;
              speed = 40;
            } else if (striking) {
              goal = strikeAt(act);
              speed = 45;
            } else {
              goal = stance(clock, step, pace, calm, me.held);
            }
            settle();
            now = blend(now, goal, 1 - Math.exp(-dt * speed));
            me.show(now);
          }
          edge.fade(dt);
          me.root.updateMatrix();
          // Silk flies in a run and in a fight; on a walk it just hangs
          const blown = act && act[0] !== "pick" && act[0] !== "toss";
          const gust = cuts || act === "dash" ? 1 : blown ? 0.1 : running(pace);
          wind += (gust - wind) * (1 - Math.exp(-dt * 6));
          drift
            .set(dx, 0, dz)
            .multiplyScalar(0.03 + 0.77 * wind)
            .clampLength(0, 16);
          silks.forEach(({r, bone, at}) => {
            const b = me.bones[bone];
            anchor
              .set(...at)
              .applyQuaternion(b.quaternion)
              .add(b.position)
              .applyMatrix4(me.root.matrix)
              .applyMatrix4(turning.matrix);
            const facing = turning.rotation.y + me.root.rotation.y;
            sideways.set(Math.cos(facing), 0, -Math.sin(facing));
            r.update(anchor, sideways, drift, Math.min(dt, 0.033), clock, wind);
          });
        }
      };
    },
    // A see-through double; it can copy the hero or fight by itself
    double(tilt, color, power) {
      const turning = new THREE.Group();
      const me = rig(spirit(color, power));
      turning.add(me.root);
      tilt.add(turning);
      let now = GUARD;
      return {
        turning,
        me,
        power: me.material.uniforms.uPower,
        move({clock, dt, pace, step, act, calm}) {
          const goal = act
            ? strikeAt(act)
            : stance(clock, step, pace, calm, "mac");
          now = blend(now, goal, 1 - Math.exp(-dt * (act ? 45 : 14)));
          now.spin = act ? goal.spin : 0;
          me.show(now);
        }
      };
    }
  };
}
