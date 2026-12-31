import * as THREE from "three";
import {
  both,
  clamp,
  egg,
  melt,
  rod,
  sculpt,
  sculpted,
  sculptMaterial,
  smooth
} from "./sculpt";

/* The one enemy of both acts: a thing with many heads that grows out of the
   floor. Its body is about 120 high, y up, facing +z; with the necks up it is
   about 210 high. Heads are cut off and grow back, and behind the ribs is a
   heart that can only be reached when no head is left.
   What the owner may set, everything eases towards it:
     rage   0 to 1  heads up, jaws open, arms raised
     slump  0 to 1  the necks lie down
     ribs   0 to 1  the chest opens
     look   a point in the space of `body` that the heads watch
     heads[i]: on (it has a head), low (hangs down in front), bite (0 to 1 on
     the way to `goal`), jaw (0 to 1), hurt (1 when hit, fades) */

const HIDE = "#4a2a33";
const BACK = "#1f1826";
const FLESH = "#64201d";
// Old bone: grey-brown, darker in the hollows, with fine cracks
const PALE = new THREE.Color("#7d6d55");
const STAIN = new THREE.Color("#2e2019");
const tint = new THREE.Color();
const stained = (x, y, z) => {
  const n =
    Math.sin(x * 0.31 + Math.sin(y * 0.23) * 1.4) *
    Math.sin(y * 0.27 + z * 0.19 + 1);
  const crack = Math.abs(
    Math.sin(x * 0.5 + Math.sin(z * 0.37) * 2) + Math.sin(z * 0.33 + y * 0.6)
  );
  return tint
    .copy(PALE)
    .lerp(STAIN, clamp(0.28 + n * 0.45 + (crack < 0.09 ? 0.5 : 0), 0, 0.85));
};
const EMBER = "#d41a02";
const EYE = "#b01400";
const STEEL = {color: "#8d95a5", rough: 0.35, metal: 1};
const SHOULDER = [47, 84, -4];
const RIB = [29, 0, 12];
const JAW = [0, -3, 3];
const LINKS = 15; // bones of one neck
// [where the neck begins, where its head looms, where it hangs, size]
const PLACES = [
  [[0, 108, 2], [0, 162, 34], [0, 108, 88], 1.12],
  [[-18, 104, 2], [-62, 142, 40], [-60, 88, 84], 0.94],
  [[18, 104, 2], [62, 142, 40], [60, 88, 84], 0.94],
  [[-32, 96, 0], [-112, 104, 38], [-112, 58, 62], 0.86],
  [[32, 96, 0], [112, 104, 38], [112, 58, 62], 0.86],
  [[-9, 108, -8], [-36, 194, 8], [-32, 96, 84], 0.8],
  [[9, 108, -8], [36, 194, 8], [32, 96, 84], 0.8]
];
export const HEADS = PLACES.length;

const v = p => new THREE.Vector3(...p);
const to = (p, side) => [p[0] * side, p[1], p[2]];

export const createBeast = () => sculpted("beast", buildBeast);

function buildBeast() {
  const owned = [];
  const own = o => {
    owned.push(o);
    return o;
  };
  const look = () => own(sculptMaterial(5));
  const carve = (layers, low, high, cell) =>
    own(sculpt({layers, weights: () => [[0, 1]], low, high, cell}));
  const bone = (d, extra) => ({d, color: stained, rough: 0.42, ...extra});
  const thorn = (a, b, wide) => rod(a, b, wide, 0.3);

  /* The body: hips sunk into the floor, a hump of shoulders, an open chest */
  const flesh = melt(
    14,
    egg([0, 8, -12], [84, 30, 46]),
    both(egg([56, 6, 14], [30, 17, 26])),
    egg([0, 58, -8], [38, 36, 27]),
    egg([0, 88, -14], [48, 23, 28]),
    both(egg([46, 85, -8], [23, 21, 23])),
    both(egg([22, 80, 10], [20, 12, 13])),
    both(rod([16, 94, -2], [21, 110, 3], 14, 9)),
    rod([0, 94, -2], [0, 116, 3], 15, 10)
  );
  const hollow = egg([0, 53, 22], [21, 23, 24]);
  const trunk = (x, y, z) =>
    Math.max(
      flesh(x, y, z) +
        0.9 * Math.sin(y * 0.42 + Math.abs(x) * 0.12) * Math.sin(x * 0.3 + 1),
      -hollow(x, y, z)
    );
  // Fire shows through where the skin has split
  const split = (x, y, z) =>
    Math.sin(Math.abs(x) * 0.12 + Math.sin(y * 0.13) * 1.7) +
    Math.sin(y * 0.14 + Math.sin(z * 0.12 + Math.abs(x) * 0.07) * 1.9);
  const body = carve(
    [
      {
        d: trunk,
        color: (x, y, z) =>
          hollow(x, y, z) < 3 ? FLESH : z < -6 + (y - 50) * 0.1 ? BACK : HIDE,
        rough: 0.6
      },
      {
        d: (x, y, z) =>
          Math.max(
            trunk(x, y, z) - 0.5,
            (Math.abs(split(x, y, z)) - 0.05) * 6,
            hollow(x, y, z) < 4 ? 9 : -9
          ),
        color: EMBER,
        rough: 0.5,
        glow: 1
      },
      ...[
        [[42, 100, -8], [58, 128, -16], 6],
        [[58, 96, -6], [82, 114, -10], 5],
        [[63, 84, -4], [88, 92, -2], 4],
        [[28, 104, -22], [36, 130, -40], 5],
        [[44, 40, 8], [62, 50, 18], 3.6],
        [[52, 22, 14], [72, 30, 28], 4]
      ].map(at => bone(both(thorn(...at)))),
      // Those who tried before left their swords in its back
      ...[
        [
          [-34, 96, -20],
          [-50, 142, -34]
        ],
        [
          [24, 98, -30],
          [30, 146, -52]
        ]
      ].flatMap(([a, b]) => {
        const at = t => a.map((n, i) => n + (b[i] - n) * t);
        const cross = at(0.74);
        return [
          {d: rod(a, at(0.74), 1.9, 1.9), ...STEEL},
          {
            d: rod(
              [cross[0] - 8, cross[1] - 1, cross[2]],
              [cross[0] + 8, cross[1] + 1, cross[2]],
              1.6,
              1.6
            ),
            ...STEEL
          },
          {d: rod(at(0.74), b, 1.5, 2.1), color: "#5d3424", rough: 0.8}
        ];
      })
    ],
    [-100, -14, -62],
    [100, 150, 50],
    1.9
  );
  const heartShape = carve(
    [
      {
        d: melt(
          5,
          egg([-5, 4, 0], [9, 10, 8]),
          egg([6, 3, 0], [8, 9, 8]),
          egg([0, -7, 1], [7, 10, 7])
        ),
        color: (x, y, z) =>
          Math.sin(x * 0.7 + y * 0.5) * Math.sin(y * 0.8 - z) > -0.15
            ? EMBER
            : "#ff9a30",
        rough: 0.4,
        glow: 1
      }
    ],
    [-18, -20, -12],
    [18, 18, 12],
    1.3
  );
  const cage = side =>
    carve(
      [0, 1, 2, 3, 4].map(k => {
        const y = 74 - k * 9.5;
        const wide = 25 - Math.abs(k - 1.5) * 1.6;
        return bone(
          melt(
            1.5,
            rod(
              to([wide + 4, y + 3, 10], side),
              to([wide - 2, y, 28], side),
              3.4,
              2.9
            ),
            rod(
              to([wide - 2, y, 28], side),
              to([9, y - 4, 38], side),
              2.9,
              2.3
            ),
            rod(to([9, y - 4, 38], side), to([2.4, y - 8, 39], side), 2.3, 0.6)
          )
        );
      }),
      side > 0 ? [-2, 22, 2] : [-36, 22, 2],
      side > 0 ? [36, 84, 46] : [2, 84, 46],
      1.3
    ).translate(-RIB[0] * side, 0, -RIB[2]);

  /* An arm as thick as a tree, its knuckles on the ground */
  const limb = side => {
    const elbow = to([84, 46, 4], side);
    const fist = to([74, 12, 42], side);
    const d = melt(
      8,
      egg(to(SHOULDER, side), [19, 20, 19]),
      rod(to(SHOULDER, side), elbow, 19, 13),
      rod(elbow, fist, 14, 18),
      egg(fist, [19, 13, 17])
    );
    return carve(
      [
        {
          d: (x, y, z) =>
            d(x, y, z) + 0.7 * Math.sin(y * 0.5) * Math.sin(z * 0.4),
          color: (x, y, z) => (z < y * 0.1 - 6 ? BACK : HIDE),
          rough: 0.6
        },
        {
          d: (x, y, z) =>
            Math.max(
              d(x, y, z) - 0.5,
              (Math.abs(split(x + 9, y, z)) - 0.05) * 6
            ),
          color: EMBER,
          rough: 0.5,
          glow: 1
        },
        ...[-9, -3, 4, 11].map(n =>
          bone(
            melt(
              1,
              rod(
                to([74 + n, 13, 52], side),
                to([74 + n * 1.3, 10, 64], side),
                4,
                2.8
              ),
              rod(
                to([74 + n * 1.3, 10, 64], side),
                to([74 + n * 1.4, 1, 72], side),
                2.8,
                0.4
              )
            )
          )
        ),
        bone(thorn(to([88, 48, 0], side), to([108, 60, -14], side), 5)),
        bone(thorn(to([84, 34, 18], side), to([100, 40, 20], side), 3.6))
      ],
      side > 0 ? [24, -2, -26] : [-112, -2, -26],
      side > 0 ? [112, 106, 76] : [-24, 106, 76],
      1.9
    ).translate(...to(SHOULDER, side).map(n => -n));
  };

  /* A head: half dragon, half bare skull, four eyes */
  const TEETH = [12, 17, 22, 27, 32, 37, 41];
  const cheek = z => 9.4 - Math.max(0, z - 22) * 0.2;
  const sockets = both(egg([9.6, 7, 18], [5, 3.8, 6]));
  const nose = both(egg([3.9, 4.2, 45], [1.1, 1.5, 5]));
  const face = melt(
    5,
    egg([0, 4, 4], [15, 13, 17]),
    egg([0, 0.4, 25], [9.6, 5.6, 21]),
    rod([0, 11, 12], [0, 6, 42], 3.4, 2.6),
    both(rod([6, 3, 14], [4.6, 1.5, 43], 3.2, 2.7)),
    both(egg([9, 10, 15], [6, 4, 9])),
    both(rod([11, -1, 4], [17, -9, -4], 5.5, 2.4))
  );
  const skull = carve(
    [
      {
        d: (x, y, z) =>
          Math.max(face(x, y, z), -sockets(x, y, z), -nose(x, y, z), -3.4 - y),
        color: (x, y, z) =>
          Math.min(sockets(x, y, z), nose(x, y, z)) < 1.3
            ? "#1a0c0e"
            : y > 1.5 - z * 0.05 + Math.sin(x * 0.9 + z * 0.4)
            ? stained(x, y, z)
            : HIDE,
        rough: 0.5
      },
      {
        d: both(egg([9.4, 7, 17.8], [3.6, 2.4, 4])),
        color: EYE,
        glow: 1,
        rough: 0.5
      },
      {
        d: both(egg([6.4, 8.6, 28], [2, 1.5, 2.6])),
        color: EYE,
        glow: 1,
        rough: 0.5
      },
      {
        d: egg([0, -2.6, 14], [6.4, 2.6, 13]),
        color: EMBER,
        glow: 1,
        rough: 0.5
      },
      ...TEETH.map((z, i) =>
        bone(
          both(
            thorn(
              [cheek(z), -2, z],
              [
                cheek(z) + 0.6,
                i === 5 ? -19 : i % 3 === 1 ? -14 : -9.5,
                z + 1.5
              ],
              i === 5 ? 2.6 : 1.9
            )
          )
        )
      ),
      bone(both(thorn([2.2, -3, 45], [2.2, -10, 47], 1.5))),
      bone(
        both(
          melt(
            2,
            rod([8, 13, 0], [18, 25, -11], 5, 3.8),
            rod([18, 25, -11], [22, 35, -29], 3.8, 2.3),
            rod([22, 35, -29], [14, 47, -43], 2.3, 0.3)
          )
        )
      ),
      bone(both(thorn([13, 5, -2], [30, 9, -20], 3.8))),
      bone(both(thorn([14, -4, 0], [26, -10, -14], 3))),
      ...[0, 1, 2].map(n =>
        bone(
          thorn([0, 15 - n * 1.5, 6 - n * 8], [0, 25 - n * 2, -4 - n * 10], 2.6)
        )
      )
    ],
    [-32, -16, -46],
    [32, 49, 50],
    1.05
  );
  const jaw = carve(
    [
      {
        d: melt(
          3.5,
          both(rod([10, -4, 1], [7, -7, 29], 4.4, 3)),
          rod([-5, -7, 34], [5, -7, 34], 3.2, 3.2),
          egg([0, -8, 18], [8, 2.6, 16])
        ),
        color: (x, y) => (y > -6.4 ? "#2b0a0b" : HIDE),
        rough: 0.6
      },
      // A tongue, forked
      {
        d: melt(
          2,
          rod([0, -4.6, 6], [0, -3.4, 24], 3.6, 2.6),
          both(rod([0.4, -3.4, 24], [4, -1.5, 37], 2, 0.5))
        ),
        color: "#8f1f1c",
        rough: 0.3
      },
      ...[14, 20, 26, 32, 37].map((z, i) =>
        bone(
          both(
            thorn(
              [Math.min(7.2, 38 - z + 2), -7, z],
              [Math.min(7.6, 38 - z + 2.4), i % 2 ? 1 : 4, z + 2],
              1.7
            )
          )
        )
      ),
      bone(both(thorn([4, -9, 32], [7, -17, 36], 2)))
    ],
    [-17, -19, -5],
    [17, 7, 41],
    1.05
  ).translate(...JAW.map(n => -n));
  // One bone of a neck; y runs along the neck, the back is at -z
  const link = carve(
    [
      {
        d: (x, y, z) =>
          egg([0, 0, 0], [10.5, 13, 11])(x, y, z) +
          0.5 * Math.sin(Math.atan2(x, z) * 9),
        color: (x, y, z) => (z > 7 ? FLESH : z < 1 ? BACK : HIDE),
        rough: 0.5
      },
      // Plates on the throat
      bone((x, y, z) =>
        Math.max(egg([0, 1, 3], [9.8, 6, 9.6])(x, y, z), 6.5 - z, y - 3.4)
      ),
      bone(thorn([0, 1, -8], [0, 9, -22], 3.2)),
      bone(both(thorn([8, 1, -3], [16.5, 6, -9], 2.2)))
    ],
    [-18, -14, -24],
    [18, 14, 14],
    1.8 // there are many of them, each only a few pixels wide
  );

  const root = new THREE.Group();
  const lean = new THREE.Group();
  lean.rotation.x = 0.5;
  lean.position.z = 14;
  root.add(lean);
  const skin = look();
  const put = (geometry, material, parent, at = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.layers.enable(1);
    parent.add(mesh);
    return mesh;
  };
  const torso = put(body, skin, lean);
  const heart = put(heartShape, look(), lean, [0, 55, 20]);
  const cages = [1, -1].map(side => ({
    side,
    mesh: put(cage(side), skin, lean, to(RIB, side))
  }));
  const arms = [1, -1].map(side => ({
    side,
    mesh: put(limb(side), skin, lean, to(SHOULDER, side))
  }));
  const makeHead = parent => {
    const group = new THREE.Group();
    parent.add(group);
    const material = look();
    put(skull, material, group);
    return {group, material, jaw: put(jaw, material, group, JAW)};
  };
  const necks = new THREE.InstancedMesh(link, skin, HEADS * LINKS);
  necks.frustumCulled = false;
  necks.castShadow = necks.receiveShadow = true;
  necks.layers.enable(1);
  lean.add(necks);

  const heads = PLACES.map(([from, high, low, size], i) => ({
    ...makeHead(lean),
    from: v(from),
    high: v(high),
    hang: v(low),
    size,
    seed: i * 1.7,
    spot: v(high), // where it is now
    on: i < 3,
    grown: i < 3 ? 1 : 0,
    low: 0,
    down: 0,
    bite: 0,
    goal: v(low),
    open: 0,
    hurt: 0
  }));
  // Heads that have been cut off roll away
  const loose = [0, 1, 2, 3].map(() => ({
    ...makeHead(root),
    age: 9,
    way: new THREE.Vector3()
  }));

  const beast = {
    root,
    lean,
    heads,
    heart,
    rage: 0,
    slump: 0,
    ribs: 0,
    look: v([0, 40, 200]),
    place(x, y, size) {
      root.position.set(x, -y, 0);
      root.scale.setScalar(size);
    },
    // As it was before anyone touched it
    reset(count) {
      Object.assign(beast, {rage: 0, slump: 0, ribs: 0});
      Object.assign(now, {rage: 0, slump: 0, ribs: 0});
      heads.forEach((h, i) => {
        const on = i < count;
        Object.assign(h, {
          on,
          never: !on, // not even a stump yet
          grown: on ? 1 : 0,
          low: 0,
          bite: 0,
          hurt: 0
        });
      });
      loose.forEach(o => (o.age = 9));
    },
    grow(i) {
      heads[i].on = true;
      heads[i].never = false;
    },
    // Where a head can be hit, and where the heart is, on the page
    faceOf: i => beast.toPage(face_.copy(FACE), heads[i].group),
    heartAt: () => beast.toPage(face_.set(0, 0, 0), heart),
    cut(i, push = 0) {
      const h = heads[i];
      const o = loose.reduce((a, b) => (b.age > a.age ? b : a));
      h.on = false;
      h.grown = 0.42;
      h.bite = 0;
      lean.updateMatrix();
      o.age = 0;
      o.size = h.size;
      o.group.position.copy(h.spot).applyMatrix4(lean.matrix);
      o.group.quaternion.copy(h.group.quaternion).premultiply(lean.quaternion);
      o.way.set(push + Math.sin(i * 5) * 40, 70, 150);
      o.jaw.rotation.x = 0.7;
    },
    // A point of the page (y down, z towards the reader) as the heads see it
    toBody: (x, y, z) => {
      root.updateMatrixWorld(true);
      return lean.worldToLocal(new THREE.Vector3(x, -y, z));
    },
    toPage(point, of = lean) {
      const p = of.localToWorld(point);
      return {x: p.x, y: -p.y, z: p.z};
    },
    update(dt, clock) {
      root.updateMatrixWorld(true);
      const ease = k => 1 - Math.exp(-dt * k);
      ["rage", "slump", "ribs"].forEach(
        k => (now[k] += (beast[k] - now[k]) * ease(k === "ribs" ? 6 : 5))
      );
      const breath = Math.sin(clock * 1.7);
      const {rage, slump, ribs} = now;
      torso.scale.set(
        1 + breath * 0.008,
        1 + breath * 0.012,
        1 + breath * 0.02
      );
      const beat = Math.pow(Math.max(0, Math.sin(clock * (4 + ribs * 3))), 6);
      heart.scale.setScalar(1 + beat * 0.16 + ribs * 0.35);
      heart.position.z = 20 + ribs * 16;
      cages.forEach(({side, mesh}) => {
        mesh.rotation.y = side * (ribs * 1.75 + breath * 0.03);
      });
      arms.forEach(({side, mesh}) => {
        mesh.rotation.set(
          -rage * 0.95 + breath * 0.03 + slump * 0.25,
          0,
          side * (rage * 0.5 + breath * 0.015)
        );
      });
      heads.forEach((h, i) => moveHead(h, i, clock, ease));
      necks.instanceMatrix.needsUpdate = true;
      loose.forEach(o => {
        o.group.visible = o.age < 1.5;
        if (!o.group.visible) return;
        o.age += dt;
        o.way.z -= 520 * dt;
        o.group.position.addScaledVector(o.way, dt);
        if (o.group.position.z < 20) {
          o.group.position.z = 20;
          o.way.multiplyScalar(0.5).setZ(Math.abs(o.way.z));
        }
        o.group.rotateX(dt * 6 * Math.max(0, 1 - o.age));
        o.group.rotateZ(dt * 4 * Math.max(0, 1 - o.age));
        o.group.scale.setScalar(o.size * clamp((1.5 - o.age) * 3, 0.01, 1));
      });
    },
    dispose() {
      necks.dispose();
      owned.forEach(o => o.dispose());
    }
  };
  const FACE = v([0, 2, 24]);
  const face_ = new THREE.Vector3();
  const now = {rage: 0, slump: 0, ribs: 0};

  const goal = new THREE.Vector3();
  const bent = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const spot = new THREE.Vector3();
  const next = new THREE.Vector3();
  const o = new THREE.Object3D();
  const matrix = new THREE.Matrix4();
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const curve = (h, t, out) => {
    const u = 1 - t;
    return out
      .copy(h.from)
      .multiplyScalar(u * u * u)
      .addScaledVector(a, 3 * u * u * t)
      .addScaledVector(b, 3 * u * t * t)
      .addScaledVector(bent, t * t * t);
  };
  const moveHead = (h, i, clock, ease) => {
    const {rage, slump} = now;
    const s = clock * (1.1 + (i % 3) * 0.17) + h.seed;
    h.down += (h.low - h.down) * ease(4);
    h.grown += ((h.on ? 1 : 0.42) - h.grown) * ease(h.on ? 5 : 9);
    if (h.never) h.grown = 0;
    h.hurt *= 1 - ease(8);
    goal
      .copy(h.high)
      .lerp(h.hang, h.down * (1 - rage))
      .add(
        next.set(
          Math.sin(s) * 9,
          Math.sin(s * 1.37 + 1) * 6 + rage * 16,
          Math.cos(s * 0.8) * 9 - h.hurt * 16
        )
      );
    goal.lerp(next.set(h.hang.x * 1.25, 14, h.hang.z + 6), slump);
    if (h.bite > 0) goal.lerp(h.goal, h.bite);
    else if (h.bite < 0) goal.add(next.set(0, -h.bite * 26, h.bite * 34));
    h.spot.lerp(goal, h.bite > 0 ? 1 : ease(9));
    // A stump, or a head that is still growing, does not reach that far
    bent.copy(h.from).lerp(h.spot, h.grown);
    // They watch the hero, with the face turned up to the reader
    aim.copy(beast.look).sub(bent).normalize();
    aim.add(next.set(0, 0.75, 0.75)).normalize();
    aim.lerp(next.set(h.from.x * 0.012, 0.35, 1).normalize(), rage * 0.7);
    aim.lerp(next.set(h.from.x * 0.01, -0.5, 1).normalize(), slump);
    aim.normalize();
    const reach = h.from.distanceTo(bent);
    a.copy(h.from).add(next.set(h.from.x * 0.7, 0.5 * reach, -6));
    b.copy(bent)
      .addScaledVector(aim, -0.32 * reach)
      .add(next.set(0, 0.26 * reach * (1 - slump), 0));
    for (let n = 0; n < LINKS; n++) {
      const t = n / (LINKS - 1);
      curve(h, t, spot);
      curve(h, Math.min(1, t + 0.02), next);
      if (t > 0.97) curve(h, 0.96, next).sub(spot).negate().add(spot);
      Y.copy(next).sub(spot).normalize();
      Z.set(0, 0.001, 1).addScaledVector(Y, -Y.z).normalize();
      X.crossVectors(Y, Z);
      matrix.makeBasis(X, Y, Z);
      o.quaternion.setFromRotationMatrix(matrix);
      o.position.copy(spot);
      const wide = (1.5 - 0.62 * smooth(0, 1, t)) * h.size;
      const long = Math.max(0.35, reach / 92);
      o.scale.set(wide, wide * Math.min(1.5, long * 1.25), wide);
      if (h.grown < 0.02) o.scale.setScalar(0.0001);
      o.updateMatrix();
      necks.setMatrixAt(i * LINKS + n, o.matrix);
    }
    h.group.visible = h.on && h.grown > 0.45;
    h.group.position.copy(bent);
    o.position.copy(bent);
    Z.copy(aim);
    X.set(0, 1, 0).cross(Z).normalize();
    Y.crossVectors(Z, X);
    h.group.quaternion.setFromRotationMatrix(matrix.makeBasis(X, Y, Z));
    h.group.rotateZ(
      Math.sin(s * 0.9) * 0.16 + h.hurt * Math.sin(clock * 50) * 0.2
    );
    h.group.scale.setScalar(h.size * smooth(0.45, 0.95, h.grown));
    const wants = Math.max(
      rage,
      h.bite < 0 ? 1 : h.bite > 0 && h.bite < 0.8 ? 1 : 0,
      h.hurt * 0.8,
      0.42 + 0.16 * Math.sin(s * 1.9)
    );
    h.open += (wants * (1 - slump * 0.6) - h.open) * ease(14);
    h.jaw.rotation.x = h.open * 0.85;
    h.material.emissive.setRGB(h.hurt * 0.4, h.hurt * 0.11, h.hurt * 0.04);
  };
  return beast;
}
