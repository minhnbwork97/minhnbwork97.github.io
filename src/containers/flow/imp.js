import * as THREE from "three";
import {
  both,
  clamp,
  egg,
  melt,
  rod,
  sculpt,
  sculpted,
  sculptMaterial
} from "./sculpt";

/* A small horned thief that carries a soul in its belly, about 66 high and
   facing +z. Limbs are pieces of their own that swing from their joints. The
   elite is the same beast in golden armour, with larger horns. */

const COMMON = {
  hide: "#8a4436",
  back: "#5d3345",
  bone: "#dcc79c",
  soul: "#2f9dff",
  ember: "#ffb02e"
};
const ELITE = {
  hide: "#3f4a86",
  back: "#2a2550",
  bone: "#ffcf6a",
  soul: "#ff9d1c",
  ember: "#7fe0ff"
};
const GOLD = {color: "#ffc152", rough: 0.28, metal: 1};
const ARM = [11.5, 34, 2];
const LEG = [6.5, 19, 0];

export function createImps(own) {
  const skin = own(sculptMaterial(4));
  const carve = (layers, low, high) =>
    own(sculpt({layers, weights: () => [[0, 1]], low, high, cell: 0.8}));
  const fur =
    (d, amount = 0.35) =>
    (x, y, z) =>
      d(x, y, z) + amount * Math.sin(y * 0.8 + z * 0.5) * Math.sin(x * 0.9);

  const shape = elite => {
    const {
      hide: HIDE,
      back: BACK,
      bone: BONE,
      soul: SOUL,
      ember: EMBER
    } = elite ? ELITE : COMMON;
    const trunk = fur(
      melt(
        6,
        egg([0, 27, -1], [12.5, 13.5, 10.5]),
        egg([0, 35, -4], [13.5, 8, 9]),
        egg([0, 47, 5], [12.6, 10, 10.6]),
        both(egg([6, 43, 11], [5.4, 4.4, 5])),
        both(rod([9, 49, 3], [26, 57, -3], 4, 0.5)), // ears
        rod([0, 20, -9], [0, 10, -17], 3.4, 2.2),
        rod([0, 10, -17], [0, 13, -27], 2.2, 0.6)
      )
    );
    const eyes = both(melt(0.5, rod([3, 47.4, 15], [8.4, 50, 12.2], 1.5, 1.1)));
    const mouth = (x, y, z) =>
      Math.max(
        egg([0, 41, 14], [7.6, 2.6, 5])(x, y, z),
        1.3 - Math.abs(((x + 40) % 3) - 1.5) * 1.6 - Math.abs(y - 41) * 0.6
      );
    const body = carve(
      [
        {
          d: trunk,
          color: (x, y, z) => (z < -3 + (y - 30) * 0.12 ? BACK : HIDE),
          rough: 0.62
        },
        {
          d: both(
            elite
              ? melt(
                  1.5,
                  rod([6, 54, 5], [17, 61, 1], 4, 3.1),
                  rod([17, 61, 1], [23, 72, 5], 3.1, 1.9),
                  rod([23, 72, 5], [18, 84, 12], 1.9, 0.3)
                )
              : melt(
                  1.5,
                  rod([5.5, 54, 6], [11, 62, 5], 3, 2.1),
                  rod([11, 62, 5], [9, 70, 10], 2.1, 0.3)
                )
          ),
          color: BONE,
          rough: 0.4,
          metal: elite ? 1 : 0
        },
        ...(elite ? armour : []),
        ...[0, 1, 2].map(n => ({
          d: rod([0, 47 - n * 9, -9], [0, 51 - n * 9, -15 + n], 2, 0.3),
          color: BONE,
          rough: 0.4
        })),
        {d: eyes, color: EMBER, rough: 0.5, glow: 1},
        {d: mouth, color: "#ff7a1c", rough: 0.5, glow: 1},
        {d: egg([0, 26, 9.4], [5, 6.4, 2.6]), color: SOUL, rough: 0.5, glow: 1}
      ],
      [-29, -1, -30],
      [29, elite ? 87 : 74, 22]
    );
    const limbs = side => {
      const to = p => [p[0] * side, p[1], p[2]];
      const claw = (a, b) => ({
        d: rod(to(a), to(b), 1.4, 0.2),
        color: BONE,
        rough: 0.4
      });
      const arm = carve(
        [
          {
            d: fur(
              melt(
                2.5,
                rod(to(ARM), to([19, 24, 1]), 4.6, 3.4),
                rod(to([19, 24, 1]), to([18, 14, 10]), 3.4, 4.2)
              )
            ),
            color: HIDE,
            rough: 0.62
          },
          claw([15.5, 13, 12], [13.5, 7, 18]),
          claw([18, 12.4, 13], [17.5, 6, 19.5]),
          claw([20.4, 13, 12], [21.5, 7, 18])
        ],
        side > 0 ? [5, 3, -7] : [-27, 3, -7],
        side > 0 ? [27, 42, 23] : [-5, 42, 23]
      );
      const leg = carve(
        [
          {
            d: melt(
              2.5,
              rod(to(LEG), to([9, 11, 4]), 5.4, 3.6),
              rod(to([9, 11, 4]), to([8.5, 4, 0]), 3.4, 2.8),
              egg(to([9, 3, 4]), [4.2, 3, 6.6])
            ),
            color: BACK,
            rough: 0.6
          },
          claw([7, 2.4, 9], [6.4, 1.2, 14]),
          claw([11, 2.4, 9], [11.8, 1.2, 14])
        ],
        side > 0 ? [-1, -1.5, -8] : [-16, -1.5, -8],
        side > 0 ? [16, 26, 16] : [1, 26, 16]
      );
      arm.translate(...to(ARM).map(n => -n));
      leg.translate(...to(LEG).map(n => -n));
      return {side, arm, leg};
    };
    return {body, pairs: [1, -1].map(limbs)};
  };
  // Spiked shoulder plates, a crest and a belt
  const armour = [
    {
      d: both((x, y, z) =>
        Math.max(egg([15, 38, -1], [9.5, 7.5, 9])(x, y, z), 35 - y)
      ),
      ...GOLD
    },
    {
      d: both(
        melt(
          0.6,
          rod([17, 43, -1], [25, 53, -3], 2.3, 0.3),
          rod([20, 39, 4], [28, 44, 6], 1.9, 0.3)
        )
      ),
      ...GOLD
    },
    {
      d: melt(
        0.8,
        rod([0, 54, 12], [0, 65, 10], 2.4, 0.3),
        both(rod([1, 54, 12.5], [7, 52, 12], 1.6, 0.9))
      ),
      ...GOLD
    },
    {
      d: (x, y, z) =>
        Math.max(
          egg([0, 25, -1], [13.6, 14.5, 11.6])(x, y, z),
          Math.abs(y - 17.5) - 1.9
        ),
      ...GOLD
    }
  ];
  const shapes = {};

  // One imp: put `body` wherever it lives and call move() every frame
  return (elite = false) => {
    if (!shapes[elite])
      shapes[elite] = sculpted(`imp ${elite}`, () => shape(elite));
    const {body, pairs} = shapes[elite];
    const root = new THREE.Group();
    const trunk_ = new THREE.Group();
    root.add(trunk_);
    const piece = (geometry, parent, at = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(geometry, skin);
      mesh.position.set(...at);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.layers.enable(1);
      parent.add(mesh);
      return mesh;
    };
    piece(body, trunk_);
    const joints = pairs.map(({side, arm, leg}) => ({
      side,
      arm: piece(arm, trunk_, [ARM[0] * side, ARM[1], ARM[2]]),
      leg: piece(leg, root, [LEG[0] * side, LEG[1], LEG[2]])
    }));
    return {
      body: root,
      // pace 0 to 1; bite 1 when it snaps, hurt 1 when hit, both fading to 0
      move({clock, step, pace, bite = 0, hurt = 0}) {
        const s = Math.sin(step);
        const idle = Math.sin(clock * 3.2);
        const p = clamp(pace, 0, 1);
        trunk_.position.y = Math.abs(Math.cos(step)) * 3.4 * p + idle * 0.6;
        trunk_.rotation.set(
          0.1 + p * 0.14 + bite * 0.45 - hurt * 0.75,
          s * 0.14 * p,
          s * 0.12 * p + Math.sin(clock * 1.7) * 0.04 * (1 - p)
        );
        joints.forEach(({side, arm, leg}) => {
          leg.rotation.x = -s * side * 0.75 * p;
          leg.position.y = LEG[1] + Math.max(0, Math.cos(step) * side) * 4 * p;
          arm.rotation.set(
            s * side * 0.6 * p - 0.25 + idle * 0.07 - bite * 1.5 - hurt * 1.1,
            0,
            side * (0.12 + bite * 0.25)
          );
        });
      }
    };
  };
}
