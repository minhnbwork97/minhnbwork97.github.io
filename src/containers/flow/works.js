import * as THREE from "three";
import {createImps} from "./imp";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {flameFragment, glowFragment, raysFragment} from "./shaders";
import {
  createHammer,
  createOre,
  createSword,
  PIECE,
  pieceAt,
  VEINS
} from "./weapon";

/* Act I forges one sword in four steps, one in every place. Chosen by
   data-work:
   ore    the skills are ore, a furnace melts it
   forge  the hammer turns every skill into a quarter of the blade
   test   the sword is ground, and every skill is a dummy it cuts through
   hall   little thieves whose souls wake the sword
   A builder gets the skills of one list and returns
     show(t, dt, playing)  what to do every frame
     spot                  where the smith stands: x, y, face; and for the game
                           what it can change: heat, piece, speed
     act(t, dt)            what the smith does there while nobody plays
   Every skill has light and grow (0 to 1), kick (fades after a touch) and age
   (seconds since it was won). Figures are 100 units high, times `unit`. */

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const smooth = n => n * n * (3 - 2 * n);

export function createWorks({own, add, shaderMesh, iron, brass, cut, unit}) {
  const material = extra =>
    own(new THREE.MeshStandardMaterial({roughness: 0.6, ...extra}));
  const box = (w, h, d, r = 3) =>
    own(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, d / 2.1)));
  const halo = (parent, size, color, fragment = glowFragment) => {
    const mesh = shaderMesh(fragment, {
      uColor: {value: new THREE.Color(...color)},
      uPower: {value: 0}
    });
    own(mesh.material);
    mesh.scale.set(...size, 1);
    mesh.renderOrder = 6;
    parent.add(mesh);
    return mesh;
  };
  const place = (x, y, z, parent) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };

  // What stands on the floor leans back like the figures do
  const station = (x, y, root) => {
    const group = place(x, -y, 0, root);
    group.scale.setScalar(unit);
    const tilt = place(0, 0, 14, group);
    tilt.rotation.x = 0.5;
    return tilt;
  };
  // The game draws figures a second time above the text, and these with them
  const front = (...groups) =>
    groups.forEach(group => group.traverse(o => o.layers.enable(1)));
  const wood = material({color: "#6e4a2c", roughness: 0.85});
  const darkWood = material({color: "#4a2f1c", roughness: 0.9});
  const steel = material({
    color: "#777d88",
    metalness: 0.8,
    roughness: 0.38,
    envMapIntensity: 1.4
  });
  const hewn = geometry => {
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, 0.2 + uv.getX(i) * 0.12, 0.35 + uv.getY(i) * 0.1);
    return own(geometry);
  };
  const cylinder = (a, b, h, n = 20) =>
    own(new THREE.CylinderGeometry(a, b, h, n));
  const flameOn = (parent, w, h, x, y, z) => {
    const mesh = shaderMesh(flameFragment, {
      uSeed: {value: 0.3 + x * 0.01},
      uHot: {value: new THREE.Color(2.1, 1.25, 0.45)},
      uCool: {value: new THREE.Color(1.5, 0.3, 0.03)}
    });
    own(mesh.material);
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 6;
    parent.add(mesh);
    return mesh;
  };

  /* Sparks that fly while the smith works; positions are page pixels */
  const sparkle = root => {
    const COUNT = 70;
    const look = own(
      new THREE.MeshBasicMaterial({color: new THREE.Color(3.4, 1.7, 0.5)})
    );
    const mesh = new THREE.InstancedMesh(
      own(new THREE.BoxGeometry(2.2, 2.2, 2.2)),
      look,
      COUNT
    );
    mesh.frustumCulled = false;
    root.add(mesh);
    const o = new THREE.Object3D();
    const all = Array.from({length: COUNT}, () => ({life: 0}));
    let next = 0;
    return {
      spray(x, y, count, [vx, vy], spread) {
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const v = Math.random() * spread;
          Object.assign(all[next++ % COUNT], {
            x,
            y,
            life: 0.25 + Math.random() * 0.5,
            vx: vx * (0.5 + Math.random()) + Math.cos(a) * v,
            vy: vy * (0.5 + Math.random()) + Math.sin(a) * v
          });
        }
      },
      run(dt) {
        all.forEach((s, i) => {
          s.life -= dt;
          if (s.life > 0) {
            s.vy += 620 * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            o.position.set(s.x, -s.y, 96);
            o.rotation.z = Math.atan2(-s.vy, s.vx);
            const k = Math.min(1, s.life * 4);
            o.scale.set(k * (1 + Math.hypot(s.vx, s.vy) / 130), k, k);
          } else o.scale.setScalar(0.0001);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
  };

  // 28 high, the horn points to +x
  const anvil = () => {
    const side = new THREE.Shape();
    side.moveTo(-15, 0);
    [
      [15, 0],
      [13, 5],
      [7, 8],
      [7, 13],
      [13, 17],
      [18, 18],
      [31, 24],
      [36, 27.6],
      [18, 28],
      [-19, 28],
      [-19, 21],
      [-9, 17],
      [-7, 13],
      [-7, 8],
      [-13, 5]
    ].forEach(p => side.lineTo(...p));
    return own(
      new THREE.ExtrudeGeometry(side, {
        depth: 13,
        bevelSize: 1.1,
        bevelThickness: 1.4,
        bevelSegments: 2
      })
    );
  };

  /* Step 1: samples of ore, and the smithy that melts it */
  const TURN = 0.5;
  const ore = (list, {root, stand}) => {
    const ground = stand.y + stand.h - 26 * unit;
    const x = stand.cx + 34 * unit;
    const base = station(x, ground, root);
    // Turned towards the smith, who comes from the left
    const oven = place(0, 0, 0, base);
    oven.rotation.y = -TURN;
    const chance = n => {
      const v = Math.sin(n * 127.1 + 11.7) * 43758.5;
      return v - Math.floor(v);
    };
    const grey = own(cut.clone());
    grey.color.setRGB(0.62, 0.86, 1.2);
    grey.roughness = 0.9;
    // Stones that the fire lights from close by
    const lit = own(grey.clone());
    lit.emissive.setRGB(1, 0.26, 0.04);
    const rock = (w, h, d, px, py, pz, turn = 0) => {
      const n = px * 3.1 + py * 7.7 + pz * 1.3;
      const g = hewn(
        new RoundedBoxGeometry(
          w - 0.8,
          h - 0.8,
          d + chance(n) * 1.6,
          2,
          Math.min(w, h, d) * 0.2
        )
      );
      g.rotateZ((chance(n + 0.4) - 0.5) * 0.05 + turn);
      g.translate(px, py, pz);
      return g;
    };
    // A wall in courses, seen from +z; `gap` tells where it stays open
    const wall = (wide, low, rows, course, thick, gap = () => false) => {
      const all = [];
      for (let row = 0; row < rows; row++) {
        const n = Math.max(1, Math.round(wide / 21));
        const cuts = [-wide / 2];
        for (let k = 1; k < n; k++)
          cuts.push(
            -wide / 2 +
              (wide / n) *
                (k + (row % 2 ? 0.24 : -0.24) + (chance(row * 9 + k) - 0.5) / 4)
          );
        cuts.push(wide / 2);
        const y = low + (row + 0.5) * course;
        for (let k = 0; k < n; k++) {
          const w = cuts[k + 1] - cuts[k];
          const px = (cuts[k + 1] + cuts[k]) / 2;
          if (!gap(px, y)) all.push(rock(w, course, thick, px, y, 0));
        }
      }
      return own(mergeGeometries(all));
    };
    const W = 84;
    const D = 64;
    const BED = 36;
    const arch = -12; // where the wood is kept
    const hole = own(new THREE.MeshBasicMaterial({color: "#080403"}));
    // The block that carries the fire
    add(box(W - 10, BED - 2, D - 10, 2), hole, 0, BED / 2, 0, oven);
    add(
      wall(W, 0, 3, BED / 3, 8, (px, y) => y < 24 && Math.abs(px - arch) < 19),
      grey,
      0,
      0,
      D / 2 - 4,
      oven
    );
    [-1, 1].forEach(side => {
      const flank = add(
        wall(D, 0, 3, BED / 3, 8),
        grey,
        side * (W / 2 - 4),
        0,
        0,
        oven
      );
      flank.rotation.y = (side * Math.PI) / 2;
    });
    const ring = [];
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) / 6) * Math.PI;
      ring.push(
        rock(
          10,
          9,
          10,
          arch + Math.cos(a) * 19,
          6 + Math.sin(a) * 18,
          D / 2 - 3,
          a - Math.PI / 2
        )
      );
    }
    add(own(mergeGeometries(ring)), grey, 0, 0, 0, oven);
    [
      [-7, 4],
      [1, 4.4],
      [8.5, 4],
      [-3, 11],
      [5, 11]
    ].forEach(([dx, y], n) => {
      const log = cylinder(4.1, 4.1, 20, 9);
      log.rotateX(Math.PI / 2);
      add(log, n % 2 ? wood : darkWood, arch + dx, y, D / 2 - 6 + n, oven);
    });
    // The rim around the coals
    const rim = [];
    [-31, -11, 10, 31].forEach((px, n) =>
      rim.push(rock(n % 3 ? 21 : 22, 7, 13, px, BED + 2, D / 2 - 5))
    );
    [-1, 1].forEach(side => {
      const px = side * (W / 2 - 6);
      rim.push(rock(13, 7, 20, px, BED + 2, 11));
    });
    add(own(mergeGeometries(rim)), lit, 0, 0, 0, oven);
    // Three walls behind the fire carry the hood
    add(wall(W, BED, 2, 14, 9), lit, 0, 0, -D / 2 + 4, oven);
    [-1, 1].forEach(side => {
      const post = wall(32, BED, 2, 14, 11);
      const mesh = add(post, lit, side * (W / 2 - 5), 0, -D / 2 + 16, oven);
      mesh.rotation.y = (side * Math.PI) / 2;
    });
    const HOOD = BED + 28;
    const lintel = [-29, 0, 29].map(px => rock(29, 9, 40, px, HOOD + 4, -13));
    add(own(mergeGeometries(lintel)), grey, 0, 0, 0, oven);
    // Four slopes, narrow at the top
    const slope = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
    const corner = slope.getAttribute("position");
    for (let n = 0; n < corner.count; n++) {
      const up = corner.getY(n) > 0;
      corner.setXYZ(
        n,
        corner.getX(n) * (up ? 40 : 82),
        up ? 27 : 0,
        corner.getZ(n) * (up ? 24 : 38)
      );
    }
    slope.computeVertexNormals();
    add(hewn(slope), grey, 0, HOOD + 8, -14, oven);
    const cap = [
      rock(25, 11, 30, -11.5, HOOD + 39, -14),
      rock(21, 9, 30, 12, HOOD + 38, -14),
      rock(29, 8, 22, 0, HOOD + 48, -15)
    ];
    add(own(mergeGeometries(cap)), grey, 0, 0, 0, oven);

    // Coals, some of them burning, and wood on top
    const heaped = (count, wide, deep, size) => {
      const all = [[], []];
      for (let n = 0; n < count; n++) {
        const a = n * 2.4;
        const far = Math.sqrt((n + 0.5) / count);
        const g = new THREE.DodecahedronGeometry(
          size * (0.75 + chance(n) * 0.5),
          0
        );
        g.rotateX(n);
        g.translate(
          Math.cos(a) * far * wide,
          (1 - far) * size * 2,
          Math.sin(a) * far * deep
        );
        all[far < 0.75 && n % 3 ? 1 : 0].push(g);
      }
      return all.map(list => own(mergeGeometries(list)));
    };
    const coal = material({
      color: "#1d1a1b",
      roughness: 0.7,
      flatShading: true
    });
    const ember = own(coal.clone());
    ember.emissive.setRGB(1, 0.2, 0.02);
    const [cold, burning] = heaped(110, 32, 22, 3.4);
    add(cold, coal, 0, BED + 1, 3, oven);
    add(burning, ember, 0, BED + 1, 3, oven);
    [-0.9, -0.2, 0.55, 1.2].forEach((a, n) => {
      const log = cylinder(2.6, 3.2, 22, 8);
      log.translate(0, -9, 0);
      log.rotateX(-1.05);
      log.rotateY(a);
      add(log, n % 2 ? ember : darkWood, 0, BED + 16, 2, oven);
    });
    const fire = flameOn(oven, 40, 54, 0, 0, 10);
    const blaze = halo(oven, [170, 130], [2.2, 0.8, 0.16]);
    blaze.position.set(0, BED + 14, 20);
    // Smoke from the hood
    const puffs = [0, 1, 2, 3].map(() =>
      halo(oven, [30, 30], [0.5, 0.5, 0.55])
    );

    // Bellows on the floor in front of it
    const pump = place(-24, 1, 60, base);
    pump.scale.setScalar(0.72);
    pump.rotation.y = 0.12;
    const nozzle = cylinder(1.8, 3.6, 20, 10);
    nozzle.rotateZ(Math.PI / 2);
    add(nozzle, iron, -8, 9, 0, pump);
    const drop = new THREE.Shape();
    drop.moveTo(0, -5);
    drop.bezierCurveTo(16, -9, 22, -23, 40, -23);
    drop.bezierCurveTo(60, -23, 60, 23, 40, 23);
    drop.bezierCurveTo(22, 23, 16, 9, 0, 5);
    const sheet = (thick, k) => {
      const g = new THREE.ExtrudeGeometry(drop, {
        depth: thick,
        bevelSize: 0.8,
        bevelThickness: 0.8,
        bevelSegments: 2,
        curveSegments: 10
      });
      g.rotateX(-Math.PI / 2);
      g.scale(k, 1, k);
      return own(g);
    };
    const leather = material({color: "#8a4526", roughness: 0.7});
    const FOLDS = 5;
    const folds = Array.from({length: FOLDS + 1}, (_, n) => {
      const fold = place(0, 2, 0, pump);
      const board = n === 0 || n === FOLDS;
      const skin = board ? sheet(3, 1) : sheet(3.2, n % 2 ? 0.95 : 0.87);
      add(skin, board ? wood : leather, 0, 0, 0, fold);
      if (n === FOLDS) add(box(20, 3.5, 5, 1), darkWood, 62, 1.5, 0, fold);
      return fold;
    });

    // Tools: tongs, hammers, a bucket. Brighter than real steel: they are small
    // and stand in the dark.
    const bright = material({
      color: "#a3abb8",
      metalness: 0.35,
      roughness: 0.42
    });
    const tongs = (parent, px, py, pz) => {
      const group = place(px, py, pz, parent);
      [-1, 1].forEach(side => {
        const path = new THREE.CatmullRomCurve3(
          [
            [side * 5.5, 0],
            [side * 3.5, 22],
            [0, 32],
            [-side * 4.5, 37],
            [-side * 4, 43],
            [-side * 0.8, 47]
          ].map(([a, b]) => new THREE.Vector3(a, b, side * 0.7))
        );
        add(
          own(new THREE.TubeGeometry(path, 24, 1.15, 6)),
          bright,
          0,
          0,
          0,
          group
        );
      });
      return group;
    };
    const mallet = createHammer(own);
    const hammer = (parent, px, py, pz) => {
      const group = place(px, py, pz, parent);
      mallet.forEach(([geometry, look], n) =>
        add(geometry, n ? bright : look, 0, 0, 0, group)
      );
      return group;
    };
    // Over the rim, the handle in the air
    const ready = hammer(oven, 24, BED + 8, 46);
    ready.rotation.set(-1.35, 0, -0.15);
    tongs(oven, 6, BED + 7, 48).rotation.set(-1.45, 0, 0.35);

    // The anvil on its stump, with the bar all the ore becomes
    const stump = place(94, 0, 34, base);
    const bark = [];
    for (let k = 0; k < 13; k++) {
      const a = (k / 13) * Math.PI * 2;
      const g = new RoundedBoxGeometry(11, 27 + chance(k) * 3, 8, 2, 2.4);
      g.translate(0, 14, 17);
      g.rotateY(a);
      bark.push(g);
    }
    add(own(mergeGeometries(bark)), wood, 0, 0, 0, stump);
    add(cylinder(18, 18, 27, 18), darkWood, 0, 14.5, 0, stump);
    const hoop = own(new THREE.TorusGeometry(21, 1.3, 6, 36));
    hoop.rotateX(Math.PI / 2);
    add(hoop, iron, 0, 21, 0, stump);
    const block = place(-3, 28, 0, stump);
    block.rotation.y = 0.25;
    add(anvil(), bright, 0, 0, -6.5, block);
    const melt = own(
      new THREE.MeshStandardMaterial({color: "#3a3230", roughness: 0.6})
    );
    const bar = add(box(34, 3.4, 5, 1), melt, 0, 31, 1, block);
    bar.rotation.y = 0.35;
    const pool = halo(block, [90, 50], [2.2, 0.8, 0.16]);
    pool.position.set(0, 32, 12);
    hammer(stump, -27, 13, 12).rotation.set(-0.25, 0.7, -0.3);
    tongs(stump, 13, 1, 27).rotation.set(-0.3, 0, 0.12);
    const bucket = place(131, 0, 22, base);
    const pail = own(new THREE.CylinderGeometry(11, 8.5, 20, 18, 1, true));
    const staves = own(darkWood.clone());
    staves.side = THREE.DoubleSide;
    add(pail, staves, 0, 10, 0, bucket);
    [5, 16].forEach(y =>
      add(cylinder(8.9 + y * 0.13, 8.6 + y * 0.13, 2), iron, 0, y, 0, bucket)
    );
    const water = material({color: "#25485c", roughness: 0.08, metalness: 0.3});
    add(cylinder(10.2, 10.2, 1), water, 0, 17, 0, bucket);
    const handle = own(new THREE.TorusGeometry(11, 0.7, 6, 24, Math.PI));
    add(handle, iron, 0, 19, 0, bucket).rotation.x = -0.9;
    const lamp = new THREE.PointLight("#ff8a3a", 0, 0, 2);
    lamp.position.set(x - 6 * unit, -ground + 44 * unit, 100 * unit);
    root.add(lamp);

    // A sample of every ore
    const {h, w} = list[0];
    const low = -(list[0].y + h / 2);
    const lumps = createOre(own);
    const size = Math.min(h / 21, w / 30);
    const samples = list.map((g, i) => {
      const group = place(g.x, low + size * 7, 36, root);
      group.scale.setScalar(size);
      group.rotation.set(0.35, i * 1.4, 0);
      const metal = lumps[i % 4][1][1];
      lumps[i % 4].forEach(([geometry, look]) =>
        add(geometry, look, 0, 0, 0, group)
      );
      const c = new THREE.Color(VEINS[i % 4]);
      return {
        g,
        i,
        group,
        metal,
        glow: halo(root, [h * 2.4, h * 2], [c.r * 1.8, c.g * 1.8, c.b * 1.8])
      };
    });
    // On its way: the lump the smith throws
    const flying = place(0, 0, 0, root);
    flying.scale.setScalar(unit * 0.72);
    lumps[0].forEach(([geometry, look]) =>
      add(geometry, look, 0, 0, 0, flying)
    );
    flying.visible = false;
    const heap = place(stand.cx - 150 * unit, -ground - 14 * unit, 10, root);
    heap.scale.setScalar(unit * 0.95);
    [
      [-12, 6, 1],
      [9, 4, 2],
      [-1, 18, 3]
    ].forEach(([hx, hy, kind], n) =>
      lumps[kind].forEach(
        ([geometry, look]) =>
          (add(geometry, look, hx, hy, 6 + n * 3, heap).rotation.y = n * 2)
      )
    );
    front(base);
    const sparks = sparkle(root);
    const spot = {
      x: x - 74 * unit,
      y: ground + 22 * unit,
      face: 2.05,
      mouth: [x - 5 * unit, ground - 34 * unit],
      heat: 0
    };
    const START = stand.cx - 124 * unit;
    let threw = false;
    return {
      spot,
      show(t, dt, playing) {
        const done = list.reduce((sum, g) => sum + g.light, 0) / list.length;
        spot.heat *= Math.exp(-dt * 1.3);
        const beat = 0.92 + 0.08 * Math.sin(t * 13) * Math.sin(t * 7);
        const hot = 0.55 + done * 0.35 + spot.heat;
        const high = 44 + 24 * spot.heat;
        fire.scale.set(44 + spot.heat * 14, high, 1);
        fire.position.y = BED + 3 + high * 0.42;
        ember.emissiveIntensity = 0.8 * hot * beat;
        lit.emissiveIntensity = 0.07 * hot * beat;
        puffs.forEach((puff, n) => {
          const p = (t * 0.16 + n / puffs.length) % 1;
          puff.position.set(
            Math.sin(p * 5 + n) * 7 + p * 14,
            HOOD + 52 + p * 46,
            -10
          );
          puff.scale.set(20 + p * 34, 24 + p * 34, 1);
          puff.material.uniforms.uPower.value = 0.16 * Math.sin(p * Math.PI);
        });
        // One slow breath after the other
        const breath = 0.5 + 0.5 * Math.sin(t * 2.2);
        folds.forEach((fold, n) => {
          fold.rotation.z = (n / FOLDS) * (0.2 + 0.3 * breath);
        });
        blaze.material.uniforms.uPower.value = 0.2 * hot * beat;
        lamp.intensity = 11000 * unit * unit * hot * beat;
        melt.emissive.setRGB(2.6 * done, 0.8 * done, 0.1 * done);
        bar.visible = done > 0.02;
        pool.material.uniforms.uPower.value = done * 0.22 * beat;
        heap.visible = !playing;
        if (playing) flying.visible = false;
        samples.forEach(({g, i, group, metal, glow}) => {
          metal.emissiveIntensity = 0.1 + g.light * 0.3 + g.kick * 0.6;
          group.scale.setScalar(size * (0.86 + 0.14 * clamp(g.grow, 0, 1.2)));
          group.rotation.y = i * 1.4 + Math.sin(t * 0.5 + i) * 0.3 * g.light;
          glow.position.set(g.x, -g.y, 34);
          glow.material.uniforms.uPower.value = g.light * 0.22 + g.kick * 0.4;
        });
        sparks.run(dt);
      },
      act(t) {
        // Fetch, carry, throw it in, and back for more
        const k = t % 4.9;
        // At an even pace, with a soft start and end
        const between = (a, b) => {
          const p = clamp((k - a) / (b - a), 0, 1);
          return (p + smooth(p)) / 2;
        };
        flying.visible = false;
        const y = spot.y;
        if (k < 1.2)
          return {
            x: START + (spot.x - START) * between(0, 1.2),
            y,
            face: 1.57,
            hold: "ore2"
          };
        if (k < 2.5) {
          const p = (k - 1.2) / 1.3;
          const f = clamp((p - 0.5) / 0.28, 0, 1);
          flying.visible = p > 0.5 && f < 1;
          flying.position.set(
            spot.x + 26 * unit + (spot.mouth[0] - spot.x - 26 * unit) * f,
            -(y - 76 * unit) +
              (y - 76 * unit - spot.mouth[1]) * f +
              Math.sin(f * Math.PI) * 22 * unit,
            90
          );
          flying.rotation.set(p * 9, p * 6, 0);
          if (f >= 1 && !threw) {
            threw = true;
            spot.heat = 1;
            sparks.spray(spot.mouth[0], spot.mouth[1], 26, [0, -120], 190);
          }
          return {
            x: spot.x,
            y,
            face: spot.face,
            hold: p < 0.5 ? "ore2" : "none",
            act: ["toss", p]
          };
        }
        threw = false;
        if (k < 3.9)
          return {
            x: spot.x + (START - spot.x) * between(2.6, 3.75),
            y,
            face: -1.57,
            hold: "none"
          };
        const p = k - 3.9;
        return {
          x: START,
          y,
          face: -1.3,
          hold: p > 0.5 ? "ore2" : "none",
          act: ["pick", p]
        };
      }
    };
  };

  /* Step 2: the anvil, and below it the blade that grows with every blow */
  const forge = (list, {root, stand}) => {
    const ground = stand.y + stand.h - 14 * unit;
    const x = stand.cx + 28 * unit;
    const block = station(x, ground, root);
    add(cylinder(17, 19, 20, 14), darkWood, 0, 10, 0, block);
    [5, 15].forEach(y => add(cylinder(18.9, 19.2, 2.6), iron, 0, y, 0, block));
    add(anvil(), steel, 0, 20, -6.5, block);
    const TOP = 49.4;
    // The blade lies flat along it, the hilt in the smith's left hand
    const work = place(-43, TOP + 1.4, 0, block);
    work.rotation.z = -Math.PI / 2;
    const flat = place(0, 0, 0, work);
    flat.rotation.y = 0.45 - Math.PI / 2;
    const lying = createSword(own, "raw");
    flat.add(lying.group);
    const shine = halo(block, [80, 24], [2.4, 0.75, 0.12]);
    shine.position.set(0, TOP, 16);
    const lamp = new THREE.PointLight("#ff8a3a", 0, 0, 2);
    lamp.position.set(x, -ground + 70 * unit, 110);
    root.add(lamp);
    front(block);

    const [a, b] = [list[0], list[list.length - 1]];
    const size = (b.x - a.x) / (PIECE * 3);
    const sword = createSword(own, "raw");
    sword.group.scale.setScalar(size);
    sword.group.rotation.z = -Math.PI / 2;
    sword.group.position.set(a.x - size * pieceAt(0), -a.y, 34);
    root.add(sword.group);
    const parts = list.map((g, i) => ({
      g,
      ...sword.quarters[i],
      glow: halo(root, [g.w * 1.6, g.h * 1.9], [2.4, 0.75, 0.12])
    }));
    const sparks = sparkle(root);
    const spot = {
      x: x - 62 * unit,
      y: ground,
      face: 1.57,
      top: [x - 4 * unit, ground - TOP * unit],
      heat: 0.7,
      piece: true
    };
    const BLOWS = list.length; // one for every skill
    const EACH = 0.95;
    let count = -1;
    return {
      spot,
      show(t, dt, playing) {
        spot.heat += (0.55 - spot.heat) * (1 - Math.exp(-dt * 1.6));
        work.visible = spot.piece;
        const heat = spot.piece ? spot.heat : 0;
        lying.quarters.forEach(({steel, edge}, i) => {
          [steel, edge].forEach(look => {
            look.emissive.setRGB(1, 0.16 + 0.12 * heat, 0.02);
            look.emissiveIntensity = heat * (i === 1 || i === 2 ? 1.3 : 0.6);
          });
        });
        shine.material.uniforms.uPower.value = heat * 0.22;
        lamp.intensity = 2600 * heat * heat;
        parts.forEach(({g, holder, steel, edge, glow}, i) => {
          // Loose scrap until it has been worked into its place
          const loose = 1 - clamp(g.grow, 0, 1.05);
          const way = i % 2 ? 1 : -1;
          holder.position.set(
            loose * way * 3,
            pieceAt(i) + (i - 0.5) * loose * 1.4,
            loose * 2
          );
          holder.rotation.z = loose * 0.16 * way;
          const warm = g.light * Math.exp(-Math.max(0, g.age - 0.8) * 0.75);
          // The thin edge is the hottest
          steel.emissive.setRGB(1, 0.07 + warm * 0.05, 0.01);
          steel.emissiveIntensity = warm * 0.85 + g.kick * 0.25;
          edge.emissive.setRGB(1, 0.2 + warm * 0.12, 0.03);
          edge.emissiveIntensity = warm * 1.5 + g.kick * 0.4;
          glow.position.set(g.x, -g.y, 50);
          glow.material.uniforms.uPower.value = warm * 0.16 + g.kick * 0.05;
        });
        if (playing) count = -1;
        sparks.run(dt);
      },
      act(t) {
        const k = t % (BLOWS * EACH + 3.4);
        if (k < BLOWS * EACH) {
          const n = Math.floor(k / EACH);
          const p = k / EACH - n;
          spot.piece = true;
          if (p > 0.55 && count !== n) {
            count = n;
            spot.heat = 1.5;
            const g = list[n];
            g.kick = Math.max(g.kick, 0.8 * g.light);
            sparks.spray(...spot.top, 24, [0, -90], 330);
          }
          return {...spot, hold: "hammer", act: ["hammer", p]};
        }
        count = -1;
        spot.piece = false;
        return {
          ...spot,
          face: 0.35,
          hold: "raw",
          act: ["examine", (k - BLOWS * EACH) / 3.4]
        };
      }
    };
  };

  /* Step 3: the grindstone, and dummies to try the edge on */
  const test = (list, {root, stand}) => {
    const ground = stand.y + stand.h - 14 * unit;
    const x = stand.cx + 26 * unit;
    const mill = station(x, ground, root);
    const wheel = place(0, 34, 0, mill);
    const stone = hewn(new THREE.CylinderGeometry(25, 25, 9, 40));
    stone.rotateX(Math.PI / 2);
    add(stone, cut, 0, 0, 0, wheel);
    const hub = own(new THREE.CylinderGeometry(6, 6, 11, 8));
    hub.rotateX(Math.PI / 2);
    add(hub, iron, 0, 0, 0, wheel);
    // Chips on the rim show that it turns
    [0.4, 2.1, 3.3, 5].forEach(a =>
      add(
        box(5, 3, 9.6, 0.6),
        darkWood,
        Math.cos(a) * 19,
        Math.sin(a) * 19,
        0.2,
        wheel
      )
    );
    [-9, 9].forEach(z =>
      [-1, 1].forEach(s => {
        const leg = add(box(5, 44, 4, 1), wood, s * 11, 18, z, mill);
        leg.rotation.z = s * 0.5;
      })
    );
    add(box(54, 5, 26, 1), darkWood, 3, 3, -2, mill);
    // The treadle and the rod that turns the crank
    const treadle = place(12, 5, 15, mill);
    add(box(56, 2.6, 10, 0.8), wood, -27, 0, 0, treadle);
    const rod = add(own(new THREE.BoxGeometry(2, 1, 2)), iron, 0, 0, 18, mill);
    const crank = place(0, 34, 14, mill);
    add(box(3, 17, 3, 0.6), iron, 0, -7, 0, crank);
    const grip = cylinder(1.8, 1.8, 9, 10);
    add(grip, wood, 0, -14, 4, crank).rotation.x = Math.PI / 2;
    front(mill);

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const c = canvas.getContext("2d");
    c.fillStyle = "#8a6632";
    c.fillRect(0, 0, 128, 128);
    for (let n = 0; n < 260; n++) {
      c.strokeStyle = ["#d9b46c", "#b48a48", "#5e4320", "#ecd08f"][n % 4];
      c.lineWidth = 1 + (n % 3) * 0.6;
      c.beginPath();
      const px = (n * 37) % 128;
      const py = (n * 71) % 128;
      c.moveTo(px, py);
      c.lineTo(px + ((n * 5) % 9) - 4, py + 26 + (n % 20));
      c.stroke();
    }
    const stalks = own(new THREE.CanvasTexture(canvas));
    stalks.wrapS = stalks.wrapT = THREE.RepeatWrapping;
    stalks.repeat.set(3, 1);
    stalks.colorSpace = THREE.SRGBColorSpace;
    const straw = material({
      map: stalks,
      bumpMap: stalks,
      bumpScale: 3,
      roughness: 1
    });
    const sack = material({color: "#a98f66", roughness: 1});
    const rope = material({color: "#5b3d22", roughness: 1});
    const lathe = points =>
      own(
        new THREE.LatheGeometry(
          points.map(p => new THREE.Vector2(...p)),
          18
        )
      );
    const lower = lathe([
      [3, 15],
      [10.4, 13],
      [9, 22],
      [8.2, 36],
      [0, 36.5]
    ]);
    const upper = lathe([
      [0, -0.5],
      [8.2, 0],
      [11.4, 13],
      [10.6, 20],
      [4, 24.5],
      [0, 25]
    ]);
    const target = own(new THREE.RingGeometry(3.6, 5.4, 24));
    const paint = own(new THREE.MeshBasicMaterial({color: "#8e2418"}));
    const dummies = list.map((g, i) => {
      const size = g.h / 84;
      const group = place(g.x, -(g.y + g.h / 2), 30, root);
      group.scale.setScalar(size);
      const lean = place(0, 0, 0, group);
      lean.rotation.x = 0.3;
      add(cylinder(3, 3.6, 24, 10), darkWood, 0, 10, 0, lean);
      add(box(30, 4, 8, 1), darkWood, 0, 1, 0, lean);
      add(lower, straw, 0, 0, 0, lean);
      add(
        own(new THREE.TorusGeometry(8.9, 1.1, 6, 20)),
        rope,
        0,
        27,
        0,
        lean
      ).rotation.x = Math.PI / 2;
      const top = place(0, 36, 0, lean);
      add(upper, straw, 0, 0, 0, top);
      add(
        own(new THREE.TorusGeometry(10.2, 1.1, 6, 20)),
        rope,
        0,
        9,
        0,
        top
      ).rotation.x = Math.PI / 2;
      const arms = add(cylinder(2.6, 2.6, 50, 10), wood, 0, 16, 0, top);
      arms.rotation.z = Math.PI / 2;
      [-1, 1].forEach(s =>
        add(own(new THREE.SphereGeometry(5, 12, 8)), sack, s * 23, 16, 0, top)
      );
      add(own(new THREE.SphereGeometry(8.6, 16, 12)), sack, 0, 31, 0, top);
      if (i % 2) {
        add(cylinder(3.4, 9.8, 9, 16), steel, 0, 38, 0, top);
        add(box(2.4, 10, 2, 0.6), steel, 0, 32, 8.6, top);
      } else
        add(
          own(new THREE.TorusGeometry(8.4, 1.2, 6, 20)),
          rope,
          0,
          34,
          0,
          top
        ).rotation.x = Math.PI / 2;
      add(target, paint, 0, 13, 12, top).castShadow = false;
      // The cut stays hot for a moment
      const wound = halo(lean, [62, 13], [2.4, 1.6, 0.9]);
      wound.position.set(0, 36, 16);
      return {g, i, lean, top, wound};
    });
    const sparks = sparkle(root);
    const spot = {
      x: x - 52 * unit,
      y: ground,
      face: 1.57,
      edge: [x, ground - 58 * unit],
      speed: 0,
      crank: 0, // angle of the wheel, the foot follows it
      // The stone throws the sparks the way it turns
      spray() {
        touch = 1;
        if (Math.random() < 0.75) sparks.spray(...spot.edge, 1, [270, 30], 50);
        if (Math.random() < 0.2) sparks.spray(...spot.edge, 1, [120, -120], 90);
      }
    };
    let touch = 0;
    const heat = halo(mill, [44, 26], [3, 1.5, 0.4]);
    heat.position.set(0, 60, 10);
    const lamp = new THREE.PointLight("#ff9a4a", 0, 0, 2);
    lamp.position.set(x, -ground + 66 * unit, 90);
    root.add(lamp);
    return {
      spot,
      show(t, dt) {
        spot.crank += spot.speed * dt * 9;
        wheel.rotation.z = -spot.crank;
        crank.rotation.z = -spot.crank;
        const foot = -Math.sin(spot.crank);
        treadle.rotation.z = -foot * 0.1;
        // The rod hangs from the crank down to the treadle
        const px = -Math.sin(spot.crank) * 14;
        const py = 34 - Math.cos(spot.crank) * 14;
        const [qx, qy] = [-14, 5.5 + foot * 2.6];
        rod.position.set((px + qx) / 2, (py + qy) / 2, 20);
        rod.scale.y = Math.hypot(px - qx, py - qy);
        rod.rotation.z = Math.atan2(qx - px, py - qy);
        touch *= Math.exp(-dt * 9);
        heat.material.uniforms.uPower.value =
          touch * (0.2 + 0.12 * Math.random());
        lamp.intensity = touch * 5200 * (0.8 + 0.4 * Math.random());
        spot.speed *= Math.exp(-dt * 1.2);
        dummies.forEach(({g, i, lean, top, wound}) => {
          const k = clamp(g.grow, 0, 1.04);
          const s = i % 2 ? -1 : 1;
          top.position.set(s * k * 11, 36 - k * 9, k * 5);
          top.rotation.z = -s * k * 0.62;
          lean.rotation.z = Math.sin(t * 34) * g.kick * (1 - g.light) * 0.14;
          wound.material.uniforms.uPower.value =
            g.light * (0.1 + 1.5 * Math.exp(-Math.max(0, g.age) * 1.6));
        });
        sparks.run(dt);
      },
      act(t, dt) {
        const k = t % 7.4;
        if (k < 3.8) {
          spot.speed = 1;
          if (dt) spot.spray();
          return {
            ...spot,
            hold: k < 3 ? "raw" : "sharp",
            act: ["grind", (k / 1.9) % 1, spot.crank]
          };
        }
        const blow = [
          ["right", 4, 0.52],
          ["left", 4.52, 0.48],
          ["whirl", 5, 0.64],
          ["rise", 5.64, 0.95]
        ].find(([, from, long]) => k >= from && k < from + long);
        return {
          ...spot,
          x: spot.x - 26 * unit,
          face: -0.7,
          hold: "sharp",
          act: blow ? [blow[0], (k - blow[1]) / blow[2]] : null
        };
      }
    };
  };

  /* Step 4: thieves with a soul each, and the sword that takes the souls */
  const hall = (list, {root, stand}) => {
    const forgeImp = createImps(own);
    const thieves = list.map((g, i) => {
      const great = Boolean(g.el.dataset.elite);
      const size = g.h / (great ? 78 : 66);
      const group = place(g.x, -(g.y + g.h / 2), 0, root);
      group.scale.setScalar(size);
      const lean = place(0, 0, 14, group);
      lean.rotation.x = 0.5;
      const imp = forgeImp(great);
      lean.add(imp.body);
      const flame = shaderMesh(flameFragment, {
        uSeed: {value: i * 0.37},
        uHot: {
          value: new THREE.Color(...(great ? [2.8, 1.9, 0.7] : [0.9, 1.7, 2.6]))
        },
        uCool: {
          value: new THREE.Color(...(great ? [2, 0.6, 0.06] : [0.08, 0.5, 2.2]))
        }
      });
      own(flame.material);
      flame.renderOrder = 6;
      root.add(flame);
      return {
        g,
        i,
        size,
        lean,
        imp,
        flame,
        glow: halo(
          root,
          [g.h * 2.1, g.h * 2.1],
          great ? [2, 0.95, 0.2] : [0.35, 1, 2.3]
        )
      };
    });
    // The smith stands in the middle, and a soul comes from every side
    const spot = {
      x: stand.cx,
      y: Math.min(stand.y + stand.h - 6, stand.cy + 100 * unit),
      face: 0
    };
    const tipY = -spot.y + 172 * unit;
    const rays = halo(
      root,
      [260 * unit, 260 * unit],
      [0.7, 1.1, 1.9],
      raysFragment
    );
    rays.position.set(spot.x, tipY - 40 * unit, 34);
    const souls = list.map((g, i) =>
      halo(
        root,
        [54, 54],
        g.el.dataset.elite
          ? [2.8, 1.5, 0.4]
          : i % 2
          ? [0.5, 1.4, 2.8]
          : [1.1, 1.3, 2.6]
      )
    );
    let taking = 0;
    const show = (t, dt, playing) => {
      thieves.forEach(({g, i, size, lean, imp, flame, glow}) => {
        // Slain, it shrinks away, and the soul burns where it stood
        const gone = clamp(g.light * 1.5, 0, 1);
        lean.visible = !playing && gone < 0.98;
        lean.scale.setScalar(1 - gone * gone);
        imp.body.rotation.y = Math.atan2(spot.x - g.x, spot.y - g.y) * 0.6;
        imp.move({
          clock: t + i * 2.3,
          step: t * 5 + i,
          pace: 0.35,
          bite: Math.max(0, Math.sin(t * 1.9 + i * 2.1) - 0.86) * 5
        });
        const rise = g.light * (1 + g.kick * 0.3);
        const bob = Math.sin(t * 2.1 + i * 1.3) * 3;
        flame.visible = g.light > 0.02;
        flame.scale.set(42 * size * rise, 66 * size * rise, 1);
        flame.position.set(g.x, -g.y + bob, 40);
        glow.position.set(g.x, -g.y - 8 + bob, 38);
        glow.material.uniforms.uPower.value = g.light * 0.42 + g.kick * 0.5;
        const u = souls[i].material.uniforms.uPower;
        const k = (t * 0.45 + i * 0.381) % 1;
        u.value = playing ? 0 : taking * g.light * Math.sin(k * Math.PI) * 1.5;
        const e = smooth(k);
        souls[i].position.set(
          g.x + (spot.x - g.x) * e,
          -g.y + (tipY + g.y) * e + Math.sin(k * Math.PI) * 26,
          70
        );
      });
      const power = list.reduce((sum, g) => sum + g.light, 0) / list.length;
      if (playing) taking = 0;
      rays.material.uniforms.uPower.value =
        taking * power * 0.7 * (0.9 + 0.1 * Math.sin(t * 2.2));
    };
    return {
      show,
      spot,
      act(t, dt) {
        const k = t % 8;
        const blow = [
          ["right", 0, 0.52],
          ["left", 0.52, 0.48],
          ["whirl", 1, 0.64],
          ["rise", 1.64, 0.95]
        ].find(([, from, long]) => k >= from && k < from + long);
        if (blow)
          return {
            ...spot,
            face: 0.5,
            hold: "awake",
            act: [blow[0], (k - blow[1]) / blow[2]]
          };
        const up = k > 3 && k < 7.4;
        taking += ((up && k > 3.4 ? 1 : 0) - taking) * (1 - Math.exp(-dt * 3));
        return {
          ...spot,
          hold: "awake",
          act: up ? ["raise", (k - 3) / 4.4] : null
        };
      }
    };
  };

  return {ore, forge, test, hall};
}
